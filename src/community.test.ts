import {describe,it,expect} from 'vitest';
import {type Quiz} from './model';
import {shareUrl,parseShareLink,shareRoute,sharedHostRoute,parseSharedHostRoute,prepareShare,importSharedQuiz,nextSlot,sortedShares,createToken,SLOT_IDS,sharePackRoute,sharePackUrl,parseSharePackRoute,parseSharedLinkRoute,prepareSharePack} from './community';
const q:Quiz={id:'local-secret-id',title:'Quiz esempio',category:'Cultura',favorite:true,updatedAt:123,questions:[{id:'secret-question-id',text:'Due più due?',options:['4','5'],correct:[0],seconds:20}]};
const key={owner:'anonymousABC123',slot:'s0',token:'a'.repeat(32)};
describe('Community',()=>{
 it('generates shareable URLs with 128-bit random tokens and rejects invalid paths',()=>{
  expect(createToken()).toMatch(/^[a-f0-9]{32}$/);
  expect(parseShareLink(shareUrl(key,'https://rickciaahd.github.io/Quizbattle/'))).toEqual(key);
  expect(()=>shareRoute({...key,slot:'s10'})).toThrow();
  for(const s of ['invalid','https://example.com/#/shared/a/s0/abc','https://example.com/#/shared/a/s0/'+key.token+'/extra'])expect(()=>parseShareLink(s)).toThrow();
 });
 it('round-trips the direct hosting route and rejects malformed share keys before fetching',()=>{
  expect(sharedHostRoute(key)).toBe('setup-shared/'+key.owner+'/'+key.slot+'/'+key.token);
  expect(parseSharedHostRoute(sharedHostRoute(key).split('/'))).toEqual(key);
  for(const path of [shareRoute(key),'setup-shared/a/s0/abc',sharedHostRoute(key)+'/extra','setup-shared/a/s1'])expect(()=>parseSharedHostRoute(path.split('/'))).toThrow('Link per ospitare non valido.');
  expect(()=>sharedHostRoute({...key,owner:'bad/path'})).toThrow();
 });
 it('creates a snapshot with correct answers but not local ids or preferences, then imports a separate editable copy',()=>{
  const {info,json}=prepareShare(q,'link','Descrizione',key,123456);
  expect(info).toMatchObject({...key,title:q.title,description:'Descrizione',count:1,visibility:'link'});
  expect(json).not.toContain('local-secret-id');expect(json).not.toContain('secret-question-id');expect(json).not.toContain('favorite');
  const copy=importSharedQuiz(json,info);
  expect(copy.id).not.toBe(q.id);expect(copy.questions[0].correct).toEqual([0]);expect(copy.questions[0].id).not.toBe(q.questions[0].id);
  expect(()=>importSharedQuiz(json,{...info,count:2})).toThrow();
  expect(()=>importSharedQuiz('bad')).toThrow();expect(()=>importSharedQuiz('x'.repeat(1000001))).toThrow();
 });
 it('limits sharing to ten slots and cleans invalid metadata',()=>{
  const {info}=prepareShare(q,'public','',key,123456);
  expect(nextSlot({s0:info})).toBe('s1');
  expect(()=>nextSlot(Object.fromEntries(SLOT_IDS.map(slot=>[slot,{...info,slot}])))).toThrow();
  expect(sortedShares({a:info,b:{...info,slot:'s1',publishedAt:200000}}).map(x=>x.slot)).toEqual(['s1','s0']);
 });
});

describe('Grouped sharing',()=>{
 const second={...key,slot:'s1',token:'b'.repeat(32)};
 const base='https://rickciaahd.github.io/Quizbattle/';
 it('round-trips an ordered group of distinct slots for one owner, preserving existing links',()=>{
  const keys=[key,second];
  expect(parseSharePackRoute(sharePackRoute(keys).split('/'))).toEqual(keys);
  expect(parseSharedLinkRoute(sharePackUrl(keys,base))).toBe(sharePackRoute(keys));
  expect(parseSharedLinkRoute(shareUrl(key,base))).toBe(shareRoute(key));
  const ten=SLOT_IDS.map(slot=>({...key,slot}));
  expect(parseSharePackRoute(sharePackRoute(ten).split('/'))).toEqual(ten);
 });
 it('rejects malformed, duplicate, mixed-owner, empty and oversized group links',()=>{
  for(const keys of [[],[key],[key,key],[key,{...second,owner:'another'}],[key,{...second,token:'bad'}],Array.from({length:11},()=>key)])
   expect(()=>sharePackRoute(keys)).toThrow();
  for(const path of ['shared-pack/a/s0/abc/s1/def','shared-pack/a/s0/'+key.token,'shared-pack/a/s0/'+key.token+'/s1/'+second.token+'/extra','shared-pack/a/s0/'+key.token+'/s0/'+second.token])
   expect(()=>parseSharedLinkRoute(base+'#/'+path)).toThrow();
 });
 it('prepares a public pack with one matching catalog entry per distinct slot',()=>{
  const {infos,updates}=prepareSharePack([q,{...q,id:'second',title:'Second'}],null,key.owner,'test_user',123457,'public');
  expect(infos.map(info=>info.visibility)).toEqual(['public','public']);
  expect(Object.keys(updates)).toHaveLength(6);
  for(const info of infos){
   expect(updates['quizCatalog/'+info.owner+'_'+info.slot]).toEqual(info);
   expect(updates['shareIndex/'+info.owner+'/'+info.slot]).toEqual(info);
   const payload=updates['sharedQuizzes/'+info.owner+'/'+info.slot+'/'+info.token] as {info:typeof info;quiz:string};
   expect(payload.info).toEqual(info);expect(importSharedQuiz(payload.quiz,info).title).toBe(info.title);
  }
  expect(()=>prepareSharePack([q,{...q,id:'bad',questions:[]}],null,key.owner,'test_user',123457,'public')).toThrow();
 });
 it('prepares distinct free slots in one link-only patch with all content validated',()=>{
  const existing={s0:prepareShare(q,'public','',key,123456).info};
  const {infos,updates}=prepareSharePack([q,{...q,id:'second',title:'Second'}],existing,key.owner,'test_user',123457);
  expect(infos.map(i=>i.slot)).toEqual(['s1','s2']);
  expect(Object.keys(updates)).toHaveLength(4);
  for(const info of infos){
   expect(info.visibility).toBe('link');expect(info.author).toBe('test_user');
   expect(updates['shareIndex/'+info.owner+'/'+info.slot]).toEqual(info);
   const payload=updates['sharedQuizzes/'+info.owner+'/'+info.slot+'/'+info.token] as {info:typeof info;quiz:string};
   expect(importSharedQuiz(payload.quiz,info).title).toBe(info.title);
  }
  expect(Object.keys(updates).some(k=>k.startsWith('quizCatalog/'))).toBe(false);
  expect(()=>prepareSharePack([q,q],null,key.owner,'test_user',123457)).toThrow();
  expect(()=>prepareSharePack([q,{...q,id:'bad',questions:[]}],null,key.owner,'test_user',123457)).toThrow();
  const nine=Object.fromEntries(SLOT_IDS.slice(0,9).map(slot=>[slot,{...existing.s0,slot}]));
  expect(()=>prepareSharePack([q,{...q,id:'second'}],nine,key.owner,'test_user',123457)).toThrow('Slot disponibili: 1');
 });
});
