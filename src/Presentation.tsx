import {useEffect,useMemo,useState} from 'react';
import {AWARD_DEFS,THEMES,calculateAwards,normalizePresentation,rankOf,personalSummary,type Presentation,type PersonalProgress,type PersonalRound,type Theme} from './awards';
import type {Quiz,Room} from './model';
import type {RoundReport} from './report';
import {readReports} from './firebase';

export function ThemePicker({value,onChange}:{value:Theme;onChange:(t:Theme)=>void}){
 return <div className="theme-picker" role="group" aria-label="Tema grafico">{Object.entries(THEMES).map(([id,t])=><button type="button" className={'theme-option '+(id===value?'selected':'ghost')} key={id} aria-pressed={id===value} onClick={()=>onChange(id as Theme)}><span className="theme-colors" aria-hidden="true">{t.colors.map(c=><i key={c} style={{background:c}}/>)}</span><strong>{t.name}</strong>{id===value&&<span aria-hidden="true">✓</span>}</button>)}</div>
}
export function PresentationOptions({value,onChange}:{value:Presentation;onChange:(v:Presentation)=>void}){
 return <section className="panel presentation-options"><h2>Presentazione</h2><label> Tema del presentatore </label><ThemePicker value={value.theme} onChange={theme=>onChange({...value,theme})}/><label className="scoring-toggle"><input type="checkbox" checked={value.awards} onChange={e=>onChange({...value,awards:e.target.checked})}/><span>Premi individuali<small>Cerimonia prima del podio, anche nelle partite a squadre.</small></span></label>{value.awards&&<details><summary>Quali premi?</summary><ul className="award-list">{AWARD_DEFS.map(a=><li key={a.id}><strong>{a.icon} {a.title}</strong><small>{a.description}</small></li>)}</ul></details>}<small>Queste opzioni riguardano lo schermo del presentatore e rimangono in questo browser.</small></section>
}
export function readPresentation(key:string):Presentation{try{return normalizePresentation(JSON.parse(localStorage.getItem(key)||'null'))}catch{return normalizePresentation(null)}}
export function storePresentation(key:string,p:Presentation){try{localStorage.setItem(key,JSON.stringify(p))}catch{}}
export function Ceremony({pin,room,quiz,onDone}:{pin:string;room:Room;quiz:Quiz;onDone:()=>void}){
 const [rounds,R]=useState<RoundReport[]|null>(null),[error,E]=useState(''),[step,S]=useState(0),[attempt,A]=useState(0);
 useEffect(()=>{let active=true;E('');R(null);readReports(pin).then(v=>{if(active)R(v)}).catch(()=>{if(active)E('Report non disponibile. Puoi mostrare il podio o riprovare.')});return()=>{active=false}},[pin,attempt]);
 const awards=useMemo(()=>rounds?calculateAwards(room,quiz,rounds):[],[room,quiz,rounds]);const a=awards[step];
 if(!a)return <section className="panel award-ceremony"><h1>Premi individuali</h1><p role="status">{error||(!rounds?'Calcolo dei riconoscimenti…':'Nessun premio assegnabile con i dati disponibili.')}</p><div className="actions">{error&&<button className="ghost" onClick={()=>A(x=>x+1)}>Riprova</button>}<button onClick={onDone}>Vai al podio →</button></div></section>;
 return <section className="panel award-ceremony"><div className="split"><span className="eyebrow">Premio {step+1} di {awards.length}</span><button className="ghost" onClick={onDone}>Salta al podio</button></div><div className="award-progress" aria-hidden="true">{awards.map((x,i)=><span key={x.id} className={i<=step?'active':''}/>)}</div><div key={a.id} className="award-stage"><span className="award-icon" aria-hidden="true">{a.icon}</span><h1>{a.title}</h1><p>{a.description}</p><div className="award-winners"><small>{a.winners.length>1?'Pari merito':'Vincitore'}</small><strong>{a.winners.map(w=>w.name).join(' · ')}</strong><span>{a.value}</span></div></div><div className="actions award-navigation"><button className="ghost" disabled={step===0} onClick={()=>S(v=>v-1)}>← Precedente</button><button onClick={()=>step+1<awards.length?S(v=>v+1):onDone()}>{step+1===awards.length?'Mostra podio →':'Prossimo premio →'}</button></div></section>;
}
export function recordPersonal(progress:PersonalProgress,index:number,round:PersonalRound):PersonalProgress {
 const old=progress[index];return old&&old.correct===round.correct&&old.answered===round.answered&&old.rank===round.rank?progress:{...progress,[index]:round};
}
export function usePersonalProgress(room:Room|null,uid:string,answered:boolean){
 const key=room?'qb-progress-'+uid+'-'+room.createdAt:'';
 const [stored,Store]=useState<{key:string;progress:PersonalProgress}>({key:'',progress:{}});
 useEffect(()=>{if(!key)return;let progress:PersonalProgress={};try{progress=JSON.parse(sessionStorage.getItem(key)||'{}')??{}}catch{}Store({key,progress})},[key]);
 const mine=room?.board?.[uid];const phase=room?.phase;const idx=room?.index??-1;const rank=rankOf(room?.board,uid);
 useEffect(()=>{if(!key||!mine||phase!=='reveal'||idx<0)return;Store(old=>{
  if(old.key!==key)return old;
  const progress=recordPersonal(old.progress,idx,{correct:mine.gain>0,answered:answered||mine.gain!==0,rank});
  if(progress===old.progress)return old;try{sessionStorage.setItem(key,JSON.stringify(progress))}catch{}return {key,progress};
 })},[key,phase,idx,mine?.gain,rank,answered,stored.key]);
 return stored.key===key?stored.progress:{};
}
export function PersonalStats({room,uid,progress,compact=false}:{room:Room;uid:string;progress:PersonalProgress;compact?:boolean}){
 const rank=rankOf(room.board,uid),summary=personalSummary(progress),prev=progress[room.index-1]?.rank;const delta=typeof prev==='number'&&rank!==null?prev-rank:0;
 if(compact)return <div className="personal-round" role="status">{room.flow?.leaderboard!==false&&rank!==null&&<span>#{rank} in classifica{delta!==0&&<b className={delta>0?'rank-up':'rank-down'}>{delta>0?' ↑ '+delta:' ↓ '+Math.abs(delta)}</b>}</span>}{summary.streak>=2&&<span className="streak">🔥 {summary.streak} corrette di fila</span>}</div>;
 return <section className="panel personal-summary"><h2>La tua partita</h2><div className="personal-grid">{[['Posizione',rank===null?'—':'#'+rank],['Punti',room.board?.[uid]?.score??0],['Corrette',summary.correct],['Errate',summary.wrong],['Saltate',summary.skipped],['Serie migliore',summary.best]].map(([label,value])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>{summary.observed<room.total&&<p className="muted">Statistiche di {summary.observed} su {room.total} turni visti su questo dispositivo; le domande non osservate non vengono conteggiate.</p>}</section>;
}
