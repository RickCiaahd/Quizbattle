import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {type Quiz} from './model';
import {type CloudData,encodeCloud,decodeCloud,readStored,writeStored,mergeQuizzes} from './account';
import * as net from './firebase';

type Local<P>={quizzes:Quiz[];prefs:P};
type Cached<P>=Local<P>&{revision:number;dirty:boolean};
export function useLibrary<P>(id:string,online:boolean,starter:Quiz[],defaultPrefs:P,normalizePrefs:(v:unknown)=>P,error:(s:string)=>void){
 const guest=()=>({quizzes:readStored(sessionStorage,'qb-guest-quizzes',readStored(localStorage,'qb-quizzes',starter)),prefs:normalizePrefs(readStored(sessionStorage,'qb-guest-prefs',defaultPrefs))});
 const [current,Current]=useState<Local<P>>(guest),[sync,Sync]=useState('Modalità ospite'),[ready,Ready]=useState(false),[trigger,Trigger]=useState(0);
 const state=useRef<{id:string;data:Cached<P>|null;remote:CloudData|null;conflict:boolean;loaded:boolean;writing:boolean}>({id:'',data:null,remote:null,conflict:false,loaded:false,writing:false});
 const currentRef=useRef(current);currentRef.current=current;
 const cache=(who:string,v:Cached<P>)=>writeStored(localStorage,'qb-cloud-cache-'+who,v);
 const show=(v:Local<P>)=>{currentRef.current=v;Current(v)};
 const saveGuest=(v:Local<P>)=>{writeStored(sessionStorage,'qb-guest-quizzes',v.quizzes);writeStored(sessionStorage,'qb-guest-prefs',v.prefs)};
 const refresh=()=>Trigger(x=>x+1);
 useLayoutEffect(()=>{
  const s={id,data:null as Cached<P>|null,remote:null as CloudData|null,conflict:false,loaded:false,writing:false};state.current=s;Ready(false);
  if(!id){show(guest());Sync('Modalità ospite');Ready(true);return;}
  const stored=readStored<Cached<P>|null>(localStorage,'qb-cloud-cache-'+id,null);
  if(stored){s.data=stored;show(stored)}else show({quizzes:[],prefs:defaultPrefs});
  Sync('Caricamento libreria cloud…');
 },[id]);
 useEffect(()=>{
  if(!id||!online)return;
  const s=state.current;if(s.id!==id)return;
  let active=true;
  const stop=net.watchCloud(id,data=>{
   if(!active||state.current!==s)return;
   try{
    s.remote=data;
    if(s.writing)return; // Transaction completion will refresh the authoritative snapshot.
    const decoded=data?decodeCloud(data):null;
    const remoteRev=decoded?.revision??0;
    if(s.data?.dirty){
     if(s.data.revision!==remoteRev){s.conflict=true;Sync('Conflitto: modifiche su un altro dispositivo.');}
     else{Sync('Modifiche da sincronizzare');refresh();}
    }else if(decoded){s.data={quizzes:decoded.quizzes,prefs:normalizePrefs(decoded.prefs),revision:remoteRev,dirty:false};cache(id,s.data);show(s.data);s.conflict=false;Sync('Salvato nel cloud ✓');}
    else if(!s.loaded){const initial=guest();s.data={...initial,revision:0,dirty:true};encodeCloud(initial.quizzes,initial.prefs,1);cache(id,s.data);show(s.data);Sync('Prima sincronizzazione…');}
    else if(!s.data){Sync('Libreria non disponibile');}
    s.loaded=true;Ready(true);refresh();
   }catch(e){Sync('Errore cloud: '+(e as Error).message);Ready(false);}
  },e=>{if(active){Sync('Cloud non disponibile. Pubblica le regole 0.6 o riprova.');if(s.data)Ready(true);}});
  return()=>{active=false;stop()};
 },[id,online]);
 useEffect(()=>{
  const s=state.current;if(!id||!online||s.id!==id||!s.loaded||s.writing||s.conflict||!s.data?.dirty)return;
  const timer=setTimeout(async()=>{
   if(state.current!==s||s.writing||s.conflict||!s.data?.dirty)return;
   const pending=s.data;let encoded:CloudData;
   try{encoded=encodeCloud(pending.quizzes,pending.prefs,pending.revision+1)}catch(e){Sync((e as Error).message);return;}
   s.writing=true;Sync('Sincronizzazione…');
   try{
    await net.writeCloud(id,pending.revision,encoded);
    if(state.current!==s)return;
    const latest=s.data!;s.data={...latest,revision:encoded.revision,dirty:latest!==pending};cache(id,s.data);s.remote=encoded;Sync(s.data.dirty?'Modifiche da sincronizzare':'Salvato nel cloud ✓');
   }catch(e){
    if(state.current!==s)return;
    try{const actual=await net.readCloud(id);if(state.current!==s)return;s.remote=actual;if((actual?.revision??0)!==pending.revision){s.conflict=true;Sync('Conflitto: modifiche su un altro dispositivo.');}else Sync('Sincronizzazione non riuscita. Riprova.');}catch{Sync('Sincronizzazione non riuscita. Riprova.');}
   }finally{s.writing=false;if(state.current===s&&s.data?.dirty&&!s.conflict&&s.data.revision!==pending.revision)refresh();}
  },350);
  return()=>clearTimeout(timer);
 },[id,online,trigger]);
 const store=(quizzes:Quiz[],prefs=currentRef.current.prefs)=>{
  const v={quizzes,prefs};const s=state.current;
  if(!id){saveGuest(v);show(v);return;}
  if(s.id!==id||!s.data||!ready)throw Error('Attendi il caricamento della libreria cloud.');
  encodeCloud(quizzes,prefs,s.data.revision+1);
  const next={...v,revision:s.data.revision,dirty:true};cache(id,next);s.data=next;show(v);Sync(s.conflict?'Conflitto: modifiche su un altro dispositivo.':'Modifiche da sincronizzare');refresh();
 };
 const resolve=(merge:boolean)=>{
  const s=state.current;if(!s.conflict||!s.data)return;
  try{const remote=s.remote?decodeCloud(s.remote):{quizzes:[],prefs:defaultPrefs,revision:0};const v={quizzes:merge?mergeQuizzes(remote.quizzes,s.data.quizzes):remote.quizzes,prefs:merge?s.data.prefs:normalizePrefs(remote.prefs),revision:remote.revision,dirty:merge};encodeCloud(v.quizzes,v.prefs,v.revision+1);cache(id,v);s.data=v;s.conflict=false;show(v);Sync(merge?'Modifiche da sincronizzare':'Salvato nel cloud ✓');refresh();}catch(e){error((e as Error).message)}
 };
 const importBrowser=()=>{try{store(mergeQuizzes(currentRef.current.quizzes,guest().quizzes));error('Quiz del browser importati nella libreria.')}catch(e){error((e as Error).message)}};
 const flush=()=>{const s=state.current;if(s.id&&s.data?.dirty)throw Error('Attendi la sincronizzazione oppure esporta un backup e risolvi eventuali conflitti prima di uscire.');};
 return {quizzes:current.quizzes,prefs:current.prefs,store,setPrefs:(p:P)=>store(currentRef.current.quizzes,p),sync,ready,refresh,importBrowser,resolve,flush};
}
