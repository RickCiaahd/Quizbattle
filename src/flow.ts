export type FlowSettings={autoAdvance:boolean;leaderboard:boolean;playerMedia?:boolean};
export const defaultFlow:FlowSettings={autoAdvance:false,leaderboard:true};
export function resolveFlow(v?:Partial<FlowSettings>):FlowSettings{return {autoAdvance:v?.autoAdvance===true,leaderboard:v?.leaderboard!==false,...(v?.playerMedia===true?{playerMedia:true}:{})}}
export type PauseWindow={from:number;to:number};
export function activeElapsed(at:number,start:number,pauses?:Record<string,PauseWindow>|PauseWindow[]){
 const elapsed=Math.max(0,at-start);
 return Math.max(0,elapsed-Object.values(pauses||{}).reduce((sum,p)=>sum+Math.max(0,Math.min(at,p.to)-Math.max(start,p.from)),0));
}
export function remainingMs(room:{deadline?:number;pausedAt?:number;phase:string},now:number){
 return Math.max(0,(room.deadline??0)-(room.phase==='paused'?(room.pausedAt??now):now));
}
export function resumeWindow(room:{deadline?:number;pausedAt?:number;pauses?:Record<string,PauseWindow>},now:number){
 if(room.pausedAt===undefined||room.deadline===undefined||now<room.pausedAt)throw Error('Pausa non valida.');
 const pauses={...room.pauses};const index=Object.keys(pauses).length;if(index>=20)throw Error('Limite pause raggiunto.');
 return {pauses:{...pauses,[index]:{from:room.pausedAt,to:now}},deadline:room.deadline+now-room.pausedAt}
}

/** New lobbies default to both intervals; older rooms without timing keep their original pace. */
export type TimingSeconds=0|3|5;
export type TimingSettings={notice:TimingSeconds;reading:TimingSeconds};
export const defaultTiming:TimingSettings={notice:3,reading:3};
const validSeconds=(v:unknown):TimingSeconds=>v===3||v===5?v:0;
export function resolveTiming(v?:Partial<TimingSettings>):TimingSettings{return {notice:validSeconds(v?.notice),reading:validSeconds(v?.reading)}}
export function scheduleRound(now:number,seconds:number,timing?:TimingSettings,beforeMedia=false){
 const t=resolveTiming(timing),questionAt=Math.round(now)+t.notice*1000;
 const startedAt=beforeMedia?null:questionAt+t.reading*1000;
 return {questionAt,startedAt,deadline:startedAt===null?null:startedAt+seconds*1000};
}
export function roundPreparation(room:{phase:string;questionAt?:number;startedAt?:number}|null|undefined,now:number):{kind:'notice'|'reading';seconds:number}|null{
 if(!room||!['question','media'].includes(room.phase))return null;
 if(typeof room.questionAt==='number'&&now<room.questionAt)return {kind:'notice',seconds:Math.ceil((room.questionAt-now)/1000)};
 if(room.phase==='question'&&typeof room.startedAt==='number'&&now<room.startedAt)return {kind:'reading',seconds:Math.ceil((room.startedAt-now)/1000)};
 return null;
}
export function autoAdvanceDelay(timing?:TimingSettings,final=false){return 8000-(final?0:resolveTiming(timing).notice*1000)}
