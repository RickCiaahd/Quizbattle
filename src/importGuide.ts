import {type Quiz} from './model';
export const TEMPLATE_HEADERS=['Domanda','Risposta 1','Risposta 2','Risposta 3','Risposta 4','Tempo (s)','Risposte corrette','Tipo domanda','Risposte accettate','Numero corretto','Tolleranza','Moltiplicatore','Tipo media','URL media','Inizio media (s)','Fine media (s)','Timer media'];
export const TEMPLATE_ROWS:(string|number)[][]=[
 ['Qual è la capitale d’Italia?','Roma','Milano','Napoli','Torino',20,'1','choice','','','',1],
 ['Quali sono numeri pari?','2','3','4','7',30,'1,3','choice','','','',1],
 ['Il Sole è una stella.','','','','',10,'1','truefalse','','','',1],
 ['Quale pianeta è detto pianeta rosso?','','','','',20,'','text','Marte|Mars','','',1],
 ['Quanti minuti ci sono in due ore?','','','','',20,'','number','',120,0,2]
];
export const TEMPLATE_QUIZ:Quiz={id:'modello',title:'QuizBattle – Esempio',category:'Cultura generale',questions:[
 {id:'q1',text:'Qual è la capitale d’Italia?',options:['Roma','Milano','Napoli','Torino'],correct:[0],seconds:20},
 {id:'q2',text:'Quali sono numeri pari?',options:['2','3','4','7'],correct:[0,2],seconds:30},
 {id:'q3',text:'Il Sole è una stella.',kind:'truefalse',options:['Vero','Falso'],correct:[0],seconds:10},
 {id:'q4',text:'Quale pianeta è detto pianeta rosso?',kind:'text',options:[],correct:[],accepted:['Marte','Mars'],seconds:20},
 {id:'q5',text:'Quanti minuti ci sono in due ore?',kind:'number',options:[],correct:[],target:120,tolerance:0,seconds:20,points:2}
]};
export const TEMPLATE_JSON={format:'quizbattle',version:1,quiz:TEMPLATE_QUIZ};
export const AI_PROMPT=`Crea un quiz originale in italiano su [TEMA], per [PUBBLICO], con [NUMERO] domande (1–100). Restituisci SOLO un file JSON valido, senza commenti o Markdown, nel formato QuizBattle: "format":"quizbattle", "version":1, "quiz":{"id":"quiz-1","title":"Titolo","category":"Categoria","questions":[...]}. Ogni domanda ha id univoco, text (max 200 caratteri), seconds (5,10,20,30,60,90,120,240), points (1 o 2, facoltativo), kind (choice, truefalse, text, number). choice: options da 2 a 4 stringhe distinte max 120 caratteri; correct array di indici da ZERO, uno o più. truefalse: options ["Vero","Falso"], correct [0] o [1]. text: options [], correct [], accepted da 1 a 8 varianti max 120 caratteri. number: options [], correct [], target numero, tolerance numero >= 0. Titolo max 100, categoria max 40. Non inventare collegamenti audio/video; solo se ti fornisco un URL autorizzato aggiungi "media":{"kind":"audio|video|youtube","url":"URL HTTPS","start":0,"end":15,"timing":"after|during"} scegliendo un solo valore per kind e timing, secondi interi (fine > inizio, durata max 240). Controlla accuratezza, univocità e struttura prima di restituire il file.`;
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
export function downloadJsonTemplate(){download(new Blob([JSON.stringify(TEMPLATE_JSON,null,2)],{type:'application/json'}),'QuizBattle_modello.json');}
/** Generates the user-downloadable workbook in the app using its existing Excel engine. */
export async function downloadExcelTemplate(){
 const excel=await import('exceljs');const w=new excel.Workbook();const sheet=w.addWorksheet('Domande',{views:[{state:'frozen',ySplit:1}]});
 sheet.addRow(TEMPLATE_HEADERS);TEMPLATE_ROWS.forEach(row=>sheet.addRow(row));
 const widths=[46,23,23,23,23,13,20,17,28,18,14,17,17,45,19,19,17];
 widths.forEach((v,i)=>sheet.getColumn(i+1).width=v);
 sheet.getRow(1).height=34;sheet.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF244D5A'}};c.alignment={vertical:'middle',wrapText:true};});
 for(let r=2;r<=6;r++){sheet.getRow(r).height=34;sheet.getRow(r).eachCell({includeEmpty:true},c=>{c.alignment={vertical:'middle',wrapText:true};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:r%2?'FFE9F2F4':'FFF7FAFB'}};});}
 sheet.getColumn(7).numFmt='@';sheet.getColumn(8).numFmt='@';
 const guide=w.addWorksheet('Istruzioni');guide.columns=[{width:24},{width:105}];guide.addRows([['Campo','Istruzioni'],['Domanda','Una riga per domanda, massimo 100 domande. Non cambiare le intestazioni del primo foglio.'],['Tipo domanda','choice, truefalse, text, number. Se vuoto: choice.'],['Risposte corrette','Numeri da 1 a 4, separati da virgola; per vero/falso 1 = Vero, 2 = Falso.'],['Risposte accettate','Per text: separa varianti con |.'],['Numero e tolleranza','Per number: target numerico e tolleranza (0 per risposta esatta).'],['Tempo','5, 10, 20, 30, 60, 90, 120, 240 secondi.'],['Moltiplicatore','1 normale, 2 doppio.'],['Media facoltativo','Tipo audio, video o youtube; URL HTTPS autorizzato e diretto per audio/video; inizio (default 0), fine obbligatoria. Max 240 secondi di clip. Timer after (consigliato) o during.'],['Importazione','Completa o sostituisci gli esempi, salva come XLSX e importa in QuizBattle. Il nome file diventa il titolo del quiz.']]);
 guide.getRow(1).font={bold:true};guide.eachRow(row=>{row.height=32;row.alignment={wrapText:true,vertical:'middle'};});const data=await w.xlsx.writeBuffer();download(new Blob([new Uint8Array(data)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'QuizBattle_modello.xlsx');
}
