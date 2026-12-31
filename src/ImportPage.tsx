import {useEffect,useRef,useState} from 'react';
import {importExcel} from './import';
import {importQuiz} from './media';
import {decodeImportToken,importTokenFromLink,MAX_IMPORT_TOKEN_CHARS} from './importLink';
import type {Quiz} from './model';

type Props={token?:string;ready:boolean;storageLabel:string;onImport:(quiz:Quiz)=>void;onCancel:()=>void};
const message=(e:unknown)=>e instanceof SyntaxError?'Il file JSON non è valido.':e instanceof Error?e.message:'Importazione non riuscita.';

export function ImportPage({token,ready,storageLabel,onImport,onCancel}:Props){
 const [quiz,QuizData]=useState<Quiz|null>(null),[busy,Busy]=useState(!!token),[error,ErrorText]=useState(''),[link,Link]=useState('');
 const generation=useRef(0),saved=useRef(false);
 const load=async(job:()=>Promise<Quiz>)=>{
  const seq=++generation.current;Busy(true);ErrorText('');QuizData(null);
  try{const result=await job();if(seq===generation.current)QuizData(result);}
  catch(e){if(seq===generation.current)ErrorText(message(e));}
  finally{if(seq===generation.current)Busy(false);}
 };
 useEffect(()=>{
  if(token)void load(()=>decodeImportToken(token));
  return()=>{generation.current++;};
 },[token]);
 const fromFile=(file:File)=>load(()=>{
  if(file.name.toLowerCase().endsWith('.json'))return importQuiz(file);
  if(file.name.toLowerCase().endsWith('.xlsx'))return importExcel(file);
  throw Error('Seleziona un file Excel (.xlsx) o JSON QuizBattle.');
 });
 const save=()=>{
  if(!quiz||!ready||saved.current)return;
  saved.current=true;ErrorText('');
  try{onImport(quiz);}
  catch(e){saved.current=false;ErrorText(message(e));}
 };
 return <section className="panel new-page import-page">
  <h1>Importa senza spoiler</h1>
  <p className="muted">Aggiungi un quiz alla libreria senza aprire l’editor. Vedrai soltanto il titolo, la categoria e il numero di domande.</p>
  {error&&<p role="alert" className="error">{error}</p>}
  {busy?<p role="status">Verifica del quiz…</p>:quiz?<div className="import-summary">
   <h2>{quiz.title}</h2><p>{quiz.questions.length} domande{quiz.category?' · '+quiz.category:''}</p>
   <p className="muted">{storageLabel}</p>
   {!ready&&<p role="status" className="muted">Attendi il caricamento della libreria.</p>}
   <button type="button" disabled={!ready} onClick={save}>Aggiungi alla libreria</button>
   <button type="button" className="ghost" onClick={()=>{QuizData(null);ErrorText('');Link('');}}>Scegli un altro quiz</button>
  </div>:<>
   <label>File Excel / JSON<input type="file" accept=".xlsx,.json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void fromFile(file);}}/></label>
   <form onSubmit={e=>{e.preventDefault();void load(()=>decodeImportToken(importTokenFromLink(link)));}}>
    <label>Link di importazione<input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={link} maxLength={MAX_IMPORT_TOKEN_CHARS+2048} onChange={e=>Link(e.target.value)} placeholder="Incolla il link QuizBattle"/></label>
    <button type="submit" className="ghost" disabled={!link.trim()}>Apri link</button>
   </form>
   <small className="muted">Il link contiene anche le soluzioni e non è cifrato: condividilo solo con chi può riceverle. Non pubblica il quiz nella Community.</small>
  </>}
  <button className="ghost" type="button" onClick={onCancel}>Annulla</button>
 </section>;
}
