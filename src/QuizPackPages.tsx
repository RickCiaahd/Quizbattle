import React,{useEffect,useMemo,useRef,useState} from 'react';
import {type Quiz} from './model';
import {type ShareInfo,type Visibility,parseSharePackRoute,sharePackUrl,SHARE_LIMIT} from './community';
import * as net from './firebase';

const go=(path:string)=>{location.hash='/'+path;};
const keyOf=(info:ShareInfo)=>info.slot+'/'+info.token;
function LinkActions({url}:{url:string}){
 const [notice,Notice]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(url);Notice('Link copiato ✓');}catch{Notice('Seleziona e copia il collegamento qui sopra.');}}
 async function share(){try{await navigator.share({title:'QuizBattle · Pacchetto di quiz',url});}catch(e){if((e as Error).name!=='AbortError')await copy();}}
 return <><label>Link di gruppo<input readOnly value={url} onFocus={e=>e.target.select()}/></label>
 <div className="actions"><button type="button" onClick={()=>void copy()}>Copia link</button>{typeof navigator.share==='function'&&<button className="ghost" type="button" onClick={()=>void share()}>Condividi link</button>}</div>{notice&&<p role="status">{notice}</p>}</>;
}

export function PublishPackPage({quizzes,online,canPublish,onExport}:{quizzes:Quiz[];online:boolean;canPublish:boolean;onExport:()=>void}){
 const [free,Free]=useState<number|null>(null),[checking,Checking]=useState(false),[retry,Retry]=useState(0),[accepted,Accepted]=useState(false),[busy,Busy]=useState(false),[error,ErrorText]=useState(''),[result,Result]=useState<ShareInfo[]|null>(null);
 const [visibility,SetVisibility]=useState<Visibility>('link');
 const lock=useRef(false);
 useEffect(()=>{
  let active=true;Free(null);Checking(false);
  if(!canPublish||!online)return;
  Checking(true);ErrorText('');
  net.listShares().then(list=>{if(active)Free(Math.max(0,SHARE_LIMIT-list.length));}).catch(e=>{if(active)ErrorText((e as Error).message);}).finally(()=>{if(active)Checking(false);});
  return()=>{active=false;};
 },[canPublish,online,retry]);
 const valid=quizzes.length>=2&&quizzes.length<=SHARE_LIMIT;
 async function publish(){
  if(!valid||!canPublish||!online||free===null||free<quizzes.length||!accepted||lock.current)return;
  lock.current=true;Busy(true);ErrorText('');
  try{Result(await net.publishSharePack(quizzes,visibility));}
  catch(e){ErrorText((e as Error).message);Free(null);}
  finally{lock.current=false;Busy(false);}
 }
 return <main className="panel share-page">
 <button className="ghost back" type="button" disabled={busy} onClick={()=>go('quiz')}>← I miei quiz</button>
 <h1>Condividi più quiz</h1>
 {result?<section className="share-confirm bulk-result"><h2>{result.length} quiz {result[0].visibility==='public'?'pubblicati nella Community':'condivisi'} ✓</h2><p>{result[0].visibility==='public'?'I quiz sono ora disponibili singolarmente nella Community. Puoi anche condividere questo collegamento per importarli insieme.':'Un solo collegamento per aggiungere i quiz scelti. Nessun quiz è stato pubblicato nella Community.'}</p>
 <ul className="bulk-pack-list">{result.map(info=><li key={keyOf(info)}><strong>{info.title}</strong><small>{info.count} domande</small></li>)}</ul>
 <LinkActions url={sharePackUrl(result)}/>{result[0].visibility==='public'&&<button type="button" onClick={()=>go('community')}>Apri Community</button>}<button className="ghost" type="button" onClick={()=>go('community/mine')}>Gestisci condivisioni</button>
 <p className="muted">Conserva questo link: ogni quiz occupa uno slot e può essere revocato singolarmente dalle tue condivisioni. Le copie già importate rimangono salvate.</p></section>:<>
 <p className="muted">{quizzes.length} quiz selezionati · {quizzes.reduce((n,q)=>n+q.questions.length,0)} domande</p>
 <ul className="bulk-pack-list">{quizzes.map(q=><li key={q.id}><strong>{q.title}</strong><small>{q.questions.length} domande · {q.category||'Senza categoria'}</small></li>)}</ul>
 {!valid&&<p className="error" role="alert">Seleziona da 2 a {SHARE_LIMIT} quiz per condividerli insieme.</p>}
 {!canPublish&&<div className="share-notice"><p>Per condividere serve un account verificato con nickname. Puoi comunque esportare i quiz selezionati in un backup.</p><button className="ghost" type="button" onClick={()=>go('account')}>Accedi / registrati</button></div>}
 {canPublish&&!online&&<p className="muted" role="status">Attendi la connessione per condividere.</p>}
 {canPublish&&online&&checking&&<p role="status">Verifica degli slot disponibili…</p>}
 {canPublish&&online&&free!==null&&<p className={free<quizzes.length?'error':'muted'}>{free} slot di condivisione disponibili su {SHARE_LIMIT}. {free<quizzes.length?'Revoca alcune condivisioni o esporta un backup.':'Ogni quiz selezionato occupa uno slot.'}</p>}
 {error&&<div className="error" role="alert">{error} <button className="ghost" type="button" disabled={busy||checking||!online} onClick={()=>Retry(x=>x+1)}>Riprova</button></div>}
 <fieldset disabled={busy||!canPublish}><legend>Visibilità</legend>
 <label className="share-option"><input type="radio" name="pack-visibility" checked={visibility==='link'} onChange={()=>{SetVisibility('link');Accepted(false);}}/><span><strong>Solo chi ha il link</strong><small>I quiz non compaiono nella Community.</small></span></label>
 <label className="share-option"><input type="radio" name="pack-visibility" checked={visibility==='public'} onChange={()=>{SetVisibility('public');Accepted(false);}}/><span><strong>Pubblica nella Community</strong><small>Tutti i quiz selezionati saranno visibili singolarmente e importabili da chiunque acceda a QuizBattle.</small></span></label>
 </fieldset>
 <p>Condividi una copia dei quiz. Le soluzioni non sono mostrate nell’importazione di gruppo, ma i contenuti, comprese le risposte e i media, possono essere letti dai destinatari. Non pubblicare materiali riservati o che non hai diritto di condividere.</p>
 <label className="bulk-check"><input type="checkbox" checked={accepted} disabled={busy||!canPublish} onChange={e=>Accepted(e.target.checked)}/><span>Confermo di poter condividere tutti i contenuti selezionati e ne accetto la visibilità.</span></label>
 <div className="actions"><button type="button" disabled={!valid||!canPublish||!online||free===null||free<quizzes.length||!accepted||busy||checking} onClick={()=>void publish()}>{busy?'Condivisione…':visibility==='public'?'Pubblica nella Community ('+quizzes.length+')':'Crea link di gruppo'}</button>
 <button className="ghost" type="button" disabled={busy||!quizzes.length} onClick={onExport}>Esporta selezionati</button></div>
 </>}
 </main>;
}

