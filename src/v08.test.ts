import {describe,it,expect} from 'vitest';
import {listDrafts,readDraft,writeDraft,removeDraft,quizVersion,moveQuestion} from './drafts';
import {activeElapsed,remainingMs,resumeWindow,resolveFlow,resolveTiming,defaultTiming,scheduleRound,roundPreparation,autoAdvanceDelay} from './flow';
import {buildRoundReport,summarizeReport,makeReportWorkbook} from './report';
import {type Quiz,type Room,gradeAnswer,DEFAULT_SCORING} from './model';
const quiz:Quiz={id:'a',title:'Titolo',questions:[{id:'q',text:'Domanda?',options:['A','B'],correct:[0],seconds:20}]};
const room:Room={owner:'owner',title:'Test',mode:'solo',phase:'reveal',index:0,total:1,createdAt:1000,startedAt:1000,deadline:26000,pauses:{0:{from:3000,to:8000}},board:{a:{id:'a',name:'A',team:'',score:900,gain:900},b:{id:'b',name:'B',team:'',score:0,gain:0},c:{id:'c',name:'C',team:'',score:0,gain:0}}};
function memoryStorage():Storage{const m=new Map<string,string>();return {get length(){return m.size},key(i){return [...m.keys()][i]??null},getItem(k){return m.get(k)??null},setItem(k,v){m.set(k,v)},removeItem(k){m.delete(k)},clear(){m.clear()}}}
describe('Draft protection',()=>{
 it('isolates accounts and keeps incomplete quiz data outside the final library',()=>{const s=memoryStorage();const draft={quiz:{...quiz,title:''},baseVersion:quizVersion(quiz),savedAt:1};writeDraft(s,'a',draft);expect(readDraft(s,'a','a')).toEqual(draft);expect(listDrafts(s,'b')).toEqual([]);expect(listDrafts(s,'').length).toBe(0);expect(quiz.title).toBe('Titolo');removeDraft(s,'a','a');expect(readDraft(s,'a','a')).toBeNull()});
 it('detects local/remote edits and deletion',()=>{expect(quizVersion({...quiz,title:'Other'})).not.toBe(quizVersion(quiz));expect(quizVersion(undefined)).toBeNull();expect(quizVersion(structuredClone(quiz))).toBe(quizVersion(quiz))});
 it('moves questions intact without mutating original',()=>{const q=[1,2,3];expect(moveQuestion(q,0,2)).toEqual([2,3,1]);expect(q).toEqual([1,2,3]);expect(moveQuestion(q,0,5)).toBe(q)});
});
describe('Pause and reports',()=>{
 it('preserves scores before and after a pause',()=>{const start=1000;expect(activeElapsed(2000,start,room.pauses)).toBe(1000);expect(activeElapsed(9000,start,room.pauses)).toBe(3000);expect(gradeAnswer(quiz.questions[0],{choices:[0],at:start+activeElapsed(9000,start,room.pauses)},start,0,DEFAULT_SCORING)).toEqual(gradeAnswer(quiz.questions[0],{choices:[0],at:4000},start,0,DEFAULT_SCORING));expect(remainingMs({...room,phase:'paused',pausedAt:3000,deadline:21000},5000)).toBe(18000)});
 it('resumes with unchanged remaining time and accumulates pauses',()=>{expect(resumeWindow({pausedAt:10000,deadline:26000,pauses:room.pauses},14000)).toEqual({deadline:30000,pauses:{0:{from:3000,to:8000},1:{from:10000,to:14000}}});expect(resolveFlow()).toEqual({autoAdvance:false,leaderboard:true})});
 it('creates a real workbook with both sheets and numeric percentages',async()=>{const {Workbook}=await import('exceljs');const round=buildRoundReport(quiz.questions[0],room,{a:{name:'A',team:''}},{a:{choices:[0],at:2000}});const wb=await makeReportWorkbook(room,[round]);const read=new Workbook();await read.xlsx.load(await wb.xlsx.writeBuffer());expect(read.worksheets.map(s=>s.name)).toEqual(['Giocatori','Domande']);expect(read.getWorksheet('Domande')?.getCell('F2').value).toBe(1);expect(read.getWorksheet('Domande')?.getCell('G2').value).toBe(1)});
 it('treats unanswered as incorrect but excludes them from response time averages',()=>{const players={a:{name:'A',team:''},b:{name:'B',team:''},c:{name:'C',team:''}};const round=buildRoundReport(quiz.questions[0],room,players,{a:{choices:[0],at:9000},b:{choices:[1],at:2000}});expect(round.players).toEqual({a:{correct:true,ms:3000},b:{correct:false,ms:1000},c:{correct:false,ms:null}});const report=summarizeReport(room,[round]);expect(report.questions[0]).toMatchObject({total:3,answered:2,correct:1,accuracy:1/3,averageMs:2000});expect(report.rows.find(x=>x.id==='c')).toMatchObject({accuracy:0,averageMs:null})});
});

describe('Optional pre-question notice and reading time',()=>{
 it('starts the effective timer only after both intervals and preserves the full answer duration',()=>{
  const times=scheduleRound(1000,20,defaultTiming);
  expect(times).toEqual({questionAt:4000,startedAt:7000,deadline:27000});
  const room={phase:'question',questionAt:times.questionAt,startedAt:times.startedAt!};
  expect(roundPreparation(room,1000)).toEqual({kind:'notice',seconds:3});
  expect(roundPreparation(room,4000)).toEqual({kind:'reading',seconds:3});
  expect(roundPreparation(room,6999)).toEqual({kind:'reading',seconds:1});
  expect(roundPreparation(room,7000)).toBeNull();
  expect(activeElapsed(8000,times.startedAt!)).toBe(1000);
 });
 it('supports independent settings, older rooms and media without duplicate reading',()=>{
  expect(resolveTiming()).toEqual({notice:0,reading:0});
  expect(scheduleRound(1000,10,{notice:0,reading:5})).toEqual({questionAt:1000,startedAt:6000,deadline:16000});
  expect(scheduleRound(1000,10,{notice:5,reading:0})).toEqual({questionAt:6000,startedAt:6000,deadline:16000});
  expect(scheduleRound(1000,10)).toEqual({questionAt:1000,startedAt:1000,deadline:11000});
  expect(scheduleRound(1000,10,defaultTiming,true)).toEqual({questionAt:4000,startedAt:null,deadline:null});
  expect(roundPreparation({phase:'media',questionAt:4000},3999)).toEqual({kind:'notice',seconds:1});
  expect(roundPreparation({phase:'media',questionAt:4000},4000)).toBeNull();
  expect(roundPreparation({phase:'paused',questionAt:4000,startedAt:7000},1000)).toBeNull();
  expect(autoAdvanceDelay(defaultTiming)).toBe(5000);
  expect(autoAdvanceDelay(defaultTiming,true)).toBe(8000);
 });
});
