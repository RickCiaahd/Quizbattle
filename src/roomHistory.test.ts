import {describe,it,expect,vi} from 'vitest';
import {savedHosts,forgetHost,inspectHost,removeManagedRoom,permissionDenied,type ManagedRoom,type RoomAccess} from './roomHistory';
import type {Room} from './model';
const pin='123456';
const saved={pin,title:'Quiz di Natale'};
const room:Room={owner:'host',title:saved.title,mode:'solo',phase:'lobby',index:-1,total:10,createdAt:1000};
const access=(r:Room|null):RoomAccess=>({read:vi.fn(async()=>r),remove:vi.fn(async()=>{})});
const denied=new Error('Permission denied');
function memoryStorage(initial:Record<string,string>):Storage{
 const map=new Map(Object.entries(initial));
 return {get length(){return map.size},key(i){return [...map.keys()][i]??null},getItem(k){return map.get(k)??null},setItem(k,v){map.set(k,v)},removeItem(k){map.delete(k)},clear(){map.clear()}};
}
describe('Hosted room history and cleanup',()=>{
 it('migrates every older local quiz copy instead of only the latest room',()=>{
  const storage=memoryStorage({'qb-host-123456':JSON.stringify({title:'Prima'}),'qb-host-654321':JSON.stringify({title:'Seconda'}),'qb-host-111111':'bad json','qb-last-host':JSON.stringify('654321'),'qb-host-invalid':'{}','qb-quizzes':'[]'});
  expect(savedHosts(storage)).toEqual([{pin:'123456',title:'Prima'},{pin:'654321',title:'Seconda'},{pin:'111111',title:'Partita'}]);
  forgetHost(storage,'654321');
  expect(storage.getItem('qb-host-654321')).toBeNull();expect(storage.getItem('qb-last-host')).toBeNull();
  expect(storage.getItem('qb-quizzes')).toBe('[]');expect(savedHosts(storage)).toHaveLength(2);
 });
 it('forgets only the matching room and resume pointers',()=>{
  const storage=memoryStorage({'qb-host-123456':'{}','qb-last-host':'"123456"','qb-last-play':'"654321"','qb-quizzes':'[]'});
  forgetHost(storage,pin);expect(storage.getItem('qb-last-play')).toBe('"654321"');expect(storage.getItem('qb-quizzes')).toBe('[]');
 });
 it('lists readable active rooms and finished results without auto-deleting them',async()=>{
  for(const phase of ['lobby','question','grading','reveal','finished'] as const){
   const api=access({...room,phase});
   expect(await inspectHost(saved,'host',api)).toMatchObject({kind:'listed',entry:{status:phase==='finished'?'finished':'open',room:{phase}}});
   expect(api.remove).not.toHaveBeenCalled();
  }
 });
 it('deletes an expired room only when the database authorizes the deletion',async()=>{
  const api=access(null);vi.mocked(api.read).mockRejectedValue(denied);
  expect(await inspectHost(saved,'host',api)).toEqual({kind:'deleted',pin});expect(api.remove).toHaveBeenCalledWith(pin);
 });
 it('retains the reference if deletion is denied for a former identity or another owner',async()=>{
  const api=access(null);vi.mocked(api.read).mockRejectedValue(denied);vi.mocked(api.remove).mockRejectedValue(denied);
  expect(await inspectHost(saved,'host',api)).toMatchObject({kind:'listed',entry:{status:'unavailable'}});
  const other=access({...room,owner:'stranger'});
  expect(await inspectHost(saved,'host',other)).toMatchObject({kind:'listed',entry:{status:'unavailable'}});
  expect(other.remove).not.toHaveBeenCalled();
 });
 it('does not attempt deletion on transient read errors',async()=>{
  const api=access(null);vi.mocked(api.read).mockRejectedValue(new Error('Client is offline'));
  expect(await inspectHost(saved,'host',api)).toMatchObject({kind:'listed',entry:{status:'unavailable'}});
  expect(api.remove).not.toHaveBeenCalled();
 });
 it('forgets a server-confirmed missing room without trying to delete it',async()=>{
  const api=access(null);expect(await inspectHost(saved,'host',api)).toEqual({kind:'missing',pin});expect(api.remove).not.toHaveBeenCalled();
 });
 it('manually deletes the same room, but rejects a reused PIN or different owner',async()=>{
  const entry:ManagedRoom={...saved,status:'open',room};
  const api=access(room);await removeManagedRoom(entry,'host',api);expect(api.remove).toHaveBeenCalledWith(pin);
  for(const changed of [{...room,createdAt:2000},{...room,owner:'stranger'}]){
   const other=access(changed);await expect(removeManagedRoom(entry,'host',other)).rejects.toThrow('stanza è cambiata');expect(other.remove).not.toHaveBeenCalled();
  }
 });
 it('can manually close a room that expired after listing and does not hide a failed write',async()=>{
  const entry:ManagedRoom={...saved,status:'open',room};
  const api=access(null);vi.mocked(api.read).mockRejectedValue(denied);
  await removeManagedRoom(entry,'host',api);expect(api.remove).toHaveBeenCalledWith(pin);
  vi.mocked(api.remove).mockRejectedValue(denied);await expect(removeManagedRoom(entry,'host',api)).rejects.toThrow('Permission denied');
 });
 it('recognizes Firebase permission errors without treating network errors as expiry',()=>{
  expect(permissionDenied(denied)).toBe(true);expect(permissionDenied({code:'PERMISSION_DENIED'})).toBe(true);
  expect(permissionDenied(new Error('permission_denied'))).toBe(true);expect(permissionDenied(new Error('network error'))).toBe(false);
 });
});
