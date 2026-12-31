import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from 'vitest';
import type {Quiz} from './model';
import {type ShareInfo,prepareShare} from './community';
import type {DatabaseReference} from 'firebase/database';
const server=vi.hoisted(()=>({
 user:{uid:'owner123',emailVerified:true,isAnonymous:false},
 get:vi.fn(async(_ref:DatabaseReference):Promise<{val:()=>unknown}>=>({val:()=>null})),
 update:vi.fn(async(_ref:DatabaseReference,_data:unknown)=>{})
}));
vi.mock('firebase/auth',async importOriginal=>{
 const original=await importOriginal<typeof import('firebase/auth')>();
 return {...original,getAuth:()=>({currentUser:server.user,authStateReady:async()=>{}}),setPersistence:async()=>{}};
});
vi.mock('firebase/database',async importOriginal=>{
 const original=await importOriginal<typeof import('firebase/database')>();
 return {...original,get:server.get,update:server.update,onValue:vi.fn()};
});
import {connect,publishShare,publishSharePack,revokeShare,fetchShare} from './firebase';
const quiz:Quiz={id:'local',title:'Test Community',questions:[{id:'q',text:'Due più due?',options:['4','5'],correct:[0],seconds:20}]};
function setReads(existing:Record<string,ShareInfo>|null=null){
 server.get.mockImplementation(async reference=>({val:()=>reference.key==='nickname'?'test_user':reference.key==='owner123'?existing:null}));
}
describe('Community Firebase SDK root updates',()=>{
 beforeAll(async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({json:async()=>({apiKey:'demo',projectId:'demo-quizbattle',databaseURL:'https://demo-quizbattle-default-rtdb.firebaseio.com',appId:'demo'})})));
  await connect();
 });
 afterAll(()=>vi.unstubAllGlobals());
 beforeEach(()=>{server.update.mockClear();server.get.mockClear();setReads();});
 it('loads a share snapshot for direct hosting without database writes and rejects missing or mismatched content',async()=>{
  const key={owner:'owner123',slot:'s0',token:'a'.repeat(32)};
  for(const visibility of ['public','link'] as const){
   const {info,json}=prepareShare(quiz,visibility,'',key,123);
   server.get.mockImplementation(async reference=>({val:()=>reference.key===key.token?{info,quiz:json}:null}));
   const shared=await fetchShare(key);
   expect(shared.info.visibility).toBe(visibility);expect(shared.quiz.title).toBe(quiz.title);
   expect(shared.quiz.questions[0].correct).toEqual([0]);expect(shared.quiz.id).not.toBe(quiz.id);
   server.get.mockImplementation(async reference=>({val:()=>reference.key===key.token?{info:{...info,count:2},quiz:json}:null}));
   await expect(fetchShare(key)).rejects.toThrow();
  }
  setReads();await expect(fetchShare(key)).rejects.toThrow('Quiz condiviso non trovato');
  expect(server.update).not.toHaveBeenCalled();
 });
 it('publishes a group with one atomic root update, no public catalog entries',async()=>{
  const infos=await publishSharePack([quiz,{...quiz,id:'local2',title:'Second'}]);
  expect(infos.map(i=>i.slot)).toEqual(['s0','s1']);expect(server.update).toHaveBeenCalledTimes(1);
  const [root,changes]=server.update.mock.calls[0];
  expect(root.key).toBeNull();expect(root.parent).toBeNull();expect(Object.keys(changes as object)).toHaveLength(4);
  for(const info of infos){
   expect(info.visibility).toBe('link');
   expect(changes).toMatchObject({['sharedQuizzes/'+info.owner+'/'+info.slot+'/'+info.token]:{info,quiz:expect.any(String)},['shareIndex/'+info.owner+'/'+info.slot]:info});
  }
 });
 it('publishes the whole group to Community in one root update with matching individual entries',async()=>{
  const infos=await publishSharePack([quiz,{...quiz,id:'local2',title:'Second'}],'public');
  expect(infos.map(i=>i.slot)).toEqual(['s0','s1']);expect(server.update).toHaveBeenCalledTimes(1);
  const [root,changes]=server.update.mock.calls[0];
  expect(root.key).toBeNull();expect(root.parent).toBeNull();expect(Object.keys(changes as object)).toHaveLength(6);
  for(const info of infos){
   expect(info.visibility).toBe('public');
   expect(changes).toMatchObject({['sharedQuizzes/'+info.owner+'/'+info.slot+'/'+info.token]:{info,quiz:expect.any(String)},['shareIndex/'+info.owner+'/'+info.slot]:info,['quizCatalog/'+info.owner+'_'+info.slot]:info});
  }
 });
 it('writes nothing if any quiz is invalid or there are insufficient free slots',async()=>{
  await expect(publishSharePack([quiz,{...quiz,id:'invalid',questions:[]}])).rejects.toThrow();
  const info:ShareInfo={owner:'owner123',slot:'s0',token:'a'.repeat(32),title:'Test',category:'',description:'',author:'test_user',publishedAt:123,count:1,visibility:'link'};
  setReads(Object.fromEntries(Array.from({length:9},(_,i)=>['s'+i,{...info,slot:'s'+i}])));
  await expect(publishSharePack([quiz,{...quiz,id:'local2'}])).rejects.toThrow('Slot disponibili: 1');
  await expect(publishSharePack([quiz,{...quiz,id:'local2'}],'public')).rejects.toThrow('Slot disponibili: 1');
  expect(server.update).not.toHaveBeenCalled();
 });
 for(const visibility of ['public','link'] as const){
  it('publishes '+visibility+' with one atomic update at the actual SDK root',async()=>{
   const info=await publishShare(quiz,visibility,'Test');
   expect(server.update).toHaveBeenCalledTimes(1);
   const [root,changes]=server.update.mock.calls[0];
   expect(root.key).toBeNull();expect(root.parent).toBeNull();
   const payload='sharedQuizzes/'+info.owner+'/'+info.slot+'/'+info.token;
   expect(changes).toMatchObject({[payload]:{info,quiz:expect.any(String)},['shareIndex/'+info.owner+'/'+info.slot]:info});
   expect(Object.hasOwn(changes as object,'quizCatalog/'+info.owner+'_'+info.slot)).toBe(visibility==='public');
  });
  it('revokes '+visibility+' with one atomic update at the actual SDK root',async()=>{
   const info:ShareInfo={owner:'owner123',slot:'s0',token:'a'.repeat(32),title:'Test',category:'',description:'',author:'test_user',publishedAt:123,count:1,visibility};
   server.get.mockImplementation(async reference=>({val:()=>reference.key==='s0'?info:null}));
   await revokeShare(info);
   expect(server.update).toHaveBeenCalledTimes(1);
   const [root,changes]=server.update.mock.calls[0];
   expect(root.key).toBeNull();expect(root.parent).toBeNull();
   expect(changes).toEqual({['sharedQuizzes/owner123/s0/'+info.token]:null,'shareIndex/owner123/s0':null,['engagement/owner123/s0/'+info.token]:null,...(visibility==='public'?{'quizCatalog/owner123_s0':null}:{})});
  });
 }
});
