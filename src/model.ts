import type {FlowSettings,PauseWindow,TimingSettings} from './flow';
import {normalizeMedia,type QuestionMedia} from './questionMedia';
import type {TeamSettings} from './teams';
export type QuestionKind='choice'|'truefalse'|'text'|'number';
export type Question={id:string;text:string;options:string[];correct:number[];seconds:number;points?:1|2;kind?:QuestionKind;accepted?:string[];target?:number;tolerance?:number;image?:string;optionImages?:Record<string,string>;media?:QuestionMedia};
export const KINDS:Record<QuestionKind,string>={choice:'Scelta multipla',truefalse:'Vero / falso',text:'Risposta testuale',number:'Risposta numerica'};
export const kindOf=(q:{kind?:QuestionKind}|undefined):QuestionKind=>q?.kind??'choice';
export const isWritten=(q:{kind?:QuestionKind}|undefined)=>kindOf(q)==='text'||kindOf(q)==='number';
export const IMAGE_LIMIT=80_000;
export const QUIZ_IMAGE_LIMIT=800_000;
export function isImageData(image:unknown):image is string{return typeof image==='string'&&image.length<=IMAGE_LIMIT&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image);}
export const normalizeAnswer=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('it-IT');
export function parseNumber(s:string){const value=s.trim();if(!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value))return undefined;const n=Number(value.replace(',','.'));return Number.isFinite(n)?n:undefined;}
export function answerText(q:Question){return kindOf(q)==='text'?(q.accepted??[]).join(' / '):kindOf(q)==='number'?String(q.target).replace('.',',')+((q.tolerance??0)>0?' (± '+String(q.tolerance).replace('.',',')+')':''):'';}

