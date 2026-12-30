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
