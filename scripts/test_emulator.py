"""Integration test against Firebase emulators only. Execute via emulators:exec."""
import json, random, time, urllib.parse, urllib.request, urllib.error, concurrent.futures, os
PLAYER_COUNT=int(os.environ.get("QB_TEST_PLAYERS","20"))
assert 3<=PLAYER_COUNT<=30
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
def db(user,method,path,body=None,params=None):
    query=urllib.parse.urlencode({'ns':'demo-quizbattle-default-rtdb','auth':user[1],**(params or {})})
    return request(method,'http://127.0.0.1:9000/'+path+'.json?'+query,body)
def ok(res):
    assert res[0]==200,res
    return res[1]
def denied(res):
    assert res[0] in (401,403),res
host=signup()
assert ok(db(host,'GET','capabilities/typedAnswers')) is None
with concurrent.futures.ThreadPoolExecutor(max_workers=PLAYER_COUNT) as pool:
    players=list(pool.map(lambda _:signup(), range(PLAYER_COUNT)))
pin=str(random.randint(100000,999999)); base='rooms/'+pin
now=lambda:int(time.time()*1000)
ok(db(host,'PUT',base+'/meta',{'owner':host[0],'title':'Test','mode':'solo','phase':'lobby','index':-1,'total':3,'createdAt':now()}))
try:
    with concurrent.futures.ThreadPoolExecutor(max_workers=PLAYER_COUNT) as pool:
        list(pool.map(lambda x:ok(db(x[1],'PUT',base+'/players/'+x[1][0],{'name':f'Giocatore {x[0]}','team':''})), enumerate(players)))
    assert len(ok(db(host,'GET',base+'/players')))==PLAYER_COUNT
    expelled=signup()
    ok(db(expelled,'PUT',base+'/players/'+expelled[0],{'name':'Espulso','team':''}))
    denied(db(players[0],'PATCH',base,{'players/'+expelled[0]:None,'kicked/'+expelled[0]:True}))
    ok(db(host,'PATCH',base,{'players/'+expelled[0]:None,'kicked/'+expelled[0]:True}))
    assert ok(db(expelled,'GET',base+'/kicked/'+expelled[0])) is True
    denied(db(expelled,'PUT',base+'/players/'+expelled[0],{'name':'Rientro','team':''}))
    assert len(ok(db(host,'GET',base+'/players')))==PLAYER_COUNT
    denied(db(players[0],'PATCH',base+'/meta',{'phase':'finished'}))
    denied(db(players[0],'GET','rooms'))
    start=now()
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':0,'question':{'id':'1','text':'Question?','options':['A','B','C','D'],'seconds':20},'startedAt':start,'deadline':start+20000}))
    def answer(p):return db(p,'PUT',base+'/submissions/0/'+p[0],{'choices':[0],'at':{'.sv':'timestamp'}})
    with concurrent.futures.ThreadPoolExecutor(max_workers=PLAYER_COUNT) as pool:
        list(pool.map(lambda p:ok(answer(p)),players))
    assert len(ok(db(host,'GET',base+'/submissions/0')))==PLAYER_COUNT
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
    print(f'PASS: {PLAYER_COUNT} giocatori, risposte simultanee, testi e numeri, soluzione protetta, espulsione, accessi illeciti negati e pulizia stanza.')
finally:
    ok(db(host,'DELETE',base))

