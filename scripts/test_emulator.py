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
assert ok(db(host,'GET','capabilities/typedAnswers')) is None
with concurrent.futures.ThreadPoolExecutor(max_workers=13) as pool:
    players=list(pool.map(lambda _:signup(), range(13)))
pin=str(random.randint(100000,999999)); base='rooms/'+pin
now=lambda:int(time.time()*1000)
ok(db(host,'PUT',base+'/meta',{'owner':host[0],'title':'Test','mode':'solo','phase':'lobby','index':-1,'total':3,'createdAt':now()}))
try:
    with concurrent.futures.ThreadPoolExecutor(max_workers=13) as pool:
        list(pool.map(lambda x:ok(db(x[1],'PUT',base+'/players/'+x[1][0],{'name':f'Giocatore {x[0]}','team':''})), enumerate(players)))
    assert len(ok(db(host,'GET',base+'/players')))==13
    expelled=signup()
    ok(db(expelled,'PUT',base+'/players/'+expelled[0],{'name':'Espulso','team':''}))
    denied(db(players[0],'PATCH',base,{'players/'+expelled[0]:None,'kicked/'+expelled[0]:True}))
    ok(db(host,'PATCH',base,{'players/'+expelled[0]:None,'kicked/'+expelled[0]:True}))
    assert ok(db(expelled,'GET',base+'/kicked/'+expelled[0])) is True
    denied(db(expelled,'PUT',base+'/players/'+expelled[0],{'name':'Rientro','team':''}))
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
    start=now()
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':1,'question':{'id':'2','text':'Città?','kind':'text','seconds':20,'image':'data:image/jpeg;base64,AAAA'},'startedAt':start,'deadline':start+20000,'correct':None}))
    denied(db(host,'PATCH',base+'/meta',{'solution':'Roma'}))
    denied(db(host,'PATCH',base+'/meta/question',{'accepted':['Roma']}))
    denied(db(players[0],'PUT',base+'/submissions/1/'+players[0][0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    denied(db(players[0],'PUT',base+'/submissions/1/'+players[0][0],{'text':'x'*121,'at':{'.sv':'timestamp'}}))
    ok(db(players[0],'PUT',base+'/submissions/1/'+players[0][0],{'text':'Roma','at':{'.sv':'timestamp'}}))
    denied(db(players[1],'GET',base+'/submissions/1/'+players[0][0]))
    denied(db(players[0],'PUT',base+'/submissions/1/'+players[0][0],{'text':'Milano','at':{'.sv':'timestamp'}}))
    ok(db(host,'PATCH',base+'/meta',{'phase':'reveal','solution':'Roma'}))
    assert ok(db(players[1],'GET',base+'/meta/solution'))=='Roma'
    start=now()
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':2,'question':{'id':'3','text':'Numero?','kind':'number','seconds':20},'startedAt':start,'deadline':start+20000,'solution':None}))
    denied(db(players[0],'PUT',base+'/submissions/2/'+players[0][0],{'text':'12kg','at':{'.sv':'timestamp'}}))
    ok(db(players[0],'PUT',base+'/submissions/2/'+players[0][0],{'text':'-12,5','at':{'.sv':'timestamp'}}))
    ok(db(host,'PATCH',base+'/meta',{'phase':'reveal','solution':'-12,5'}))
    print('PASS: 13 giocatori, risposte simultanee, testi e numeri, soluzione protetta, espulsione, accessi illeciti negati e pulizia stanza.')
finally:
    ok(db(host,'DELETE',base))

assert ok(db(host,'GET','capabilities/advancedTeams')) is None
for assignment in ('free','manual','random'):
    pin=str(random.randint(100000,999999)); base='rooms/'+pin
    teams={'t1':{'name':'Rosso','color':'#ff0000'},'t2':{'name':'Blu','color':'#0000ff'}}
    ok(db(host,'PUT',base+'/meta',{'owner':host[0],'title':'Squadre','mode':'team','phase':'lobby','index':-1,'total':1,'createdAt':now(),'teamSettings':{'teams':teams,'assignment':assignment,'aggregation':'average'}}))
    try:
        p=players[0]; p2=players[1]; late=players[2]
        initial='t1' if assignment=='free' else 'pending'
        denied(db(p,'PUT',base+'/players/'+p[0],{'name':'P1','team':'t9'}))
        if assignment!='free':
            denied(db(p,'PUT',base+'/players/'+p[0],{'name':'P1','team':'t2'}))
        ok(db(p,'PUT',base+'/players/'+p[0],{'name':'P1','team':initial}))
        ok(db(p2,'PUT',base+'/players/'+p2[0],{'name':'P2','team':initial}))
        denied(db(p,'PATCH',base+'/players/'+p[0],{'team':'t2'}))
        denied(db(host,'PATCH',base+'/players/'+p[0],{'name':'Alterato','team':'t2'}))
        ok(db(host,'PATCH',base,{'players/'+p[0]+'/team':'t1','players/'+p2[0]+'/team':'t2'}))
        assert ok(db(p,'GET',base+'/players/'+p2[0]+'/team'))=='t2'
        ok(db(host,'PATCH',base+'/meta',{'joinClosed':True}))
        denied(db(late,'PUT',base+'/players/'+late[0],{'name':'Late','team':initial}))
        start=now()
        ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':0,'question':{'id':'1','text':'Question?','options':['A','B'],'seconds':20},'startedAt':start,'deadline':start+20000}))
        denied(db(host,'PATCH',base+'/players/'+p[0],{'team':'t2'}))
        ok(db(p,'PUT',base+'/submissions/0/'+p[0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    finally:
        ok(db(host,'DELETE',base))
print('PASS: squadre libere, manuali e casuali; accesso, blocco ingressi e assegnazione protetti.')
