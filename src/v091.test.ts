import {describe,it,expect} from 'vitest';
import {calculateAwards,normalizePresentation,personalSummary,rankOf} from './awards';
import type {Question,Quiz,Room,Standing} from './model';
import {DEFAULT_SCORING} from './model';
import type {RoundReport} from './report';
import {recordPersonal} from './Presentation';
const q=(id:string,kind:Question['kind']='choice'):Question=>({id,text:'Test '+id,options:kind==='truefalse'?['Vero','Falso']:['A','B'],correct:[0],seconds:10,kind,points:1});
const quiz:Quiz={id:'q',title:'Test premi',questions:[q('1'),q('2','truefalse'),q('3','truefalse')]};
const board:Record<string,Standing>={a:{id:'a',name:'Ada',team:'',score:2205,gain:505},b:{id:'b',name:'Beppe',team:'',score:1780,gain:0},c:{id:'c',name:'Ciro',team:'',score:1950,gain:1000}};
const room:Room={owner:'owner',title:'Test',mode:'solo',phase:'finished',index:2,total:3,createdAt:1000,scoring:DEFAULT_SCORING,board};
const answer=(correct:boolean,ms:number|null)=>({correct,ms});
const rounds:RoundReport[]=[
 {index:0,text:'Test 1',players:{a:answer(true,5000),b:answer(true,100),c:answer(false,2000)}},
 {index:1,text:'Test 2',players:{a:answer(true,1000),b:answer(true,4300),c:answer(true,1000)}},
 {index:2,text:'Test 3',players:{a:answer(true,9900),b:answer(false,null),c:answer(true,0)}}
];
// Ada 750+950+505=2205; Beppe 995+785=1780; Ciro 0+950+1000=1950.
describe('Individual awards',()=>{
 it('calculates speed, accuracy, streak, comeback and timing from complete reports',()=>{
  const results=Object.fromEntries(calculateAwards(room,quiz,rounds).map(a=>[a.id,a]));
  expect(results.fastest.winners.map(w=>w.id)).toEqual(['c']);
  expect(results.professor.winners.map(w=>w.id)).toEqual(['a']);
  expect(results.streak.value).toBe('3 di fila');
  expect(results.accuracy.winners.map(w=>w.id)).toEqual(['a','b']);
  expect(results.comeback.value).toBe('+1 posizione');expect(results.comeback.winners.map(w=>w.id)).toEqual(['a','c']);
  expect(results.veteran.winners.map(w=>w.id)).toEqual(['a','c']);
  expect(results.lastsecond.winners.map(w=>w.id)).toEqual(['a']);
  expect(results.lucky.winners.map(w=>w.id)).toEqual(['a','c']);
 });
 it('does not crown people from incomplete or duplicate reports',()=>{expect(calculateAwards(room,quiz,rounds.slice(1))).toEqual([]);expect(calculateAwards(room,quiz,[rounds[0],rounds[0],rounds[2]])).toEqual([])});
 it('omits rewards without qualifying performances and ignores score mismatch for comeback only',()=>{
  const allWrong=rounds.map(r=>({...r,players:Object.fromEntries(Object.keys(r.players).map(id=>[id,answer(false,null)]))}));
  expect(calculateAwards(room,quiz,allWrong)).toEqual([]);
  const mismatch={...room,board:{...board,a:{...board.a,score:1}}};
  expect(calculateAwards(mismatch,quiz,rounds).some(a=>a.id==='comeback')).toBe(false);
  expect(calculateAwards(mismatch,quiz,rounds).some(a=>a.id==='fastest')).toBe(true);
 });
 it('works in team games but awards individuals',()=>expect(calculateAwards({...room,mode:'team'},quiz,rounds).find(a=>a.id==='fastest')?.winners[0].name).toBe('Ciro'));
 it('ranks tied players equally',()=>{expect(rankOf({...board,b:{...board.b,score:board.a.score}},'b')).toBe(1);expect(rankOf(board,'unknown')).toBeNull()});
});
describe('Personal and presentation state',()=>{
 it('does not double-count a replayed reveal, and missing turns break streaks',()=>{
  const one=recordPersonal({},0,{correct:true,answered:true,rank:2});
  const same=recordPersonal(one,0,{correct:true,answered:true,rank:2});expect(same).toBe(one);
  const two=recordPersonal(one,2,{correct:true,answered:true,rank:1});
  expect(personalSummary(two)).toEqual({correct:2,wrong:0,skipped:0,streak:1,best:1,observed:2});
  expect(personalSummary(recordPersonal(two,3,{correct:false,answered:true,rank:2}))).toMatchObject({wrong:1,streak:0});
 });
 it('validates old/malformed preferences without changing rules',()=>{expect(normalizePresentation({theme:'invalid'})).toEqual({theme:'classic',awards:true});expect(normalizePresentation({theme:'ice',awards:false})).toEqual({theme:'ice',awards:false})});
});
