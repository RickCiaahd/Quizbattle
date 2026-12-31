from playwright.sync_api import sync_playwright
import io,wave,zipfile,os,json,gzip,base64
BASE='http://127.0.0.1:4173/'
# Start a local production preview on port 4173; no real backend or user data is used.
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'])
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True)
 silence=io.BytesIO()
 with wave.open(silence,'wb') as w:w.setparams((1,2,8000,0,'NONE','not compressed'));w.writeframes(b'\x00\x00'*16000)
 # No external traffic: fixture served from memory; all other remote URLs blocked.
 def intercept(route):
  if route.request.url==BASE+'firebase-config.json':route.fulfill(status=200,content_type='application/json',body='{}')
  elif route.request.url.startswith(BASE):route.continue_()
  elif route.request.url=='https://example.com/test.wav':route.fulfill(status=200,content_type='audio/wav',body=silence.getvalue())
  else:route.abort()
 c.route('**/*',intercept)
 p=c.new_page();errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(BASE);p.get_by_role('heading',name='La sfida è aperta.').wait_for()
 p.get_by_role('textbox',name='PIN partita').fill('123 456')
 assert p.get_by_role('textbox',name='PIN partita').input_value()=='123456'
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 p.get_by_role('link',name='Guida',exact=True).click()
 p.get_by_role('heading',name='Guida a QuizBattle').wait_for()
 p.get_by_role('textbox',name='Cerca nella guida').fill('audio')
 assert p.get_by_text('Audio e video',exact=True).is_visible()
 p.get_by_role('button',name='Novità',exact=True).click()
 p.get_by_role('heading',name='Novità di QuizBattle').wait_for()
 p.get_by_role('link',name='Quiz',exact=True).click()
 p.get_by_role('button',name='Crea / importa').click()
 p.get_by_role('button',name='Crea da zero').click()
 p.get_by_role('textbox',name='Titolo',exact=True).fill('Test RC')
 p.get_by_role('textbox',name='Domanda',exact=True).fill('Quale numero è pari?')
 for i,v in enumerate(['Due','Tre','Cinque','Sette']):p.get_by_role('textbox',name='Risposta '+chr(65+i),exact=True).fill(v)
 p.get_by_role('button',name='Contenuto multimediale',exact=False).click()
 p.get_by_role('textbox',name='URL HTTPS').fill('https://example.com/test.wav')
 p.get_by_role('spinbutton',name='Fine clip (secondi)').fill('1')
 p.get_by_role('button',name='Anteprima',exact=True).click()
 p.get_by_role('button',name='Telefono',exact=True).click()
 p.get_by_role('button',name='Riproduci contenuto').click()
 p.locator('.editor-preview audio').wait_for()
 p.get_by_text('Riproduzione completata.',exact=True).wait_for(timeout=10000)
 p.get_by_role('button',name='Salva quiz',exact=True).click()
 p.get_by_role('heading',name='Test RC').wait_for(timeout=8000)
 # New team games default to automatic scoring; all three options remain selectable.
 quiz_id=p.evaluate("JSON.parse(sessionStorage.getItem('qb-guest-quizzes')).find(q=>q.title==='Test RC').id")
 p.goto(BASE+'#/setup/'+quiz_id)
 p.get_by_role('button',name='A squadre',exact=False).click()
 aggregation=p.get_by_label('Punteggio squadra',exact=False)
 assert aggregation.input_value()=='auto'
 aggregation.select_option('sum')
 assert aggregation.input_value()=='sum'
 aggregation.select_option('average')
 assert aggregation.input_value()=='average'
 aggregation.select_option('auto')
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 # File and link imports never show question text or correct answers and require confirmation.
 fixture={'format':'quizbattle','version':1,'quiz':{'id':'foreign-id','title':'Importazione da file','category':'Test','questions':[{'id':'foreign-question','text':'SEGRETO-DOMANDA-25','options':['SEGRETO-RISPOSTA-25','Distrattore'],'correct':[0],'seconds':20}]}}
 payload=json.dumps(fixture).encode()
 p.goto(BASE+'#/new')
 p.get_by_role('button',name='Importa senza spoiler',exact=True).click()
 p.get_by_role('heading',name='Importa senza spoiler').wait_for()
 p.get_by_label('File Excel / JSON').set_input_files({'name':'test.json','mimeType':'application/json','buffer':payload})
 p.get_by_role('heading',name='Importazione da file').wait_for()
 assert not p.get_by_text('SEGRETO-DOMANDA-25',exact=True).is_visible()
 assert not p.get_by_text('SEGRETO-RISPOSTA-25',exact=True).is_visible()
 assert p.evaluate("!JSON.parse(sessionStorage.getItem('qb-guest-quizzes')).some(q=>q.title==='Importazione da file')")
 p.get_by_role('button',name='Aggiungi alla libreria').click()
 p.get_by_role('heading',name='Importazione da file').wait_for()
 assert p.evaluate("JSON.parse(sessionStorage.getItem('qb-guest-quizzes')).find(q=>q.title==='Importazione da file').id!=='foreign-id'")
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 # Verify a native Excel export can also be added without entering the editor.
 p.get_by_role('button',name='Azioni per Test RC').click()
 with p.expect_download(timeout=15000) as downloaded:p.get_by_role('button',name='Esporta Excel',exact=True).click()
 file_path=downloaded.value.path()
 p.goto(BASE+'#/import')
 p.get_by_label('File Excel / JSON').set_input_files({'name':'test.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':open(file_path,'rb').read()})
 p.get_by_role('button',name='Aggiungi alla libreria').wait_for(timeout=15000)
 assert not p.get_by_role('textbox',name='Domanda',exact=True).is_visible()
 p.get_by_role('button',name='Aggiungi alla libreria').click()
 p.get_by_role('heading',name='I miei quiz').wait_for()
 assert p.evaluate("JSON.parse(sessionStorage.getItem('qb-guest-quizzes')).filter(q=>q.title==='Test RC').length") == 2
 fixture['quiz']['title']='Importazione da link'
 token='v1.'+base64.urlsafe_b64encode(gzip.compress(json.dumps(fixture).encode())).decode().rstrip('=')
 p.goto(BASE+'#/import/'+token)
 p.get_by_role('heading',name='Importazione da link').wait_for()
 assert not p.get_by_text('SEGRETO-DOMANDA-25',exact=True).is_visible()
 assert not p.get_by_text('SEGRETO-RISPOSTA-25',exact=True).is_visible()
 p.get_by_role('button',name='Aggiungi alla libreria').click()
 p.get_by_role('heading',name='I miei quiz').wait_for()
 assert p.get_by_role('heading',name='Importazione da link').is_visible()
 assert '/import/' not in p.url
 p.goto(BASE+'#/import/v1.AAAA')
 p.get_by_text('Link di importazione non valido o incompleto.',exact=True).wait_for()
 assert not p.get_by_role('button',name='Aggiungi alla libreria').is_visible()
 p.get_by_role('button',name='Annulla',exact=True).click()
 p.get_by_role('heading',name='I miei quiz').wait_for()
 # The install must have cached the compiled chunks, including the Excel module.
 p.wait_for_function('navigator.serviceWorker.controller !== null',timeout=20000)
 names=p.evaluate('async()=>{const c=await caches.open("quizbattle-v1.0.0-rc.3");return (await c.keys()).map(x=>x.url)}')
 assert any('exceljs' in x for x in names),names
 assert not any('firebase-config' in x for x in names),names
 # Open the untouched import guide and download the workbook with the network offline.
 c.set_offline(True)
 p.goto(BASE+'#/guide');p.reload()
 p.get_by_role('heading',name='Guida all’importazione').wait_for(timeout=15000)
 with p.expect_download(timeout=15000) as d:p.get_by_role('button',name='Scarica modello Excel').click()
 f=d.value.path();assert zipfile.is_zipfile(f)
 p.goto(BASE+'#/quiz');p.get_by_role('heading',name='Test RC').first.wait_for()
 c.set_offline(False)
 # Desktop and compact viewport width; navigate real app shell and help.
 p.set_viewport_size({'width':1366,'height':768})
 p.goto(BASE);p.get_by_role('heading',name='La sfida è aperta.').wait_for()
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 assert not errors,errors
 print('PASS: mobile PIN paste, help/search, editor and audio fixture, saving, blind file and link imports, service worker precache, offline Excel export, desktop layout')
 b.close()
