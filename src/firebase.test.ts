import {beforeEach,describe,expect,it,vi} from 'vitest';
import {DEFAULT_SCORING,type Question,type Quiz,type Room} from './model';
const dbMocks=vi.hoisted(()=>({
 update:vi.fn(async(_ref:unknown,_value:unknown)=>{}),
 get:vi.fn(async(_ref:unknown)=>({val:()=>({alice:{choices:[0],at:2000},bob:{choices:[1],at:3000}})})),
 runTransaction:vi.fn(async(_ref:unknown,fn:(v:unknown)=>unknown,_opts:unknown)=>{fn(null);return {committed:true}}),
 ref:vi.fn((_db:unknown,path:string)=>path)
}));
vi.mock('firebase/database',()=>({
 ...dbMocks, getDatabase:vi.fn(),connectDatabaseEmulator:vi.fn(),onValue:vi.fn(),set:vi.fn(),serverTimestamp:vi.fn()
}));
import {createRoom,updateScoring,startQuestion,reveal} from './firebase';
const question:Question={id:'q',text:'Question?',options:['A','B'],correct:[0],seconds:20,points:2};
const quiz:Quiz={id:'quiz',title:'Quiz',questions:[question]};
const rules={...DEFAULT_SCORING,maxPoints:2000 as const, speedBonus:false,wrongPenalty:250 as const,doublePoints:false};
describe('Scoring settings synchronization',()=>{
 beforeEach(()=>vi.clearAllMocks());
 it('writes default settings to each new room',async()=>{
  await createRoom(quiz,'solo');
  const fn=dbMocks.runTransaction.mock.calls[0][1];
  expect(fn(null)).toMatchObject({phase:'lobby',scoring:DEFAULT_SCORING});
 });
 it('persists settings and publishes effective multiplier',async()=>{
  await updateScoring('123456',rules);
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',{scoring:rules});
  await startQuestion('123456',quiz,0,rules);
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',expect.objectContaining({phase:'question',question:expect.objectContaining({points:1})}));
 });
 it('grades all players using the saved room settings',async()=>{
  const room:Room={owner:'host',title:quiz.title,mode:'solo',phase:'question',index:0,total:1,createdAt:1000,startedAt:1000,scoring:rules};
  await reveal('123456',room,quiz,{alice:{name:'Alice',team:''},bob:{name:'Bob',team:''},carol:{name:'Carol',team:''}});
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',expect.objectContaining({phase:'reveal',board:{
   alice:expect.objectContaining({score:2000,gain:2000,streak:0}),bob:expect.objectContaining({score:-250,gain:-250}),carol:expect.objectContaining({score:0,gain:0})
  },stats:expect.objectContaining({correctCount:1,answered:2,total:3})}));
 });
});
