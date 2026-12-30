import {type Quiz,kindOf,validateQuiz} from './model';
import {TEMPLATE_HEADERS} from './importGuide';
export async function makeQuizWorkbook(quiz:Quiz){
 validateQuiz(quiz);const {Workbook}=await import('exceljs');const wb=new Workbook();const sheet=wb.addWorksheet('Domande',{views:[{state:'frozen',ySplit:1}]});sheet.addRow([...TEMPLATE_HEADERS,'Titolo quiz','Categoria quiz','Varianti JSON']);
 for(const q of quiz.questions){const opts=q.options;sheet.addRow([q.text,opts[0]??'',opts[1]??'',opts[2]??'',opts[3]??'',q.seconds,q.correct.map(i=>i+1).join(','),kindOf(q),q.accepted?.join('|')??'',q.target??'',q.tolerance??'',q.points??1,q.media?.kind??'',q.media?.url??'',q.media?.start??'',q.media?.end??'',q.media?.timing??'',quiz.title,quiz.category??'',q.accepted?JSON.stringify(q.accepted):''])}
 const widths=[45,23,23,23,23,13,20,17,28,18,14,17,17,45,19,19,17];widths.forEach((v,i)=>sheet.getColumn(i+1).width=v);
 sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF244D5A'}};sheet.getRow(1).height=30;sheet.getRow(1).alignment={wrapText:true,vertical:'middle'};
 return wb;
}
export async function exportQuizExcel(quiz:Quiz){
 if(quiz.cover||quiz.questions.some(q=>q.image||Object.keys(q.optionImages||{}).length))if(!confirm('Excel non conserva le immagini. Per un backup completo usa JSON. Continuare?'))return;
 const wb=await makeQuizWorkbook(quiz);const data=await wb.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download=(quiz.title.replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,80)||'QuizBattle')+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
