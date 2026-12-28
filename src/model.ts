export type Question={id:string;text:string;options:string[];correct:number[];seconds:number;points?:1|2};
export type Quiz={id:string;title:string;questions:Question[]};
export type Player={name:string;team:string};
export type Submission={choices:number[];at:number};
export type Standing={id:string;name:string;team:string;score:number;gain:number;streak?:number;bonus?:number};
export type RoundStats={counts:number[];answered:number;total:number;correctCount:number};
export type PublicQuestion=Omit<Question,'correct'>&{multiple:boolean};
export type Room={owner:string;title:string;mode:'solo'|'team';phase:'lobby'|'question'|'grading'|'reveal'|'finished';index:number;total:number;question?:PublicQuestion;startedAt?:number;deadline?:number;correct?:number[];board?:Record<string,Standing>;stats?:RoundStats;createdAt:number};
export const TIMES=[5,10,20,30,60,90,120,240];
export const TEAMS=['Aurora','Cometa','Orsa','Nebula'];
export function score(q:Question,s:Submission|undefined,start:number){if(!s||s.choices.length!==q.correct.length||!q.correct.every(x=>s.choices.includes(x)))return 0;return Math.round(500+500*Math.max(0,Math.min(1,1-(s.at-start)/(q.seconds*1000))));}
export function standings(board:Record<string,Standing>|undefined,mode:Room['mode']):Standing[]{const all=Object.values(board||{});if(mode==='solo')return all.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));const groups=new Map<string,Standing[]>();all.forEach(p=>groups.set(p.team,[...(groups.get(p.team)||[]),p]));return [...groups.entries()].map(([name,ps])=>({id:name,name,team:name,score:Math.round(ps.reduce((n,p)=>n+p.score,0)/ps.length),gain:Math.round(ps.reduce((n,p)=>n+p.gain,0)/ps.length)})).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));}
export function validateQuiz(q:Quiz){if(!q.title.trim()||q.title.length>100)throw Error('Titolo richiesto (max 100 caratteri).');if(!q.questions.length||q.questions.length>100)throw Error('Inserisci da 1 a 100 domande.');q.questions.forEach((v,i)=>{if(!v.text.trim()||v.text.length>200||v.options.length<2||v.options.length>4||v.options.some(a=>!a.trim()||a.length>120)||new Set(v.options.map(a=>a.trim().toLowerCase())).size!==v.options.length||!v.correct.length||new Set(v.correct).size!==v.correct.length||v.correct.some(a=>!Number.isInteger(a)||a<0||a>=v.options.length)||!TIMES.includes(v.seconds)||(v.points!==undefined&&v.points!==1&&v.points!==2))throw Error('Verifica domanda '+(i+1)+': testo, risposte distinte, soluzioni e tempo.');});return q;}
export function publicQuestion(q:Question):PublicQuestion {return {id:q.id,text:q.text,options:q.options,seconds:q.seconds,multiple:q.correct.length>1,points:q.points??1};}

export function roundComplete(players:Record<string,Player>,submissions:Record<string,Submission>){const ids=Object.keys(players);return ids.length>0&&ids.every(id=>Object.hasOwn(submissions,id));}

// Consecutive exact answers earn 50 extra points each, capped at 250.
export function gradeAnswer(q:Question,s:Submission|undefined,start:number,previousStreak=0){
 const base=score(q,s,start);const streak=base?previousStreak+1:0;const bonus=Math.min(250,Math.max(0,streak-1)*50)*(q.points??1);
 return {gain:base*(q.points??1)+bonus,streak,bonus};
}
export function summarizeRound(q:Question,players:Record<string,Player>,submissions:Record<string,Submission>,start:number):RoundStats{
 const counts=q.options.map(()=>0);let answered=0,correctCount=0;
 for(const id of Object.keys(players)){const s=submissions[id];if(!s)continue;answered++;for(const choice of new Set(s.choices)){if(Number.isInteger(choice)&&choice>=0&&choice<counts.length)counts[choice]++;}if(score(q,s,start)>0)correctCount++;}
 return {counts,answered,total:Object.keys(players).length,correctCount};
}
