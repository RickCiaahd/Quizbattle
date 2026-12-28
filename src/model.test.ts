import {describe,it,expect} from 'vitest';
import {score,standings,validateQuiz,publicQuestion,type Question,type Standing} from './model';
import christmas from './christmas.json';
const q:Question={id:'a',text:'Question?',options:['A','B','C'],correct:[0,2],seconds:20};
describe('QuizBattle',()=>{
 it('validates the 30 Christmas questions',()=>{expect(validateQuiz(christmas).questions).toHaveLength(30)});
 it('scores exact sets, not partial or incorrect ones',()=>{expect(score(q,{choices:[2,0],at:1000},1000)).toBe(1000);expect(score(q,{choices:[0,2],at:11000},1000)).toBe(750);expect(score(q,{choices:[0],at:1000},1000)).toBe(0);expect(score(q,{choices:[0,1],at:1000},1000)).toBe(0);expect(score(q,{choices:[0,2],at:21000},1000)).toBe(500)});
 it('does not expose answers in public questions',()=>expect(publicQuestion(q)).not.toHaveProperty('correct'));
 it('ranks teams by average, not size',()=>{const p=(id:string,team:string,score:number):Standing=>({id,name:id,team,score,gain:0});expect(standings({a:p('a','Aurora',1000),b:p('b','Aurora',0),c:p('c','Cometa',800)},'team').map(x=>x.name)).toEqual(['Cometa','Aurora'])});
});
