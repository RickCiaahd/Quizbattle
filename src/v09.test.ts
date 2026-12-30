import {describe,it,expect} from 'vitest';
import {nextEngagement,EMPTY_STATS,EMPTY_INTERACTION,normalizeProfile,parseFavorites,averageRating} from './social';
import {makeQuizWorkbook} from './exportExcel';
import {importExcel} from './import';
import {type Quiz} from './model';
const quiz:Quiz={id:'q',title:'Quiz multimediale',category:'Test',questions:[{id:'a',text:'Ascolta',options:['A','B'],correct:[0],seconds:20,media:{kind:'audio',url:'https://example.com/audio.mp3',start:0,end:8,timing:'after'}},{id:'b',text:'Testo',kind:'text',options:[],correct:[],accepted:['uno|due','tre'],seconds:30},{id:'c',text:'Numero',kind:'number',options:[],correct:[],target:42,tolerance:1,seconds:10}]};
describe('Community 0.9',()=>{
 it('counts unique imports and replaces votes without incrementing count',()=>{
  let stats=nextEngagement(EMPTY_STATS,EMPTY_INTERACTION,{rating:0,imported:true});expect(stats).toEqual({sum:0,ratings:0,imports:1});
  stats=nextEngagement(stats,{rating:0,imported:true},{rating:5,imported:true});expect(averageRating(stats)).toBe(5);
  stats=nextEngagement(stats,{rating:5,imported:true},{rating:3,imported:true});expect(stats).toEqual({sum:3,ratings:1,imports:1});
  expect(nextEngagement(stats,{rating:3,imported:true},{rating:0,imported:true})).toEqual({sum:0,ratings:0,imports:1});
  expect(()=>nextEngagement(EMPTY_STATS,EMPTY_INTERACTION,{rating:5,imported:false})).toThrow();
 });
 it('validates public profile and favorites',()=>{expect(normalizeProfile({nickname:'test',avatar:'⚡',bio:' Ciao '})).toEqual({nickname:'test',avatar:'⚡',bio:'Ciao'});expect(()=>normalizeProfile({nickname:'admin?',avatar:'x',bio:''})).toThrow();expect(parseFavorites('[]')).toEqual([])});
 it('exports and imports XLSX preserving quiz title, category, text variants and media',async()=>{const wb=await makeQuizWorkbook(quiz);const bytes=await wb.xlsx.writeBuffer();const out=await importExcel(new File([new Uint8Array(bytes)],'test.xlsx'));expect(out.title).toBe(quiz.title);expect(out.category).toBe(quiz.category);expect(out.questions.map(({id,...q})=>q)).toMatchObject(quiz.questions.map(({id,...q})=>q))});
});