# Media pre-roll is host-controlled, contains no link, and rejects early answers.
assert ok(db(host,'GET','capabilities/media')) is None
pin=str(random.randint(100000,999999));base='rooms/'+pin
ok(db(host,'PUT',base+'/meta',{'owner':host[0],'title':'Media','mode':'solo','phase':'lobby','index':-1,'total':1,'createdAt':now()}))
try:
    ok(db(players[0],'PUT',base+'/players/'+players[0][0],{'name':'Player','team':''}))
    question={'id':'m1','text':'Clip?','options':['A','B'],'seconds':20,'kind':'choice','multiple':False}
    ok(db(host,'PATCH',base+'/meta',{'phase':'media','index':0,'question':question,'startedAt':None,'deadline':None}))
    denied(db(host,'PATCH',base+'/meta',{'deadline':now()+20000}))
    denied(db(host,'PATCH',base+'/meta/question',{'media':{'url':'https://example.com/clip.wav'}}))
    denied(db(players[0],'PATCH',base+'/meta',{'phase':'question','startedAt':now(),'deadline':now()+20000}))
    denied(db(players[0],'PUT',base+'/submissions/0/'+players[0][0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    start=now()
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','startedAt':start,'deadline':start+20000}))
    ok(db(players[0],'PUT',base+'/submissions/0/'+players[0][0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    print('PASS: fase media, nessuna soluzione o URL nella stanza, risposte prima del timer negate.')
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
        ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':0,'question':{'id':'1','text':'Question?','options':['A','B'],'seconds':20},'startedAt':start,'deadline':start+20000,'teamSettings/aggregation':'sum'}))
        assert ok(db(p,'GET',base+'/meta'))['teamSettings']['aggregation']=='sum'
        denied(db(p,'PATCH',base+'/meta',{'teamSettings/aggregation':'average'}))
        denied(db(host,'PATCH',base+'/players/'+p[0],{'team':'t2'}))
        ok(db(p,'PUT',base+'/submissions/0/'+p[0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    finally:
        ok(db(host,'DELETE',base))
print('PASS: squadre libere, manuali e casuali; accesso, blocco ingressi e assegnazione protetti.')


# Verified accounts, immutable unique nicknames and private revisioned cloud.
def verified_account(anonymous=None):
    email='quiz-'+str(random.randrange(10**12))+'@example.com'
    password='Example123!'
    api='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:'
    if anonymous:
        result=ok(request('POST',api+'update?key=demo',{'idToken':anonymous[1],'email':email,'password':password,'returnSecureToken':True}))
        assert result['localId']==anonymous[0]
    else:
        result=ok(request('POST',api+'signUp?key=demo',{'email':email,'password':password,'returnSecureToken':True}))
    unverified=(result['localId'],result['idToken'])
    denied(db(unverified,'PATCH','',{'profiles/'+unverified[0]+'/nickname':'unverified','nicknames/unverified':unverified[0]}))
    ok(request('POST',api+'sendOobCode?key=demo',{'requestType':'VERIFY_EMAIL','idToken':result['idToken']}))
    codes=ok(request('GET','http://127.0.0.1:9099/emulator/v1/projects/demo-quizbattle/oobCodes'))['oobCodes']
    code=next(c['oobCode'] for c in codes if c.get('email')==email)
    ok(request('POST',api+'update?key=demo',{'oobCode':code}))
    logged=ok(request('POST',api+'signInWithPassword?key=demo',{'email':email,'password':password,'returnSecureToken':True}))
    return (logged['localId'],logged['idToken'])
guest=host
host=verified_account(guest)
other=verified_account()
assert ok(db(host,'GET','capabilities/accounts')) is None
nickname='test_player'
claim={'profiles/'+host[0]+'/nickname':nickname,'nicknames/'+nickname:host[0]}
denied(db(guest,'PATCH','',claim))
denied(db(host,'PUT','nicknames/'+nickname,host[0]))
ok(db(host,'PATCH','',claim))
denied(db(other,'PATCH','',{'profiles/'+other[0]+'/nickname':nickname,'nicknames/'+nickname:other[0]}))
denied(db(host,'PATCH','',{'profiles/'+host[0]+'/nickname':'other_name','nicknames/other_name':host[0]}))
denied(db(other,'GET','profiles/'+host[0]))
denied(db(other,'GET','nicknames'))
cloud='cloudLibraries/'+host[0]
data={'revision':1,'quizzes':'[]','prefs':'{}'}
denied(db(other,'GET',cloud))
denied(db(guest,'PUT',cloud,data))
ok(db(host,'PUT',cloud,data))
denied(db(other,'PUT',cloud,data))
denied(db(host,'PATCH',cloud,{'prefs':'{"sound":false}'}))
denied(db(host,'PUT',cloud,{'revision':2,'quizzes':'x'*2000001,'prefs':'{}'}))
ok(db(host,'PUT',cloud,{'revision':2,'quizzes':'[]','prefs':'{"sound":false}'}))
assert ok(db(host,'GET',cloud))['revision']==2
print('PASS: account collegato, email verificata, nickname univoco e libreria privata con revisione.')

# Community access and atomic publication.
assert ok(db(host,'GET','capabilities/community')) is None
import uuid
quiz_json=json.dumps({'format':'quizbattle','version':1,'quiz':{'id':'x','title':'Example','questions':[{'id':'q','text':'Question?','options':['A','B'],'correct':[0],'seconds':20}]}})
def shared_paths(slot,visibility):
    token=uuid.uuid4().hex; owner=host[0]
    info={'owner':owner,'slot':slot,'token':token,'title':'Example','category':'Test','description':'','count':1,'publishedAt':now(),'visibility':visibility,'author':nickname}
    payload='sharedQuizzes/'+owner+'/'+slot+'/'+token
    index='shareIndex/'+owner+'/'+slot
    catalog='quizCatalog/'+owner+'_'+slot
    paths={payload:{'info':info,'quiz':quiz_json},index:info}
    if visibility=='public': paths[catalog]=info
    return (paths,payload,index,catalog,info)
link,payload,index,catalog,info=shared_paths('s0','link')
public,payload2,index2,catalog2,info2=shared_paths('s1','public')
try:
    denied(db(players[0],'PATCH','',link))
    denied(db(guest,'PATCH','',link))
    denied(db(host,'PUT',catalog2,info2))
    denied(db(host,'PUT',index,info))
    denied(db(host,'PUT',payload,link[payload]))
    ok(db(host,'PATCH','',link))
    ok(db(host,'PATCH','',public))
    assert ok(db(players[0],'GET',payload))['quiz']==quiz_json
    assert ok(db(players[0],'GET',payload2))['info']['title']=='Example'
    denied(db(players[0],'GET','sharedQuizzes'))
    denied(db(players[0],'GET','sharedQuizzes/'+host[0]+'/s0'))
    denied(db(players[0],'GET','shareIndex/'+host[0]))
    denied(db(players[0],'GET','quizCatalog'))
    denied(db(players[0],'GET','quizCatalog',params={'orderBy':'"publishedAt"','limitToLast':51}))
    found=ok(db(players[0],'GET','quizCatalog',params={'orderBy':'"publishedAt"','limitToLast':50}))
    assert found and catalog2.split('/')[-1] in found and catalog.split('/')[-1] not in found
    assert 'quiz' not in found[catalog2.split('/')[-1]]
    denied(db(players[0],'DELETE',payload))
    denied(db(host,'DELETE',payload))
    denied(db(host,'DELETE',index))
    denied(db(host,'DELETE',catalog2))
    denied(db(host,'PATCH',payload,{'quiz':'changed'}))
    extra,*_=shared_paths('s0','link')
    denied(db(host,'PATCH','',extra))
    overflow,*_=shared_paths('s10','link')
    denied(db(host,'PATCH','',overflow))
    ok(db(host,'PATCH','',{payload:None,index:None}))
    assert ok(db(players[0],'GET',payload)) is None
    ok(db(host,'PATCH','',{payload2:None,index2:None,catalog2:None}))
    assert ok(db(players[0],'GET','quizCatalog',params={'orderBy':'"publishedAt"','limitToLast':50})) is None
    print('PASS: condivisione via link, catalogo pubblico limitato, accessi e revoca protetti.')
finally:
    for paths in (link,public):
        db(host,'PATCH','',{path:None for path in paths})

# 0.8 pause, server-side submission lock and private atomic report.
pin=str(random.randint(100000,999999));base='rooms/'+pin
assert ok(db(host,'GET','capabilities/flow08')) is None
ok(db(host,'PUT',base+'/meta',{'owner':host[0],'title':'Pausa','mode':'solo','phase':'lobby','index':-1,'total':1,'createdAt':now(),'flow':{'autoAdvance':True,'leaderboard':False}}))
try:
    p1,p2=players[:2]
    for player in [p1,p2]:ok(db(player,'PUT',base+'/players/'+player[0],{'name':'Test','team':''}))
    start=now()-1000;end=start+20000
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','index':0,'question':{'id':'q','text':'Question?','options':['A','B'],'seconds':20},'startedAt':start,'deadline':end}))
    ok(db(p1,'PUT',base+'/submissions/0/'+p1[0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    paused=now()
    denied(db(p2,'PATCH',base+'/meta',{'phase':'paused','pausedAt':paused}))
    ok(db(host,'PATCH',base+'/meta',{'phase':'paused','pausedAt':paused}))
    denied(db(p2,'PUT',base+'/submissions/0/'+p2[0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    denied(db(host,'PATCH',base+'/meta',{'correct':[0]}))
    resumed=now()
    ok(db(host,'PATCH',base+'/meta',{'phase':'question','pausedAt':None,'deadline':end+resumed-paused,'pauses':{'0':{'from':paused,'to':resumed}}}))
    denied(db(p1,'PUT',base+'/submissions/0/'+p1[0],{'choices':[1],'at':{'.sv':'timestamp'}}))
    ok(db(p2,'PUT',base+'/submissions/0/'+p2[0],{'choices':[0],'at':{'.sv':'timestamp'}}))
    denied(db(host,'PUT',base+'/roundReports/0','invalid-before-grading'))
    ok(db(host,'PATCH',base+'/meta',{'phase':'grading'}))
    report=json.dumps({'index':0,'text':'Question?','players':{p1[0]:{'correct':True,'ms':1000}}})
    denied(db(p1,'PUT',base+'/roundReports/0',report))
    ok(db(host,'PATCH',base,{'meta/phase':'reveal','meta/correct':[0],'meta/revealAt':now(),'roundReports/0':report}))
    assert ok(db(host,'GET',base+'/roundReports/0'))==report
    denied(db(p1,'GET',base+'/roundReports'))
    denied(db(p1,'GET',base+'/roundReports/0'))
    print('PASS: pausa e ripresa, risposte immutabili, report privato atomico.')
finally:
    ok(db(host,'DELETE',base))

# 0.9 community: verified profiles, private interaction, stable link updates,
# administrator allowlist, reports, and public media only when opted in.
assert ok(db(host,'GET','capabilities/social09')) is None
other_nick='quiztester_'+str(random.randint(100,999))
ok(db(other,'PATCH','',{'profiles/'+other[0]+'/nickname':other_nick,'nicknames/'+other_nick:other[0]}))
profile={'nickname':nickname,'bio':'Profilo di collaudo','avatar':'⚡'}
ok(db(host,'PUT','publicProfiles/'+host[0],profile))
assert ok(db(players[0],'GET','publicProfiles/'+host[0]))==profile
denied(db(other,'PUT','publicProfiles/'+host[0],profile))
denied(db(other,'PUT','admins/'+other[0],True))
# Emulator-only administrative privilege; never use this token for production.
admin_url='http://127.0.0.1:9000/admins/'+host[0]+'.json?ns=demo-quizbattle-default-rtdb'
req=urllib.request.Request(admin_url,data=b'true',method='PUT',headers={'Authorization':'Bearer owner','Content-Type':'application/json'})
with opener.open(req,timeout=10) as res: assert res.status==200
assert ok(db(host,'GET','admins/'+host[0])) is True
denied(db(other,'GET','admins/'+host[0]))
paths,payload,index,catalog,info=shared_paths('s2','public')
ok(db(host,'PATCH','',paths))
key=host[0]+'/s2/'+info['token']
social='engagement/'+key
try:
    denied(db(other,'PUT',social+'/stats',{'sum':5,'ratings':1,'imports':1}))
    changes={'stats':{'sum':0,'ratings':0,'imports':1},'users/'+other[0]:{'rating':0,'imported':True}}
    denied(db(players[0],'PATCH',social,{'stats':{'sum':0,'ratings':0,'imports':1},'users/'+players[0][0]:{'rating':0,'imported':True}}))
    ok(db(other,'PATCH',social,changes))
    denied(db(other,'PATCH',social,{'stats':{'sum':0,'ratings':0,'imports':2},'users/'+other[0]:{'rating':0,'imported':True}}))
    ok(db(other,'PATCH',social,{'stats':{'sum':5,'ratings':1,'imports':1},'users/'+other[0]:{'rating':5,'imported':True}}))
    ok(db(other,'PATCH',social,{'stats':{'sum':3,'ratings':1,'imports':1},'users/'+other[0]:{'rating':3,'imported':True}}))
    assert ok(db(players[0],'GET',social+'/stats'))=={'sum':3,'ratings':1,'imports':1}
    denied(db(players[0],'GET',social+'/users'))
    denied(db(players[0],'GET',social+'/users/'+other[0]))
    denied(db(other,'GET',social))
    # Stable token, single atomic update; old link still readable; stats untouched.
    info2={**info,'description':'Aggiornato','publishedAt':max(now(),info['publishedAt']+1)}
    replacement={payload:{'info':info2,'quiz':quiz_json},index:info2,catalog:info2}
    denied(db(other,'PATCH','',replacement))
    denied(db(host,'PATCH',payload,{'quiz':'changed'}))
    ok(db(host,'PATCH','',replacement))
    assert ok(db(players[0],'GET',payload))['info']['description']=='Aggiornato'
    assert ok(db(players[0],'GET',social+'/stats'))['imports']==1
    assert len(ok(db(players[0],'GET','quizCatalog',params={'orderBy':'"owner"','equalTo':json.dumps(host[0]),'limitToLast':10})))>=1
    fav=json.dumps([{'owner':host[0],'slot':'s2','token':info['token']}])
    ok(db(other,'PUT','communityFavorites/'+other[0],fav))
    denied(db(host,'GET','communityFavorites/'+other[0]))
    reportid=host[0]+'_s2_'+info['token']+'_'+other[0]
    rep={'owner':host[0],'slot':'s2','token':info['token'],'reporter':other[0],'reason':'Spam','note':'Test','createdAt':now()}
    ok(db(other,'PUT','abuseReports/'+reportid,rep))
    denied(db(other,'PUT','abuseReports/'+reportid,rep))
    denied(db(other,'GET','abuseReports',params={'orderBy':'"createdAt"','limitToLast':50}))
    assert reportid in ok(db(host,'GET','abuseReports',params={'orderBy':'"createdAt"','limitToLast':50}))
    # Admin removes an unrelated user's share, not just their own.
    op,oi,oc,oinfo= None,None,None,None
    otherkey={'owner':other[0],'slot':'s0','token':uuid.uuid4().hex,'title':'Example','category':'Test','description':'','count':1,'publishedAt':now(),'visibility':'public','author':other_nick}
    op='sharedQuizzes/'+other[0]+'/s0/'+otherkey['token'];oi='shareIndex/'+other[0]+'/s0';oc='quizCatalog/'+other[0]+'_s0'
    ok(db(other,'PATCH','',{op:{'info':otherkey,'quiz':quiz_json},oi:otherkey,oc:otherkey}))
    denied(db(players[0],'PATCH','',{op:None,oi:None,oc:None}))
    ok(db(host,'PATCH','',{op:None,oi:None,oc:None}))
    ok(db(host,'DELETE','abuseReports/'+reportid))
    print('PASS: profili, voti e contatori atomici privati, aggiornamento link, preferiti, segnalazioni e moderazione.')
finally:
    ok(db(host,'PATCH','',{payload:None,index:None,catalog:None,social:None}))
pin=str(random.randint(100000,999999));base='rooms/'+pin
meta={'owner':other[0],'title':'Media','mode':'solo','phase':'lobby','index':-1,'total':1,'createdAt':now(),'flow':{'autoAdvance':False,'leaderboard':True,'playerMedia':False}}
ok(db(other,'PUT',base+'/meta',meta))
try:
    directory={'owner':other[0],'title':'Media','createdAt':meta['createdAt']}
    ok(db(other,'PUT','roomDirectory/'+pin,directory))
    denied(db(players[0],'GET','roomDirectory',params={'orderBy':'"createdAt"','limitToLast':50}))
    assert pin in ok(db(host,'GET','roomDirectory',params={'orderBy':'"createdAt"','limitToLast':50}))
    media={'kind':'video','url':'https://example.com/clip.mp4','start':0,'end':4,'timing':'after'}
    denied(db(other,'PATCH',base+'/meta',{'playerMedia':media}))
    ok(db(other,'PATCH',base+'/meta',{'flow/playerMedia':True}))
    ok(db(other,'PATCH',base+'/meta',{'phase':'media','index':0,'question':{'id':'q','text':'Clip','options':['A','B'],'seconds':20},'playerMedia':media}))
    assert ok(db(players[0],'GET',base+'/meta'))['playerMedia']==media
    denied(db(players[0],'DELETE',base))
    ok(db(host,'PATCH','',{base:None,'roomDirectory/'+pin:None}))
    print('PASS: directory amministratore e media partecipanti solo con opt-in.')
finally:
    db(other,'DELETE',base)
