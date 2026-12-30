import {isCorrect,type Question,type Player,type Submission,type Room} from './model';
import {activeElapsed} from './flow';
export type RoundReport={index:number;text:string;players:Record<string,{correct:boolean;ms:number|null}>};
export function buildRoundReport(q:Question,room:Room,players:Record<string,Player>,submissions:Record<string,Submission>):RoundReport{
 return {index:room.index,text:q.text,players:Object.fromEntries(Object.keys(players).map(id=>{
  const s=submissions[id];return [id,{correct:isCorrect(q,s),ms:s?Math.min(q.seconds*1000,activeElapsed(s.at,room.startedAt!,room.pauses)):null}]
 }))}
}
export function summarizeReport(room:Room,rounds:RoundReport[]){
 const ordered=[...rounds].sort((a,b)=>a.index-b.index);
 const rows=Object.values(room.board||{}).map(p=>{
  const answers=ordered.map(r=>r.players[p.id]).filter(Boolean);
  const given=answers.filter(a=>a.ms!==null);
  const correct=answers.filter(a=>a.correct).length;
  return {id:p.id,name:p.name,team:p.team,score:p.score,correct,answered:given.length,rounds:answers.length,accuracy:answers.length?correct/answers.length:0,averageMs:given.length?given.reduce((sum,a)=>sum+a.ms!,0)/given.length:null};
 }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
 const questions=ordered.map(r=>{const values=Object.values(r.players),given=values.filter(a=>a.ms!==null),correct=values.filter(a=>a.correct).length;return {index:r.index,text:r.text,total:values.length,answered:given.length,correct,accuracy:values.length?correct/values.length:0,averageMs:given.length?given.reduce((sum,a)=>sum+a.ms!,0)/given.length:null}});
 return {rows,questions,hardest:[...questions].sort((a,b)=>a.accuracy-b.accuracy||a.index-b.index).slice(0,3)};
}
export async function makeReportWorkbook(room:Room,rounds:RoundReport[]){
 const {Workbook}=await import('exceljs');const wb=new Workbook();const {rows,questions}=summarizeReport(room,rounds);
 const p=wb.addWorksheet('Giocatori');p.addRow(['Giocatore','Squadra','Punti','Corrette','Risposte date','Domande','% corrette','Tempo medio (s)']);
 for(const r of rows)p.addRow([r.name,room.teamSettings?.teams[r.team]?.name??r.team,r.score,r.correct,r.answered,r.rounds,r.accuracy,r.averageMs===null?null:r.averageMs/1000]);
 p.getColumn(7).numFmt='0.0%';p.getColumn(8).numFmt='0.00';p.getColumn(1).width=30;p.getColumn(2).width=24;
 const q=wb.addWorksheet('Domande');q.addRow(['N.','Domanda','Giocatori','Risposte date','Corrette','% corrette','Tempo medio (s)']);
 for(const r of questions)q.addRow([r.index+1,r.text,r.total,r.answered,r.correct,r.accuracy,r.averageMs===null?null:r.averageMs/1000]);
 q.getColumn(2).width=65;q.getColumn(6).numFmt='0.0%';q.getColumn(7).numFmt='0.00';
 for(const sheet of [p,q]){sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF24465B'}};sheet.views=[{state:'frozen',ySplit:1}];for(const col of sheet.columns)if(!col.width||col.width<14)col.width=16;}
 return wb;
}
export async function exportReport(room:Room,rounds:RoundReport[]){
 const wb=await makeReportWorkbook(room,rounds);const buffer=await wb.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='QuizBattle-risultati.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
