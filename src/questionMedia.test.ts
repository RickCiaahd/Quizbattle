import {describe,it,expect} from 'vitest';
import {normalizeMedia,youtubeId,type QuestionMedia} from './questionMedia';
import {validateQuiz,publicQuestion,type Quiz} from './model';
import {sanitizeImportedQuiz} from './media';
import {prepareShare,importSharedQuiz} from './community';
import {encodeCloud,decodeCloud} from './account';
import {TEMPLATE_QUIZ,TEMPLATE_HEADERS,TEMPLATE_ROWS} from './importGuide';
import {Workbook} from 'exceljs';
import {importExcel} from './import';
const media:QuestionMedia={kind:'audio',url:'https://example.com/clip.wav',start:2,end:15,timing:'after'};
const q:Quiz={id:'a',title:'Clip',questions:[{id:'q',text:'Question?',options:['A','B'],correct:[0],seconds:20,media}]};
describe('Media and import models',()=>{
 it('normalizes YouTube URLs without accepting deceptive domains or arbitrary embeds',()=>{
  const id='aBcDeFgHiJ1';expect(youtubeId('https://youtu.be/'+id+'?t=9')).toBe(id);
  expect(normalizeMedia({...media,kind:'youtube',url:'https://www.youtube.com/shorts/'+id}).url).toBe('https://www.youtube.com/watch?v='+id);
  for(const url of ['https://youtube.com.evil.example/watch?v='+id,'https://evil.example/'+id,'http://youtu.be/'+id,'https://user@youtu.be/'+id])expect(()=>normalizeMedia({...media,kind:'youtube',url})).toThrow();
 });
 it('rejects unsafe URLs, unsupported types and invalid clip boundaries',()=>{
  for(const patch of [{url:'javascript:alert(1)'},{url:'http://example.com/test.mp3'},{url:'https://127.0.0.1/test.mp3'},{url:'https://example.com/page.html'},{url:'https://user:pass@example.com/clip.mp3'},{start:-1},{end:2},{end:300},{timing:'unknown'}])expect(()=>normalizeMedia({...media,...patch})).toThrow();
  expect(normalizeMedia({...media,kind:'video',url:'https://example.com/test.mp4?quality=1'}).kind).toBe('video');
 });
 it('keeps media on quiz import, cloud and sharing, but hides it in the room',()=>{
  expect(validateQuiz(q)).toBe(q);expect(publicQuestion(q.questions[0])).not.toHaveProperty('media');expect(publicQuestion(q.questions[0])).not.toHaveProperty('correct');
  expect(sanitizeImportedQuiz(q).questions[0].media).toEqual(media);
  expect(decodeCloud(encodeCloud([q],{},1)).quizzes[0].questions[0].media).toEqual(media);
  const shared=prepareShare(q,'public','',{owner:'owner',slot:'s0',token:'a'.repeat(32)},100);expect(importSharedQuiz(shared.json).questions[0].media).toEqual(media);
 });
 it('validates the JSON template and imports the Excel model with all types and media',async()=>{
  validateQuiz(TEMPLATE_QUIZ);const w=new Workbook(),sheet=w.addWorksheet('Domande');sheet.addRow(TEMPLATE_HEADERS);TEMPLATE_ROWS.forEach(r=>sheet.addRow(r));
  const row=sheet.getRow(2);row.getCell(13).value='audio';row.getCell(14).value=media.url;row.getCell(15).value=2;row.getCell(16).value=15;row.getCell(17).value='after';
  const file=new File([new Uint8Array(await w.xlsx.writeBuffer())],'Modello.xlsx');const imported=await importExcel(file);
  expect(imported.questions).toHaveLength(5);expect(imported.questions[0].media).toEqual(media);expect(imported.questions[1].correct).toEqual([0,2]);expect(imported.questions[2].options).toEqual(['Vero','Falso']);expect(imported.questions[3].accepted).toEqual(['Marte','Mars']);expect(imported.questions[4]).toMatchObject({kind:'number',target:120,tolerance:0,points:2});
 });
});
