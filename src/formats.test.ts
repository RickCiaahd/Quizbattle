import {describe,it,expect} from 'vitest';
import {type Question,type Quiz,DEFAULT_SCORING,validateQuiz,publicQuestion,isCorrect,score,gradeAnswer,summarizeRound,shuffleQuiz,matchQuiz,isImageData,parseNumber} from './model';
import {duplicateQuiz,importQuiz} from './media';
const jpeg='data:image/jpeg;base64,AAAA';
const choice:Question={id:'a',text:'Question?',options:['A','B','C'],correct:[0,2],seconds:20,optionImages:{0:jpeg,1:'data:image/png;base64,BBBB'}};
const written:Question={id:'t',kind:'text',text:'Città?',options:[],correct:[],accepted:['Roma','Città eterna'],seconds:20,image:jpeg};
const number:Question={id:'n',kind:'number',text:'Numero?',options:[],correct:[],target:12.5,tolerance:.25,seconds:20};
const tf:Question={id:'v',kind:'truefalse',text:'Vero?',options:['Vero','Falso'],correct:[1],seconds:10};
const quiz:Quiz={id:'quiz',title:'Quiz',category:'Cultura',questions:[choice,written,number,tf]};
describe('QuizBattle 0.3 formats',()=>{
 it('validates all question types and rejects invalid definitions',()=>{
  expect(validateQuiz(quiz)).toBe(quiz);
  for(const q of [{...written,accepted:['Roma','ROMA']},{...written,accepted:[]},{...number,target:NaN},{...number,tolerance:-1},{...tf,correct:[0,1]},{...tf,options:['Sì','No']},{...choice,optionImages:{3:jpeg}},{...written,optionImages:{0:jpeg}}]){
   expect(()=>validateQuiz({...quiz,questions:[q]})).toThrow('Verifica domanda');
  }
 });
 it('normalizes text and permits variants but not partial answers',()=>{
  expect(isCorrect(written,{text:'   CITTÀ   ETERNA  ',at:0})).toBe(true);
  expect(isCorrect(written,{text:'citta eterna',at:0})).toBe(true);
  expect(isCorrect(written,{text:'Rom',at:0})).toBe(false);
  expect(isCorrect(written,{choices:[0],at:0})).toBe(false);
  expect(score(written,{text:'roma',at:10000},0)).toBe(750);
 });
 it('parses signed decimals and rejects invalid numeric text',()=>{
  expect(parseNumber(' -12,5 ')).toBe(-12.5);expect(parseNumber('.25')).toBe(.25);
  for(const s of ['1e2','Infinity','NaN','1.2.3',' ','12kg'])expect(parseNumber(s)).toBeUndefined();
  expect(isCorrect(number,{text:'12,75',at:0})).toBe(true);
  expect(isCorrect(number,{text:'12.76',at:0})).toBe(false);
  expect(isCorrect({...number,tolerance:0},{text:'12.50000000000001',at:0})).toBe(false);
 });
 it('grades written answers with the same scoring and penalty options',()=>{
  const settings={...DEFAULT_SCORING,wrongPenalty:250 as const};
  expect(gradeAnswer({...number,points:2},{text:'12,5',at:10000},0,0,settings).gain).toBe(1500);
  expect(gradeAnswer(number,{text:'15',at:0},0,0,settings).gain).toBe(-250);
  expect(gradeAnswer(number,undefined,0,0,settings).gain).toBe(0);
  expect(isCorrect(tf,{choices:[1],at:0})).toBe(true);
 });
 it('never sends correct text, numeric target or tolerance to players',()=>{
  for(const q of [choice,written,number,tf]){
   const pub=publicQuestion(q);
   for(const secret of ['correct','accepted','target','tolerance'])expect(pub).not.toHaveProperty(secret);
   expect(pub.kind).toBe(q.kind??'choice');
  }
  expect(publicQuestion(written).image).toBe(jpeg);
 });
 it('aggregates written results without publishing submitted text',()=>{
  const p={name:'P',team:''};
  expect(summarizeRound(written,{a:p,b:p,c:p},{a:{text:'Roma',at:0},b:{text:'Milano',at:0}},0)).toEqual({counts:[],answered:2,total:3,correctCount:1});
 });
 it('shuffles options and correctly remaps answer keys and images without modifying original',()=>{
  const mixed=shuffleQuiz(quiz,false,true,()=>0);const a=mixed.questions[0];
  expect(a.options).toEqual(['B','C','A']);expect(a.correct.map(i=>a.options[i])).toEqual(['A','C']);
  expect(a.optionImages?.[2]).toBe(jpeg);expect(a.optionImages?.[0]).toBe(choice.optionImages?.[1]);
  expect(mixed.questions[3].options).toEqual(['Vero','Falso']);expect(choice.options).toEqual(['A','B','C']);
  expect(shuffleQuiz(quiz,true,false,()=>0).questions.map(q=>q.id)).toEqual(['t','n','v','a']);
 });
 it('reconstructs the same shuffled match after a refresh, with independent options',()=>{
  const snapshot=JSON.stringify(quiz);
  expect(matchQuiz(quiz)).toBe(quiz);
  expect(matchQuiz(quiz,{questions:false,answers:false,seed:123})).toBe(quiz);
  const settings={questions:true,answers:true,seed:123};
  const mixed=matchQuiz(quiz,settings);
  expect(matchQuiz(JSON.parse(snapshot),JSON.parse(JSON.stringify(settings)))).toEqual(mixed);
  const mixedChoice=mixed.questions.find(q=>q.id==='a')!;
  expect(mixedChoice.correct.map(i=>mixedChoice.options[i]).sort()).toEqual(['A','C']);
  expect(mixedChoice.optionImages?.[mixedChoice.options.indexOf('A')]).toBe(jpeg);
  expect(mixed.questions.find(q=>q.id==='v')).toEqual(tf);
  expect(matchQuiz(quiz,{...settings,questions:false}).questions.map(q=>q.id)).toEqual(quiz.questions.map(q=>q.id));
  expect(matchQuiz(quiz,{...settings,answers:false}).questions.find(q=>q.id==='a')!.options).toEqual(choice.options);
  expect(JSON.stringify(quiz)).toBe(snapshot);
 });
 it('validates media URLs and the total quota',()=>{
  expect(isImageData(jpeg)).toBe(true);
  for(const image of ['https://example.com/image.png','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,'+'A'.repeat(80000)])expect(isImageData(image)).toBe(false);
  const large='data:image/jpeg;base64,'+'A'.repeat(79000);
  expect(()=>validateQuiz({...quiz,questions:Array.from({length:11},(_,i)=>({...written,id:String(i),image:large}))})).toThrow('Troppe immagini');
 });
 it('duplicates and imports native quizzes with new IDs and all formats/images',async()=>{
  const d=duplicateQuiz(quiz);expect(d.id).not.toBe(quiz.id);expect(d.questions[0].id).not.toBe(choice.id);expect(d.title).toBe('Quiz (copia)');
  const file=new File([JSON.stringify({format:'quizbattle',version:1,quiz})],'quiz.json');
  const imported=await importQuiz(file);expect(imported.id).not.toBe(quiz.id);expect(imported.title).toBe(quiz.title);expect(imported.category).toBe('Cultura');
  expect(imported.questions[1].accepted).toEqual(written.accepted);expect(imported.questions[1].image).toBe(jpeg);
  expect(imported.questions[2].tolerance).toBe(.25);
 });
});
