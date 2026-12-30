import {describe,it,expect} from 'vitest';
import {type Quiz} from './model';
import {shareUrl,parseShareLink,shareRoute,prepareShare,importSharedQuiz,nextSlot,sortedShares,createToken,SLOT_IDS} from './community';
const q:Quiz={id:'local-secret-id',title:'Quiz esempio',category:'Cultura',favorite:true,updatedAt:123,questions:[{id:'secret-question-id',text:'Due più due?',options:['4','5'],correct:[0],seconds:20}]};
const key={owner:'anonymousABC123',slot:'s0',token:'a'.repeat(32)};
describe('Community',()=>{
 it('generates shareable URLs with 128-bit random tokens and rejects invalid paths',()=>{
  expect(createToken()).toMatch(/^[a-f0-9]{32}$/);
  expect(parseShareLink(shareUrl(key,'https://rickciaahd.github.io/Quizbattle/'))).toEqual(key);
  expect(()=>shareRoute({...key,slot:'s10'})).toThrow();
  for(const s of ['invalid','https://example.com/#/shared/a/s0/abc','https://example.com/#/shared/a/s0/'+key.token+'/extra'])expect(()=>parseShareLink(s)).toThrow();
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
