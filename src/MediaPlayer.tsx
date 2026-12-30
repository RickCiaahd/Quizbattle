import React,{useEffect,useRef,useState} from 'react';
import {MEDIA_LABELS,normalizeMedia,youtubeId,type QuestionMedia,type MediaKind} from './questionMedia';

export function MediaEditor({media,onChange}:{media?:QuestionMedia;onChange:(m:QuestionMedia|undefined)=>void}){
 const patch=(p:Partial<QuestionMedia>)=>onChange({...media!,...p});
 return <section className="media-editor"><div className="split"><strong>Audio o video (facoltativo)</strong>{media?<button type="button" className="ghost" onClick={()=>onChange(undefined)}>Rimuovi</button>:<button type="button" className="ghost" onClick={()=>onChange({kind:'audio',url:'',start:0,end:15,timing:'after'})}>+ Contenuto multimediale</button>}</div>
 {media&&<><label>Formato<select value={media.kind} onChange={e=>patch({kind:e.target.value as MediaKind})}>{Object.entries(MEDIA_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>URL HTTPS<input type="url" value={media.url} maxLength={2048} placeholder={media.kind==='youtube'?'https://www.youtube.com/watch?v=…':'https://…/clip.'+(media.kind==='audio'?'mp3':'mp4')} onChange={e=>patch({url:e.target.value})}/></label>
 <div className="numeric-editor"><label>Inizio clip (secondi)<input type="number" min={0} max={86400} step={1} value={Number.isFinite(media.start)?media.start:''} onChange={e=>patch({start:e.target.valueAsNumber})}/></label><label>Fine clip (secondi)<input type="number" min={1} max={86400} step={1} value={Number.isFinite(media.end)?media.end:''} onChange={e=>patch({end:e.target.valueAsNumber})}/></label></div>
 <label>Avvio timer<select value={media.timing} onChange={e=>patch({timing:e.target.value as QuestionMedia['timing']})}><option value="after">Dopo il contenuto (consigliato)</option><option value="during">Prima del contenuto</option></select></label>
 <small>Usa solo contenuti che sei autorizzato a riprodurre. L’URL viene salvato con il quiz, non il file. I link YouTube possono mostrare titolo, pubblicità e altri elementi del player.</small></>}
 </section>
}

type YTPlayer={destroy:()=>void;playVideo:()=>void;pauseVideo:()=>void;seekTo:(n:number,allow:boolean)=>void;getCurrentTime:()=>number;getDuration:()=>number};
type YTApi={Player:new (element:HTMLElement,options:Record<string,unknown>)=>YTPlayer};
type YTWindow=Window&{YT?:YTApi;onYouTubeIframeAPIReady?:()=>void};
let ytPromise:Promise<YTApi>|undefined;
function loadYT():Promise<YTApi>{
 const w=window as YTWindow;if(w.YT?.Player)return Promise.resolve(w.YT);
 if(ytPromise)return ytPromise;
 ytPromise=new Promise((resolve,reject)=>{
  const prior=w.onYouTubeIframeAPIReady;const script=document.createElement('script');
  let done=false;
  const fail=()=>{if(done)return;done=true;clearTimeout(timer);script.remove();w.onYouTubeIframeAPIReady=prior;ytPromise=undefined;reject(Error('Player YouTube non disponibile.'));};
  const timer=window.setTimeout(fail,12000);
  w.onYouTubeIframeAPIReady=()=>{if(done)return;done=true;clearTimeout(timer);w.onYouTubeIframeAPIReady=prior;prior?.();if(w.YT?.Player)resolve(w.YT);else{ytPromise=undefined;reject(Error('Player YouTube non disponibile.'))}};
  script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=fail;document.head.appendChild(script);
 });
 return ytPromise;
}
/** Player mounted only after explicit user action; no third-party media on player phones. */
export function MediaPlayer({media,onComplete}:{media:QuestionMedia;onComplete?:()=>void}){
 const [active,Active]=useState(false),[error,ErrorText]=useState(''),[done,Done]=useState(false);
 const native=useRef<HTMLMediaElement|null>(null),ytNode=useRef<HTMLDivElement>(null),ytPlayer=useRef<YTPlayer|null>(null);
 const ended=useRef(false),completeRef=useRef(onComplete);completeRef.current=onComplete;
 let safe:QuestionMedia|undefined;try{safe=normalizeMedia(media)}catch{/* Invalid old imported URL must never load. */}
 const complete=()=>{if(ended.current)return;ended.current=true;Done(true);completeRef.current?.();};
 const replay=()=>{ended.current=false;Done(false);ErrorText('');if(!active){Active(true);return;}if(native.current){native.current.currentTime=safe!.start;void native.current.play().catch(()=>ErrorText('Premi Play nel player per avviare.'));}else if(ytPlayer.current){ytPlayer.current.seekTo(safe!.start,true);ytPlayer.current.playVideo();}else{Active(false);window.setTimeout(()=>Active(true),0);}};
 useEffect(()=>{
  if(!active||!safe||safe.kind!=='youtube'||!ytNode.current)return;
  let disposed=false,timer:number|undefined;const container=ytNode.current;const mount=document.createElement('div');container.replaceChildren(mount);
  loadYT().then(api=>{if(disposed)return;const player=new api.Player(mount,{host:'https://www.youtube-nocookie.com',videoId:youtubeId(safe!.url),playerVars:{start:safe!.start,end:safe!.end,playsinline:1,autoplay:1,origin:location.origin},events:{
   onReady:(e:{target:YTPlayer})=>{if(disposed)return;e.target.playVideo();},
   onStateChange:(e:{data:number;target:YTPlayer})=>{if(disposed)return;if(e.data===0){complete();}else if(e.data===1&&ended.current){e.target.pauseVideo();}},
   onError:()=>{if(!disposed)ErrorText('Video non disponibile o incorporamento non consentito. Puoi proseguire senza riprodurlo.');},
   onAutoplayBlocked:()=>{if(!disposed)ErrorText('Riproduzione automatica bloccata. Premi Play nel video.');}
  }});ytPlayer.current=player;
  timer=window.setInterval(()=>{try{const t=player.getCurrentTime();if(!ended.current&&t>=safe!.end-.1){player.pauseVideo();complete();}}catch{}},200);
  }).catch(e=>{if(!disposed)ErrorText((e as Error).message);});
  return()=>{disposed=true;if(timer!==undefined)clearInterval(timer);ytPlayer.current?.destroy();ytPlayer.current=null;container.replaceChildren();};
 },[active,safe?.url,safe?.start,safe?.end]);
 if(!safe)return <p className="error">Collegamento multimediale non valido. Prosegui senza riprodurlo.</p>;
 const loaded=(el:HTMLMediaElement)=>{if(Number.isFinite(el.duration)&&el.duration<=safe!.start){el.pause();ErrorText('Il punto iniziale supera la durata del file.');return;}el.currentTime=safe!.start;void el.play().catch(()=>ErrorText('Premi Play nel player per avviare.'));};
 const check=(el:HTMLMediaElement)=>{if(el.currentTime>=safe!.end-.04){el.pause();complete();}else if(el.currentTime<safe!.start-.25)el.currentTime=safe!.start;};
 const props={src:safe.url,controls:true,preload:'metadata' as const,onLoadedMetadata:(e:React.SyntheticEvent<HTMLMediaElement>)=>loaded(e.currentTarget),onTimeUpdate:(e:React.SyntheticEvent<HTMLMediaElement>)=>check(e.currentTarget),onSeeking:(e:React.SyntheticEvent<HTMLMediaElement>)=>check(e.currentTarget),onEnded:complete,onError:()=>ErrorText('File multimediale non disponibile o formato non supportato. Puoi continuare senza riprodurlo.')};
 return <section className="media-playback"><div className="split"><strong>{safe.kind==='audio'?'Ascolta il contenuto':'Guarda il contenuto'}</strong><small>{safe.start}–{safe.end} s</small></div>
 {!active?<button type="button" onClick={replay}>▶ Riproduci contenuto</button>:<>{safe.kind==='youtube'?<div className="youtube-frame" ref={ytNode}/>:safe.kind==='audio'?<audio ref={el=>{native.current=el}} {...props}/>:<video ref={el=>{native.current=el}} {...props} playsInline/>}<button type="button" className="ghost" onClick={replay}>↻ Ripeti clip</button>{done&&<small role="status">Riproduzione completata.</small>}</>}
 {error&&<p role="status" className="media-error">{error}</p>}</section>;
}
