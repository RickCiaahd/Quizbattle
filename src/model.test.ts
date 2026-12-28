import {describe,it,expect} from 'vitest';
import {score,standings,validateQuiz,publicQuestion,roundComplete,gradeAnswer,summarizeRound,DEFAULT_SCORING,resolveScoring,type Question,type Standing} from './model';
import christmas from './christmas.json';
const q:Question={id:'a',text:'Question?',options:['A','B','C'],correct:[0,2],seconds:20};
describe('QuizBattle',()=>{
 it('validates the 30 Christmas questions',()=>{expect(validateQuiz(christmas).questions).toHaveLength(30)});
 it('scores exact sets, not partial or incorrect ones',()=>{expect(score(q,{choices:[2,0],at:1000},1000)).toBe(1000);expect(score(q,{choices:[0,2],at:11000},1000)).toBe(750);expect(score(q,{choices:[0],at:1000},1000)).toBe(0);expect(score(q,{choices:[0,1],at:1000},1000)).toBe(0);expect(score(q,{choices:[0,2],at:21000},1000)).toBe(500)});
 it('does not expose answers in public questions',()=>expect(publicQuestion(q)).not.toHaveProperty('correct'));
 it('marks only multiple-answer questions as multiple',()=>{expect(publicQuestion(q).multiple).toBe(true);expect(publicQuestion({...q,correct:[0]}).multiple).toBe(false)});
 it('closes early only when all registered players submit',()=>{const p={name:'P',team:''};const a={choices:[0],at:1000};expect(roundComplete({},{})).toBe(false);expect(roundComplete({a:p,b:p},{a})).toBe(false);expect(roundComplete({a:p,b:p},{a,b:a})).toBe(true);expect(roundComplete({a:p,b:p},{a,c:a})).toBe(false)});
 it('scores double points and streaks with bonus cap, resetting on a miss',()=>{
  const a={choices:[0,2],at:1000};expect(gradeAnswer(q,a,1000,0)).toEqual({gain:1000,streak:1,bonus:0});
  expect(gradeAnswer(q,a,1000,1)).toEqual({gain:1050,streak:2,bonus:50});
  expect(gradeAnswer({...q,points:2},a,1000,9)).toEqual({gain:2500,streak:10,bonus:500});
  expect(gradeAnswer(q,undefined,1000,9)).toEqual({gain:0,streak:0,bonus:0});
  expect(publicQuestion({...q,points:2}).points).toBe(2);expect(publicQuestion(q).points).toBe(1);
 });
 it('defaults new games to classic scoring without streaks or penalties',()=>{
  const a={choices:[0,2],at:11000};
  expect(gradeAnswer(q,a,1000,9,DEFAULT_SCORING)).toEqual({gain:750,streak:0,bonus:0});
  expect(gradeAnswer(q,{choices:[1],at:1000},1000,9,DEFAULT_SCORING).gain).toBe(0);
  expect(gradeAnswer({...q,points:2},a,1000,9,DEFAULT_SCORING).gain).toBe(1500);
 });
 it('supports configurable maximum and speed bonus',()=>{
  const late={choices:[0,2],at:21000};
  expect(gradeAnswer(q,late,1000,0,{...DEFAULT_SCORING,maxPoints:500}).gain).toBe(250);
  expect(gradeAnswer(q,late,1000,0,{...DEFAULT_SCORING,maxPoints:2000}).gain).toBe(1000);
  expect(gradeAnswer(q,late,1000,0,{...DEFAULT_SCORING,maxPoints:2000,speedBonus:false}).gain).toBe(2000);
 });
 it('allows independent streak, multiplier and penalty settings',()=>{
  const double={...q,points:2 as const};const right={choices:[0,2],at:11000};
  const rules={...DEFAULT_SCORING,maxPoints:500 as const,streakBonus:true,doublePoints:false,wrongPenalty:250 as const,speedBonus:false};
  expect(gradeAnswer(double,right,1000,2,rules)).toEqual({gain:600,streak:3,bonus:100});
  expect(gradeAnswer(double,{choices:[0],at:1000},1000,3,{...rules,doublePoints:true})).toEqual({gain:-250,streak:0,bonus:0});
  expect(gradeAnswer(double,undefined,1000,3,rules)).toEqual({gain:0,streak:0,bonus:0});
  expect(publicQuestion(double,rules).points).toBe(1);
  expect(publicQuestion(double,{...rules,doublePoints:true}).points).toBe(2);
  expect(gradeAnswer(double,right,1000,2,{...rules,doublePoints:true})).toEqual({gain:1200,streak:3,bonus:200});
 });
 it('keeps old rooms compatible and normalizes partial settings',()=>{
  expect(resolveScoring().streakBonus).toBe(true);
  expect(resolveScoring({speedBonus:false})).toEqual({...DEFAULT_SCORING,speedBonus:false});
  expect(gradeAnswer(q,{choices:[0,2],at:1000},1000,2).gain).toBe(1100);
 });
 it('aggregates unique selections, exact correct players and unanswered players',()=>{
  const p={name:'P',team:''};const players={a:p,b:p,c:p,d:p};const result=summarizeRound(q,players,{a:{choices:[0,2],at:1000},b:{choices:[1],at:1000},c:{choices:[0,0],at:1000},foreign:{choices:[2],at:1000}},1000);
  expect(result).toEqual({counts:[2,1,1],answered:3,total:4,correctCount:1});
 });
 it('ranks teams by average, not size',()=>{const p=(id:string,team:string,score:number):Standing=>({id,name:id,team,score,gain:0});expect(standings({a:p('a','Aurora',1000),b:p('b','Aurora',0),c:p('c','Cometa',800)},'team').map(x=>x.name)).toEqual(['Cometa','Aurora'])});
});