export type Quiz={id:string;title:string;category?:string;cover?:string;favorite?:boolean;updatedAt?:number;questions:Question[]};
export type Player={name:string;team:string};
export type Submission={choices?:number[];text?:string;at:number};
export type AnswerInput=number[]|string;
export type Standing={id:string;name:string;team:string;score:number;gain:number;streak?:number;bonus?:number};
export type RoundStats={counts:number[];answered:number;total:number;correctCount:number};
export type PublicQuestion=Omit<Question,'correct'|'accepted'|'target'|'tolerance'|'media'>&{multiple:boolean};
export type ScoringSettings={maxPoints:500|1000|2000;speedBonus:boolean;streakBonus:boolean;wrongPenalty:0|100|250|500;doublePoints:boolean};
export const DEFAULT_SCORING:ScoringSettings={maxPoints:1000,speedBonus:true,streakBonus:false,wrongPenalty:0,doublePoints:true};
// Existing rooms from 0.2 retain their original rules, including streaks.
const LEGACY_SCORING:ScoringSettings={...DEFAULT_SCORING,streakBonus:true};
export function resolveScoring(settings?:Partial<ScoringSettings>):ScoringSettings{
 if(!settings)return {...LEGACY_SCORING};
 return {maxPoints:settings.maxPoints===500||settings.maxPoints===2000?settings.maxPoints:1000,
  speedBonus:settings.speedBonus!==false,streakBonus:settings.streakBonus===true,
  wrongPenalty:settings.wrongPenalty===100||settings.wrongPenalty===250||settings.wrongPenalty===500?settings.wrongPenalty:0,
  doublePoints:settings.doublePoints!==false};
}
export type ShuffleSettings={questions:boolean;answers:boolean;seed:number};
export function resolveShuffle(settings?:Partial<ShuffleSettings>,seed=0):ShuffleSettings{
 return {questions:settings?.questions===true,answers:settings?.answers===true,seed:Number.isInteger(settings?.seed)&&settings!.seed!>=0&&settings!.seed!<=0xffffffff?settings!.seed!:seed};
}
export function createShuffleSettings():ShuffleSettings{return resolveShuffle(undefined,crypto.getRandomValues(new Uint32Array(1))[0]);}
export type Room={timing?:TimingSettings;questionAt?:number;playerMedia?:QuestionMedia;flow?:FlowSettings;pausedAt?:number;pauses?:Record<string,PauseWindow>;revealAt?:number;teamSettings?:TeamSettings;joinClosed?:boolean;shuffle?:ShuffleSettings;scoring?:ScoringSettings;owner:string;title:string;mode:'solo'|'team';phase:'lobby'|'media'|'question'|'paused'|'grading'|'reveal'|'finished';index:number;total:number;question?:PublicQuestion;startedAt?:number;deadline?:number;correct?:number[];solution?:string;board?:Record<string,Standing>;stats?:RoundStats;createdAt:number};
export const TIMES=[5,10,20,30,60,90,120,240];
export const TEAMS=['Aurora','Cometa','Orsa','Nebula'];
export function isCorrect(q:Question,s:Submission|undefined){
 if(!s)return false;
 if(kindOf(q)==='text')return typeof s.text==='string'&&s.text.length<=120&&!s.choices&&!!q.accepted?.some(a=>normalizeAnswer(a)===normalizeAnswer(s.text!));
 if(kindOf(q)==='number'){const n=typeof s.text==='string'&&s.text.length<=120?parseNumber(s.text):undefined;return !s.choices&&n!==undefined&&typeof q.target==='number'&&((q.tolerance??0)===0?n===q.target:Math.abs(n-q.target)<=(q.tolerance??0)+Number.EPSILON*Math.max(1,Math.abs(n),Math.abs(q.target))*4);}
 return !s.text&&Array.isArray(s.choices)&&s.choices.length===q.correct.length&&q.correct.every(x=>s.choices!.includes(x));
}
export function score(q:Question,s:Submission|undefined,start:number){if(!isCorrect(q,s)||!Number.isFinite(s!.at))return 0;return Math.round(500+500*Math.max(0,Math.min(1,1-(s!.at-start)/(q.seconds*1000))));}
export function standings(board:Record<string,Standing>|undefined,mode:Room['mode'],teamSettings?:TeamSettings):Standing[]{const all=Object.values(board||{});if(mode==='solo')return all.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));const groups=new Map<string,Standing[]>();all.forEach(p=>groups.set(p.team,[...(groups.get(p.team)||[]),p]));return [...groups.entries()].map(([name,ps])=>({id:name,name:teamSettings?.teams[name]?.name??name,team:name,score:Math.round(ps.reduce((n,p)=>n+p.score,0)/(teamSettings?.aggregation==='sum'?1:ps.length)),gain:Math.round(ps.reduce((n,p)=>n+p.gain,0)/(teamSettings?.aggregation==='sum'?1:ps.length))})).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));}
export function validateQuiz(q:Quiz){
 if(!q||typeof q.title!=='string'||!q.title.trim()||q.title.length>100)throw Error('Titolo richiesto (max 100 caratteri).');
 if(q.category!==undefined&&(typeof q.category!=='string'||q.category.length>40))throw Error('Categoria: massimo 40 caratteri.');
 if(!Array.isArray(q.questions)||!q.questions.length||q.questions.length>100)throw Error('Inserisci da 1 a 100 domande.');
 if(q.cover!==undefined&&!isImageData(q.cover))throw Error('Copertina non valida.');
 let mediaSize=q.cover?.length??0;
 q.questions.forEach((v,i)=>{
  const fail=()=>{throw Error('Verifica domanda '+(i+1)+': testo, risposte, soluzioni, immagini e tempo.');};
  if(!v||typeof v.text!=='string'||!v.text.trim()||v.text.length>200||!TIMES.includes(v.seconds)||(v.points!==undefined&&v.points!==1&&v.points!==2)||(v.kind!==undefined&&!Object.hasOwn(KINDS,v.kind)))fail();
  if(!Array.isArray(v.options)||!Array.isArray(v.correct))fail();
  if(kindOf(v)==='text'){
   if(!Array.isArray(v.accepted)||!v.accepted.length||v.accepted.length>8||v.accepted.some(a=>typeof a!=='string'||!a.trim()||a.length>120)||new Set(v.accepted.map(normalizeAnswer)).size!==v.accepted.length||v.options.length||v.correct.length)fail();
  }else if(kindOf(v)==='number'){
   if(typeof v.target!=='number'||!Number.isFinite(v.target)||Math.abs(v.target)>1e12||typeof (v.tolerance??0)!=='number'||!Number.isFinite(v.tolerance??0)||(v.tolerance??0)<0||(v.tolerance??0)>1e12||v.options.length||v.correct.length)fail();
  }else{
   if(v.options.length<2||v.options.length>4||v.options.some(a=>typeof a!=='string'||!a.trim()||a.length>120)||new Set(v.options.map(a=>a.trim().toLowerCase())).size!==v.options.length||!v.correct.length||new Set(v.correct).size!==v.correct.length||v.correct.some(a=>!Number.isInteger(a)||a<0||a>=v.options.length))fail();
   if(kindOf(v)==='truefalse'&&(v.options.length!==2||v.options[0]!=='Vero'||v.options[1]!=='Falso'||v.correct.length!==1))fail();
  }
  if(v.media!==undefined){try{normalizeMedia(v.media)}catch(e){throw Error('Domanda '+(i+1)+': '+(e as Error).message);}}
  if(v.image!==undefined){if(!isImageData(v.image))fail();mediaSize+=v.image.length;}
  if(v.optionImages!==undefined){if(!v.optionImages||typeof v.optionImages!=='object'||Array.isArray(v.optionImages)||isWritten(v))fail();for(const [k,img] of Object.entries(v.optionImages)){if(!/^[0-3]$/.test(k)||Number(k)>=v.options.length||!isImageData(img))fail();mediaSize+=img.length;}}
 });
 if(mediaSize>QUIZ_IMAGE_LIMIT)throw Error('Troppe immagini nel quiz (massimo 800 KB codificati). Riduci il numero di immagini.');
 return q;
}
export function publicQuestion(q:Question,settings?:ScoringSettings):PublicQuestion {return {id:q.id,text:q.text,kind:kindOf(q),options:q.options,seconds:q.seconds,multiple:!isWritten(q)&&q.correct.length>1,points:resolveScoring(settings).doublePoints?(q.points??1):1,...(q.image?{image:q.image}:{}),...(q.optionImages&&Object.keys(q.optionImages).length?{optionImages:q.optionImages}:{})};}
export function shuffleQuiz(quiz:Quiz,questions:boolean,answers:boolean,rng:()=>number=Math.random):Quiz{
 const copy=structuredClone(quiz);
 function shuffled<T>(items:T[]){const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
 if(questions)copy.questions=shuffled(copy.questions);
 if(answers)copy.questions=copy.questions.map(q=>{
  if(kindOf(q)!=='choice')return q;
  const order=shuffled(q.options.map((_,i)=>i));
  return {...q,options:order.map(i=>q.options[i]),correct:q.correct.map(i=>order.indexOf(i)),optionImages:Object.fromEntries(order.flatMap((original,i)=>q.optionImages?.[original]?[[i,q.optionImages[original]]]:[]))};
 });
 return copy;
}

/** The match seed and toggles are stored in the room; the private quiz stays local.
 * Rebuilding from the same input after a refresh always yields the same order. */
export function matchQuiz(quiz:Quiz,settings?:ShuffleSettings):Quiz{
 const rules=resolveShuffle(settings);
 if(!rules.questions&&!rules.answers)return quiz;
 let state=rules.seed>>>0;
 const rng=()=>{state=(state+0x6d2b79f5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 return shuffleQuiz(quiz,rules.questions,rules.answers,rng);
}

export function roundComplete(players:Record<string,Player>,submissions:Record<string,Submission>){const ids=Object.keys(players);return ids.length>0&&ids.every(id=>Object.hasOwn(submissions,id));}

// Consecutive exact answers earn 50 extra points each, capped at 250.
export function gradeAnswer(q:Question,s:Submission|undefined,start:number,previousStreak=0,settings?:ScoringSettings){
 const rules=resolveScoring(settings);
 const correct=score(q,s,start)>0;
 if(!correct)return {gain:s?-rules.wrongPenalty||0:0,streak:0,bonus:0};
 const multiplier=rules.doublePoints?(q.points??1):1;
 const fraction=rules.speedBonus?0.5+0.5*Math.max(0,Math.min(1,1-(s!.at-start)/(q.seconds*1000))):1;
 const base=Math.round(rules.maxPoints*fraction);
 const streak=rules.streakBonus?previousStreak+1:0;
 const bonus=Math.min(250,Math.max(0,streak-1)*50)*multiplier;
 return {gain:base*multiplier+bonus,streak,bonus};
}
export function summarizeRound(q:Question,players:Record<string,Player>,submissions:Record<string,Submission>,start:number):RoundStats{
 const counts=(q.options??[]).map(()=>0);let answered=0,correctCount=0;
 for(const id of Object.keys(players)){const s=submissions[id];if(!s)continue;answered++;for(const choice of new Set(Array.isArray(s.choices)?s.choices:[])){if(Number.isInteger(choice)&&choice>=0&&choice<counts.length)counts[choice]++;}if(score(q,s,start)>0)correctCount++;}
 return {counts,answered,total:Object.keys(players).length,correctCount};
}
