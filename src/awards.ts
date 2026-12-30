import {kindOf,resolveScoring,type Quiz,type Room,type Standing} from './model';
import type {RoundReport} from './report';

export const AWARD_DEFS=[
 {id:'fastest',icon:'⚡',title:'Dito più veloce',description:'La risposta corretta più rapida'},
 {id:'professor',icon:'🧠',title:'Il professore',description:'Il maggior numero di risposte corrette'},
 {id:'streak',icon:'🔥',title:'Inarrestabile',description:'La serie più lunga di risposte corrette'},
 {id:'accuracy',icon:'🎯',title:'Il cecchino',description:'La migliore precisione fra chi ha risposto ad almeno metà delle domande'},
 {id:'comeback',icon:'🚀',title:'La rimonta',description:'Il maggior recupero di posizioni tra due turni'},
 {id:'veteran',icon:'🛡️',title:'Il veterano',description:'La serie più lunga senza saltare domande'},
 {id:'lastsecond',icon:'⏳',title:'All’ultimo secondo',description:'La risposta corretta più vicina alla scadenza, nell’ultimo secondo'},
 {id:'lucky',icon:'🍀',title:'Il fortunato',description:'Il maggior numero di risposte corrette nelle domande vero/falso'}
] as const;
export type AwardId=typeof AWARD_DEFS[number]['id'];
export type Award=typeof AWARD_DEFS[number]&{winners:Standing[];value:string};
export type Theme='classic'|'neon'|'gold'|'ice';
export const THEMES:Record<Theme,{name:string;colors:string[]}>={
 classic:{name:'Classico',colors:['#101c29','#192b3a','#d5fc65']},
 neon:{name:'Neon',colors:['#17132b','#282044','#e4a6ff']},
 gold:{name:'Oro',colors:['#21201c','#362e24','#ffd47d']},
 ice:{name:'Ghiaccio',colors:['#102533','#1a394b','#96e9ff']}
};
export type Presentation={theme:Theme;awards:boolean};
export const defaultPresentation:Presentation={theme:'classic',awards:true};
export function normalizePresentation(v:unknown):Presentation{const p=v as Partial<Presentation>|null;return {theme:p?.theme&&Object.hasOwn(THEMES,p.theme)?p.theme:'classic',awards:p?.awards!==false}}
export function rankOf(board:Record<string,Standing>|undefined,id:string):number|null{
 const me=board?.[id];return me?1+Object.values(board!).filter(p=>p.score>me.score).length:null
}
const s=(ms:number)=>(ms/1000).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:3})+' s';
export function calculateAwards(room:Room,quiz:Quiz,rounds:RoundReport[]):Award[]{
 // Refuse to crown winners from incomplete/duplicated round reports.
 const ordered=[...rounds].sort((a,b)=>a.index-b.index);
 if(ordered.length!==room.total||quiz.questions.length!==room.total||ordered.some((r,i)=>r.index!==i))return [];
 const players=Object.values(room.board||{});if(!players.length)return [];
 const scoring=resolveScoring(room.scoring);
 const stats=players.map(p=>({p,correct:0,answered:0,rounds:0,run:0,bestRun:0,attend:0,bestAttend:0,fastest:Infinity,last:Infinity,tf:0,score:0,scoreStreak:0,worstRank:0,recovery:0}));
 for(const r of ordered){
  const q=quiz.questions[r.index];const duration=q.seconds*1000;
  for(const a of stats){
   const answer=r.players[a.p.id];if(!answer){a.run=0;a.attend=0;continue}a.rounds++;
   const given=typeof answer.ms==='number'&&Number.isFinite(answer.ms)&&answer.ms>=0&&answer.ms<=duration;
   const correct=given&&answer.correct===true;
   if(given){a.answered++;a.attend++;a.bestAttend=Math.max(a.bestAttend,a.attend)}else a.attend=0;
   if(correct){
    a.correct++;a.run++;a.bestRun=Math.max(a.bestRun,a.run);a.fastest=Math.min(a.fastest,answer.ms!);
    const left=duration-answer.ms!;if(left<=1000)a.last=Math.min(a.last,left);
    if(kindOf(q)==='truefalse')a.tf++;
    // Reconstruct the exact scoring from the recorded active time and correctness.
    const multiplier=scoring.doublePoints?(q.points??1):1;
    const fraction=scoring.speedBonus?0.5+0.5*Math.max(0,Math.min(1,1-answer.ms!/duration)):1;
    a.scoreStreak=scoring.streakBonus?a.scoreStreak+1:0;
    a.score+=Math.round(scoring.maxPoints*fraction)*multiplier+Math.min(250,Math.max(0,a.scoreStreak-1)*50)*multiplier;
   }else{a.run=0;a.scoreStreak=0;if(given)a.score-=scoring.wrongPenalty}
  }
  for(const a of stats){if(!r.players[a.p.id])continue;const rank=1+stats.filter(b=>r.players[b.p.id]&&b.score>a.score).length;a.recovery=Math.max(a.recovery,a.worstRank-rank);a.worstRank=Math.max(a.worstRank,rank)}
 }
 const result:Award[]=[];
 function pick(id:AwardId,metric:(a:typeof stats[number])=>number,format:(v:number)=>string,min=false,eligible:(a:typeof stats[number])=>boolean=()=>true){
  const candidates=stats.filter(a=>eligible(a)&&Number.isFinite(metric(a)));if(!candidates.length)return;
  const best=(min?Math.min:Math.max)(...candidates.map(metric));
  const winners=candidates.filter(a=>metric(a)===best).map(a=>a.p).sort((a,b)=>a.name.localeCompare(b.name,'it'));
  result.push({...AWARD_DEFS.find(d=>d.id===id)!,winners,value:format(best)});
 }
 pick('fastest',a=>a.fastest,s,true);
 pick('professor',a=>a.correct,v=>v+' corrette',false,a=>a.correct>0);
 pick('streak',a=>a.bestRun,v=>v+' di fila',false,a=>a.bestRun>=2);
 pick('accuracy',a=>a.correct/Math.max(1,a.answered),v=>Math.round(v*100)+'%',false,a=>a.correct>0&&a.answered>=Math.ceil(room.total/2));
 // If reconstructing any final score fails (e.g. legacy report), omit comeback.
 if(stats.every(a=>a.score===a.p.score))pick('comeback',a=>a.recovery,v=>'+'+v+(v===1?' posizione':' posizioni'),false,a=>a.recovery>0);
 pick('veteran',a=>a.bestAttend,v=>v+' di fila',false,a=>a.bestAttend>=2);
 pick('lastsecond',a=>a.last,v=>s(v)+' rimanenti',true);
 pick('lucky',a=>a.tf,v=>v+' corrette',false,a=>a.tf>0);
 return result;
}
export type PersonalRound={correct:boolean;answered:boolean;rank:number|null};
export type PersonalProgress=Record<string,PersonalRound>;
export function personalSummary(progress:PersonalProgress){
 const rows=Object.entries(progress).sort((a,b)=>Number(a[0])-Number(b[0]));
 let correct=0,wrong=0,skipped=0,streak=0,best=0,previous=-2;
 for(const [key,r] of rows){const index=Number(key);if(index!==previous+1)streak=0;if(r.correct){correct++;streak++;best=Math.max(best,streak)}else{if(r.answered)wrong++;else skipped++;streak=0}previous=index}
 return {correct,wrong,skipped,streak,best,observed:rows.length};
}