type PackEntry={info:ShareInfo;quiz:Quiz};
export function SharedPackPage({route,online,uid,verified,ready,onImport}:{route:string;online:boolean;uid:string;verified:boolean;ready:boolean;onImport:(quizzes:Quiz[])=>void}){
 const keys=useMemo(()=>{try{return parseSharePackRoute(route.split('/'));}catch{return null;}},[route]);
 const [entries,Entries]=useState<PackEntry[]>([]),[loading,Loading]=useState(false),[missing,Missing]=useState(0),[selected,Selected]=useState<string[]>([]),[added,Added]=useState<string[]>([]),[error,ErrorText]=useState(''),[notice,Notice]=useState(''),[retry,Retry]=useState(0);
 const lock=useRef(false),addedIds=useRef(new Set<string>());
 useEffect(()=>{addedIds.current.clear();Added([]);Selected([]);Notice('');},[uid,route]);
 useEffect(()=>{
  let active=true;Entries([]);Missing(0);Loading(false);ErrorText('');
  if(!keys||!online||!uid)return;
  Loading(true);
  Promise.allSettled(keys.map(async key=>{
   const data=await net.fetchShare(key);
   if(!['link','public'].includes(data.info.visibility))throw Error('Condivisione non valida.');
   return data;
  })).then(results=>{
   if(!active)return;
   const good:PackEntry[]=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
   Entries(good);Missing(keys.length-good.length);Selected(good.map(e=>keyOf(e.info)));
  }).finally(()=>{if(active)Loading(false);});
  return()=>{active=false;};
 },[keys,online,uid,retry]);
 const pending=entries.filter(e=>!added.includes(keyOf(e.info)));
 const chosen=pending.filter(e=>selected.includes(keyOf(e.info)));
 const allSelected=pending.length>0&&chosen.length===pending.length;
 function toggle(key:string){Selected(list=>list.includes(key)?list.filter(x=>x!==key):[...list,key]);}
 function importChosen(){
  const items=chosen.filter(e=>!addedIds.current.has(keyOf(e.info)));
  if(!ready||!online||!items.length||lock.current)return;
  lock.current=true;ErrorText('');
  try{onImport(items.map(e=>e.quiz));items.forEach(e=>addedIds.current.add(keyOf(e.info)));Added([...addedIds.current]);Selected(list=>list.filter(k=>!addedIds.current.has(k)));
   if(verified)void Promise.allSettled(items.filter(e=>e.info.visibility==='public'&&e.info.owner!==uid).map(e=>net.changeInteraction(e.info,{imported:true}))).then(results=>{if(results.some(r=>r.status==='rejected'))Notice('Quiz aggiunti, ma alcuni contatori di importazione non sono stati aggiornati.');});
  }
  catch(e){ErrorText((e as Error).message);}
  finally{lock.current=false;}
 }
 return <main className="panel share-page"><button className="ghost back" type="button" onClick={()=>go('community')}>← Community</button><h1>Quiz condivisi</h1>
 {!keys?<p className="error" role="alert">Link di gruppo non valido.</p>:!online||!uid?<p role="status" className="muted">In attesa della connessione a Firebase…</p>:loading?<p role="status">Caricamento dei quiz…</p>:<>
 <p className="muted">{entries.length} quiz disponibili. Seleziona quelli da importare, senza aprire le domande.</p>
 {missing>0&&<div className="error" role="alert">{missing} quiz non disponibili o revocati. <button className="ghost" type="button" onClick={()=>Retry(x=>x+1)}>Riprova</button></div>}
 {pending.length>0&&<label className="bulk-check"><input type="checkbox" checked={allSelected} onChange={()=>Selected(allSelected?[]:pending.map(e=>keyOf(e.info)))}/><span>Seleziona tutti i quiz disponibili</span></label>}
 <ul className="bulk-pack-list">{entries.map(({info})=>{const key=keyOf(info),done=added.includes(key);return <li key={key}><label className="bulk-check"><input type="checkbox" checked={done||selected.includes(key)} disabled={done} onChange={()=>toggle(key)}/><span><strong>{info.title}</strong><small>{info.count} domande · {info.category||'Senza categoria'}{done?' · Aggiunto ✓':''}</small></span></label></li>;})}</ul>
 {!ready&&entries.length>0&&<p className="muted" role="status">Attendi il caricamento della libreria…</p>}
 {error&&<div className="error" role="alert">{error}</div>}
 <div className="actions"><button type="button" disabled={!ready||!chosen.length} onClick={importChosen}>Importa selezionati ({chosen.length})</button>{added.length>0&&<button className="ghost" type="button" onClick={()=>go('quiz')}>Vai ai miei quiz</button>}</div>
 {added.length>0&&<p role="status">{added.length} quiz aggiunti alla libreria.</p>}{notice&&<p className="muted" role="status">{notice}</p>}
 </>}</main>;
}
