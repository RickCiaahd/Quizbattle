"""Integration test against Firebase emulators only. Execute via emulators:exec."""
import json, random, time, urllib.parse, urllib.request, urllib.error, concurrent.futures
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def request(method,url,body=None):
    data = None if body is None else json.dumps(body).encode()
    try:
        with opener.open(urllib.request.Request(url, data=data, method=method, headers={'Content-Type':'application/json'}),timeout=10) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()
def signup():
    status, result=request('POST','http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{'returnSecureToken':True})
    assert status==200, result
    return (result['localId'],result['idToken'])
def db(user,method,path,body=None):
    query=urllib.parse.urlencode({'ns':'demo-quizbattle-default-rtdb','auth':user[1]})
    return request(method,'http://127.0.0.1:9000/'+path+'.json?'+query,body)
def ok(res):
    assert res[0]==200,res
    return res[1]
def denied(res):
    assert res[0] in (401,403),res
host=signup()
with concurrent.futures.ThreadPoolExecutor(max_workers=13) as pool:
    players=list(pool.map(lambda _:signup(), range(13)))
pin=str(random.randint(100000,999999)); base='rooms/'+pin
now=lambda:int(time.time()*1000)
ok(db(host,'PUT',base+'/meta',{'owner':host[0],'title':'Test','mode':'solo','phase':'lobby','index':-1,'total':1,'createdAt':now()}))
try:
    with concurrent.futures.ThreadPoolExecutor(max_workers=13) as pool:
        list(pool.map(lambda x:ok(db(x[1],'PUT',base+'/players/'+x[1][0],{'name':f'Giocatore {x[0]}','team':''})), enumerate(players)))
    assert len(ok(db(host,'GET',base+'/players')))==13
    denied(db(players[0],'PATCH',base+'/meta',{'phase':'finished'}))
    denied(db(players[0],'GET','rooms'))
    start=now()
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':0,'question':{'id':'1','text':'Question?','options':['A','B','C','D'],'seconds':20},'startedAt':start,'deadline':start+20000}))
    def answer(p):return db(p,'PUT',base+'/submissions/0/'+p[0],{'choices':[0],'at':{'.sv':'timestamp'}})
    with concurrent.futures.ThreadPoolExecutor(max_workers=13) as pool:
        list(pool.map(lambda p:ok(answer(p)),players))
    assert len(ok(db(host,'GET',base+'/submissions/0')))==13
    denied(db(players[0],'GET',base+'/submissions/0'))
    denied(db(players[0],'GET',base+'/submissions/0/'+players[1][0]))
    denied(answer(players[0]))
    ok(db(host,'PATCH',base+'/meta',{'phase':'grading'}))
    ok(db(host,'PATCH',base+'/meta',{'phase':'reveal','correct':[0]}))
    assert ok(db(players[0],'GET',base+'/meta/correct'))==[0]
    print('PASS: host + 13 giocatori, 13 risposte simultanee, accessi illeciti negati, reveal e pulizia stanza.')
finally:
    ok(db(host,'DELETE',base))
