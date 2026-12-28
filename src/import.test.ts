import {describe,it,expect} from 'vitest';
import {Workbook} from 'exceljs';
import {importExcel} from './import';
describe('Importazione Excel Kahoot',()=>{
 it('trova la riga intestazioni e converte le soluzioni numerate',async()=>{
  const wb=new Workbook();const s=wb.addWorksheet('Quiz');
  s.addRow(['','Kahoot template']);s.addRow(['','Question - max 120 characters','Answer 1','Answer 2','Answer 3','Answer 4','Time limit (sec)','Correct answer(s)']);
  s.addRow([1,'Domanda?','A','B','','D',20,'1,4']);const data=await wb.xlsx.writeBuffer();
  const file=new File([new Uint8Array(data)],'La_sfida.xlsx');const q=await importExcel(file);
  expect(q.title).toBe('La sfida');expect(q.questions[0].options).toEqual(['A','B','D']);expect(q.questions[0].correct).toEqual([0,2]);
 });
});
