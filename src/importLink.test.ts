import {describe,it,expect} from 'vitest';
import {gzipSync} from 'node:zlib';
import {decodeImportToken,importTokenFromLink,MAX_IMPORT_TOKEN_CHARS,MAX_IMPORT_JSON_BYTES} from './importLink';
import type {Quiz} from './model';
const quiz:Quiz={id:'old',title:'Quiz di prova',category:'Cultura',questions:[{id:'one',text:'Domanda?',options:['A','B'],correct:[1],seconds:10,media:{kind:'audio',url:'https://example.com/clip.wav',start:0,end:2,timing:'after'}}]};
const envelope={format:'quizbattle',version:1,quiz};
const encode=(value:unknown)=>'v1.'+gzipSync(JSON.stringify(value)).toString('base64url');
describe('Importazione senza spoiler tramite link',()=>{
 it('decodifica un link nativo e rigenera gli ID senza perdere le soluzioni o i media',async()=>{
  const token=encode(envelope);
  expect(importTokenFromLink('https://rickciaahd.github.io/Quizbattle/#/import/'+token)).toBe(token);
  const a=await decodeImportToken(token),b=await decodeImportToken(token);
  expect(a.title).toBe(quiz.title);expect(a.id).not.toBe(quiz.id);expect(a.id).not.toBe(b.id);
  expect(a.questions[0].id).not.toBe(quiz.questions[0].id);
  expect(a.questions[0]).toMatchObject({text:'Domanda?',correct:[1],media:quiz.questions[0].media});
 });
 it('rifiuta URL non conformi, versioni sconosciute e payload non base64url',async()=>{
  for(const s of ['https://example.com/quiz.json','https://rickciaahd.github.io/Quizbattle/#/import/v2.ABC','https://rickciaahd.github.io/Quizbattle/#/shared/a/b/c','https://rickciaahd.github.io/Quizbattle/#/import/v1.a/b'])expect(()=>importTokenFromLink(s)).toThrow('Link di importazione');
  for(const s of ['v2.ABC','v1.','v1.A','v1.a/b','v1.AAAA'])await expect(decodeImportToken(s)).rejects.toThrow('Link di importazione');
 });
 it('rifiuta quiz e formati non validi con la validazione già usata per i file',async()=>{
  await expect(decodeImportToken(encode({...envelope,version:2}))).rejects.toThrow('Formato QuizBattle');
  await expect(decodeImportToken(encode({...envelope,quiz:{...quiz,questions:[]}}))).rejects.toThrow('Inserisci da 1 a 100 domande');
 });
 it('limita la lunghezza del token prima della decompressione',async()=>{
  const large='v1.'+'a'.repeat(MAX_IMPORT_TOKEN_CHARS);
  expect(()=>importTokenFromLink('#/import/'+large)).toThrow('Link troppo lungo');
  await expect(decodeImportToken(large)).rejects.toThrow('Link troppo lungo');
 });
 it('interrompe la decompressione oltre il limite dei file JSON',async()=>{
  const token=encode({oversize:' '.repeat(MAX_IMPORT_JSON_BYTES)});
  expect(token.length).toBeLessThan(MAX_IMPORT_TOKEN_CHARS);
  await expect(decodeImportToken(token)).rejects.toThrow('Quiz troppo grande');
 });
});
