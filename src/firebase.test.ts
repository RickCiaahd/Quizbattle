import {beforeEach,describe,expect,it,vi} from 'vitest';
import {defaultTeams} from './teams';
import {DEFAULT_SCORING,matchQuiz,publicQuestion,type Question,type Quiz,type Room} from './model';
const dbMocks=vi.hoisted(()=>({
 update:vi.fn(async(_ref:unknown,_value:unknown)=>{}),
 set:vi.fn(async(_ref:unknown,_value:unknown)=>{}),
 get:vi.fn(async(_ref:unknown)=>({val:()=>({alice:{choices:[0],at:2000},bob:{choices:[1],at:3000}})})),
 runTransaction:vi.fn(async(_ref:unknown,fn:(v:unknown)=>unknown,_opts:unknown)=>{fn(null);return {committed:true}}),
 ref:vi.fn((_db:unknown,path:string)=>path)
}));
vi.mock('firebase/database',()=>({
 ...dbMocks, getDatabase:vi.fn(),connectDatabaseEmulator:vi.fn(),onValue:vi.fn(),serverTimestamp:vi.fn(()=>({'.sv':'timestamp'}))
}));
import {createRoom,updateScoring,updateShuffle,startMatch,startQuestion,startMediaTimer,reveal,submit,kickPlayer} from './firebase';
const question:Question={id:'q',text:'Question?',options:['A','B'],correct:[0],seconds:20,points:2};
const quiz:Quiz={id:'quiz',title:'Quiz',questions:[question]};
const rules={...DEFAULT_SCORING,maxPoints:2000 as const, speedBonus:false,wrongPenalty:250 as const,doublePoints:false};
describe('Scoring settings synchronization',()=>{
 beforeEach(()=>vi.clearAllMocks());
 it('requires the new rules before creating a room with typed answers',async()=>{
  const textQuiz:Quiz={...quiz,questions:[{...question,kind:'text',options:[],correct:[],accepted:['Roma']}]};
  dbMocks.get.mockRejectedValueOnce(new Error('Permission denied'));
  await expect(createRoom(textQuiz,'solo')).rejects.toThrow('regole Firebase 0.3');
  expect(dbMocks.runTransaction).not.toHaveBeenCalled();
  await createRoom(textQuiz,'solo');expect(dbMocks.runTransaction).toHaveBeenCalledTimes(1);
 });
 it('writes typed or choice submissions without mixing payload types and uses server timestamps',async()=>{
  await submit('123456',1,'Roma');
  expect(dbMocks.set).toHaveBeenLastCalledWith('rooms/123456/submissions/1/',{text:'Roma',at:{'.sv':'timestamp'}});
  await submit('123456',1,[0]);
  expect(dbMocks.set).toHaveBeenLastCalledWith('rooms/123456/submissions/1/',{choices:[0],at:{'.sv':'timestamp'}});
 });
 it('kicks a player atomically and records the blocked identity',async()=>{
  await kickPlayer('123456','alice');expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456',{'players/alice':null,'kicked/alice':true});
 });
 it('writes default settings to each new room',async()=>{
  await createRoom(quiz,'solo');
  const fn=dbMocks.runTransaction.mock.calls[0][1];
  expect(fn(null)).toMatchObject({phase:'lobby',scoring:DEFAULT_SCORING,shuffle:{questions:false,answers:false,seed:expect.any(Number)}});
 });
 it('persists settings and publishes effective multiplier',async()=>{
  await updateScoring('123456',rules);
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',{scoring:rules});
  await startQuestion('123456',quiz,0,rules);
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',expect.objectContaining({phase:'question',question:expect.objectContaining({points:1})}));
 });
 it('updates independent lobby choices without changing the saved seed',async()=>{
  const room:Room={owner:'host',title:quiz.title,mode:'solo',phase:'lobby',index:-1,total:1,createdAt:1000,scoring:rules,shuffle:{questions:false,answers:true,seed:123}};
  await updateShuffle('123456',{questions:true});
  const fn=dbMocks.runTransaction.mock.calls[0][1];
  expect(fn(room)).toEqual({...room,shuffle:{questions:true,answers:true,seed:123}});
  expect(fn({...room,phase:'question'})).toBeUndefined();
  expect(fn(null)).toBeUndefined();
  dbMocks.runTransaction.mockResolvedValueOnce({committed:false});
  await expect(updateShuffle('123456',{answers:false})).rejects.toThrow('solo prima');
 });
 it('starts with the room’s saved order and scoring, without revealing the solution',async()=>{
  const original:Quiz={...quiz,questions:[question,{...question,id:'q2',text:'Question 2?'}]};
  const shuffle={questions:true,answers:true,seed:123};
  const room:Room={owner:'host',title:quiz.title,mode:'solo',phase:'lobby',index:-1,total:2,createdAt:1000,scoring:rules,shuffle};
  await startMatch('123456',original);
  const fn=dbMocks.runTransaction.mock.calls[0][1];
  const q=matchQuiz(original,shuffle).questions[0];
  expect(fn(room)).toMatchObject({phase:'question',index:0,shuffle,question:publicQuestion(q,rules),correct:null,solution:null});
  expect((fn(room) as Room).question).not.toHaveProperty('correct');
  expect(fn({...room,phase:'reveal'})).toBeUndefined();
  dbMocks.runTransaction.mockResolvedValueOnce({committed:false});
  await expect(startMatch('123456',original)).rejects.toThrow('già iniziata');
 });
 it('locks the automatic team criterion in the first-round transaction after random assignment',async()=>{
  for(const [count,expected] of [[4,'sum'],[5,'average']] as const){
   vi.clearAllMocks();
   const teamSettings={...defaultTeams(2),assignment:'random' as const};
   const room:Room={owner:'host',title:quiz.title,mode:'team',phase:'lobby',index:-1,total:1,createdAt:1000,teamSettings};
   const players=Object.fromEntries(Array.from({length:count},(_,i)=>['p'+i,{name:'P'+i,team:'pending'}]));
   dbMocks.get.mockResolvedValueOnce({val:()=>players} as unknown as Awaited<ReturnType<typeof dbMocks.get>>);
   await startMatch('123456',quiz,teamSettings,'auto');
   expect(dbMocks.update.mock.calls[0]).toEqual(['rooms/123456/meta',{joinClosed:true}]);
   expect(dbMocks.update.mock.calls[1][0]).toBe('rooms/123456');
   const fn=dbMocks.runTransaction.mock.calls.at(-1)![1];
   expect(fn(room)).toMatchObject({phase:'question',teamSettings:{aggregation:expected}});
   expect(fn({...room,phase:'question'})).toBeUndefined();
  }
 });
 it('grades all players using the saved room settings',async()=>{
  const room:Room={owner:'host',title:quiz.title,mode:'solo',phase:'question',index:0,total:1,createdAt:1000,startedAt:1000,scoring:rules};
  await reveal('123456',room,quiz,{alice:{name:'Alice',team:''},bob:{name:'Bob',team:''},carol:{name:'Carol',team:''}});
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',expect.objectContaining({phase:'reveal',board:{
   alice:expect.objectContaining({score:2000,gain:2000,streak:0}),bob:expect.objectContaining({score:-250,gain:-250}),carol:expect.objectContaining({score:0,gain:0})
  },stats:expect.objectContaining({correctCount:1,answered:2,total:3})}));
 });
 it('writes synchronized future timestamps for optional preparation, without shortening the answer time',async()=>{
  await startQuestion('123456',quiz,0,rules,undefined,{notice:3,reading:5});
  const patch=dbMocks.update.mock.calls.at(-1)![1] as {questionAt:number;startedAt:number;deadline:number};
  expect(patch.startedAt-patch.questionAt).toBe(5000);expect(patch.deadline-patch.startedAt).toBe(20000);
  expect(patch.questionAt).toBeGreaterThan(Date.now());
 });
 it('parks a media round with no deadline, then opens the timer exactly once',async()=>{
  const clip:Quiz={...quiz,questions:[{...question,media:{kind:'audio',url:'https://example.com/clip.wav',start:0,end:15,timing:'after'}}]};
  await startQuestion('123456',clip,0);
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',expect.objectContaining({phase:'media',index:0,startedAt:null,deadline:null,correct:null}));
  const room={owner:'host',title:'clip',mode:'solo',phase:'media',index:0,total:1,createdAt:1000,question:publicQuestion(clip.questions[0])};
  await startMediaTimer('123456',0);
  const fn=dbMocks.runTransaction.mock.calls.at(-1)![1];const next=fn(room) as Room;
  expect(next.phase).toBe('question');expect(next.deadline!-next.startedAt!).toBe(20000);
  expect(fn(next)).toBeUndefined();expect(fn({...room,index:1})).toBeUndefined();
  await startQuestion('123456',{...clip,questions:[{...clip.questions[0],media:{...clip.questions[0].media!,timing:'during'}}]},0);
  expect(dbMocks.update).toHaveBeenLastCalledWith('rooms/123456/meta',expect.objectContaining({phase:'question',startedAt:expect.any(Number),deadline:expect.any(Number)}));
 });

});
