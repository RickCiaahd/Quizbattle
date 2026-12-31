import type {Room} from './model';
import {teamAggregationKey} from './teams';

export type SavedHost={pin:string;title:string};
export type ManagedRoom=SavedHost & {status:'open'|'finished'|'unavailable';room?:Room;reason?:string};
export type RoomAccess={read:(pin:string)=>Promise<Room|null>;remove:(pin:string)=>Promise<void>};
export type Inspection={kind:'listed';entry:ManagedRoom}|{kind:'deleted'|'missing';pin:string};

const HOST_PREFIX='qb-host-';
const HOST_KEY=/^qb-host-(\d{6})$/;

/** Existing installations already store one quiz copy for each hosted PIN. */
export function savedHosts(storage:Storage):SavedHost[]{
 const result:SavedHost[]=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);const match=key?.match(HOST_KEY);if(!key||!match)continue;
  let title='Partita';
  try{const q=JSON.parse(storage.getItem(key)||'null');if(typeof q?.title==='string'&&q.title.trim())title=q.title;}catch{/* Keep the PIN even if its quiz copy is damaged. */}
  result.push({pin:match[1],title});
 }
 return result;
}
export function forgetHost(storage:Storage,pin:string){
 storage.removeItem(HOST_PREFIX+pin);
 storage.removeItem(teamAggregationKey(pin));
 for(const key of ['qb-last-host','qb-last-play']){
  if(storage.getItem(key)===JSON.stringify(pin))storage.removeItem(key);
 }
}
export function permissionDenied(error:unknown){
 const e=error as {code?:unknown;message?:unknown}|null;
 return /permission[_ -]denied/i.test(String(e?.code??''))||/permission[_ -]denied/i.test(String(e?.message??error));
}

/**
 * Current database rules make expired metadata unreadable but still allow its
 * owner to delete the whole room. Never remove an accessible room automatically,
 * never enumerate the shared database, and retain references on transient errors.
 */
export async function inspectHost(saved:SavedHost,uid:string,access:RoomAccess):Promise<Inspection>{
 const unavailable=(reason:string):Inspection=>({kind:'listed',entry:{...saved,status:'unavailable',reason}});
 let room:Room|null;
 try{room=await access.read(saved.pin);}
 catch(error){
  if(!permissionDenied(error))return unavailable('Verifica non riuscita. Riprova quando sei online.');
  try{await access.remove(saved.pin);return {kind:'deleted',pin:saved.pin};}
  catch{return unavailable('Stanza non accessibile o identità originale non disponibile. Riprova più tardi.');}
 }
 if(!room)return {kind:'missing',pin:saved.pin};
 if(room.owner!==uid)return unavailable('La stanza non appartiene a questa identità.');
 return {kind:'listed',entry:{pin:saved.pin,title:room.title,status:room.phase==='finished'?'finished':'open',room}};
}

/** Manual deletion re-checks ownership and creation time before removing a PIN. */
export async function removeManagedRoom(entry:ManagedRoom,uid:string,access:RoomAccess){
 let room:Room|null;
 try{room=await access.read(entry.pin);}
 catch(error){
  if(!permissionDenied(error))throw error;
  // The server can still authorize deletion if this room has just expired.
  await access.remove(entry.pin);return;
 }
 if(!room)return;
 if(room.owner!==uid||!entry.room||room.createdAt!==entry.room.createdAt)throw Error('La stanza è cambiata. Aggiorna la lista prima di eliminarla.');
 await access.remove(entry.pin);
}
