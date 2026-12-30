import {normalizeMedia} from './questionMedia';
import {validateQuiz,parseNumber,type Quiz,type Question,type QuestionKind} from './model';
type Rows=Map<number,Map<number,string>>;
async function xmlRows(buffer:ArrayBuffer):Promise<Rows>{
 // Support OOXML files that use explicit namespace prefixes instead of default
 // namespaces (some XLSX exporters produce these).
 const {default:JSZip}=await import('jszip');const zip=await JSZip.loadAsync(buffer);
 const doc=async(path:string)=>{const entry=zip.file(path);if(!entry)throw Error('Parte Excel mancante: '+path);const txt=await entry.async('string');if(txt.length>20_000_000)throw Error('File Excel troppo grande.');const result=new DOMParser().parseFromString(txt,'application/xml');if(result.getElementsByTagName('parsererror').length)throw Error('XML Excel non valido.');return result;};
 const elems=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS('*',name));
 const wb=await doc('xl/workbook.xml');const sheet=elems(wb,'sheet')[0];if(!sheet)throw Error('Foglio vuoto.');
 const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
 const rels=await doc('xl/_rels/workbook.xml.rels');const target=elems(rels,'Relationship').find(e=>e.getAttribute('Id')===id)?.getAttribute('Target');
 if(!target)throw Error('Foglio Excel non trovato.');
 const parts=(target.startsWith('/')?target.slice(1):'xl/'+target).split('/');const normalized:string[]=[];for(const part of parts){if(part==='..')normalized.pop();else if(part!=='.')normalized.push(part);}
 const shared=zip.file('xl/sharedStrings.xml')?elems(await doc('xl/sharedStrings.xml'),'si').map(si=>elems(si,'t').map(t=>t.textContent||'').join('')):[];
 const rows:Rows=new Map();const data=await doc(normalized.join('/'));for(const row of elems(data,'row')){const n=Number(row.getAttribute('r'));if(!n||n>25000)continue;const cells=new Map<number,string>();for(const cell of elems(row,'c')){const ref=cell.getAttribute('r')||'';const chars=ref.match(/^[A-Z]+/)?.[0];if(!chars)continue;const col=[...chars].reduce((v,x)=>v*26+x.charCodeAt(0)-64,0);const v=elems(cell,'v')[0]?.textContent||'';const type=cell.getAttribute('t');cells.set(col,type==='s'?shared[Number(v)]||'':type==='inlineStr'?elems(cell,'t').map(t=>t.textContent||'').join(''):v);}
 rows.set(n,cells);}
 return rows;
}
export async function importExcel(file:File):Promise<Quiz>{
 if(!file.name.toLowerCase().endsWith('.xlsx'))throw Error('Seleziona un file .xlsx.');
 if(file.size>5*1024*1024)throw Error('File troppo grande (massimo 5 MB).');
 const buffer=await file.arrayBuffer();let rows:Rows=new Map();
 try{const excel=await import('exceljs');const w=new excel.Workbook();await w.xlsx.load(buffer);const sheet=w.worksheets[0];if(!sheet)throw Error('Foglio vuoto.');sheet.eachRow((row,n)=>{const cells=new Map<number,string>();row.eachCell((cell,c)=>cells.set(c,cell.text));rows.set(n,cells);});}
 catch(e){if(typeof DOMParser==='undefined')throw e;rows=await xmlRows(buffer);}
 let header=0,col=0;for(const [n,row] of rows){if(header)break;for(const [c,cell] of row){if(/^(question|domanda)(\s|$|[-(])/i.test(cell.trim())&&/answer|risposta/i.test(row.get(c+1)||'')){header=n;col=c;break;}}}
 if(!header)throw Error('Intestazione Excel non riconosciuta. Usa il modello QuizBattle o Kahoot.');
 const fields=new Map<string,number>();for(const [c,v] of rows.get(header)??[])fields.set(v.trim().toLowerCase(),c);
 let quizTitle='',quizCategory='';const questions:Question[]=[];for(const [n,row] of rows){if(n<=header)continue;const value=(c:number)=>(row.get(c)||'').trim();const cell=(name:string)=>value(fields.get(name)??-1);const text=value(col);if(!text)continue;if(!quizTitle)quizTitle=cell('titolo quiz');if(!quizCategory)quizCategory=cell('categoria quiz');
  try{
   const kind=(cell('tipo domanda').toLowerCase()||'choice') as QuestionKind;
   if(!['choice','truefalse','text','number'].includes(kind))throw Error('Tipo domanda non valido');
   const original=Array.from({length:4},(_,i)=>value(col+i+1));
   const options=kind==='truefalse'?['Vero','Falso']:kind==='choice'?original.filter(Boolean):[];
   const tokens=value(col+6).split(/[,;\s]+/).filter(Boolean);
   const correct=kind==='text'||kind==='number'?[]:tokens.map(t=>{const idx=Number(t)-1;if(!Number.isInteger(idx)||idx<0||idx>3||(kind==='truefalse'?idx>1:!original[idx]))throw Error('Risposta corretta non valida');return kind==='truefalse'?idx:original.slice(0,idx).filter(Boolean).length;});
   const seconds=Number(value(col+5)),points=cell('moltiplicatore')?Number(cell('moltiplicatore')) as 1|2:undefined;
   const q:Question={id:crypto.randomUUID(),text,options,correct,seconds,...(kind==='choice'?{}:{kind}),...(points===undefined?{}:{points})};
   if(kind==='text'){const json=cell('varianti json');q.accepted=json?JSON.parse(json):cell('risposte accettate').split('|').map(x=>x.trim()).filter(Boolean);}
   if(kind==='number'){q.target=parseNumber(cell('numero corretto'));q.tolerance=cell('tolleranza')?parseNumber(cell('tolleranza')):0;if(q.tolerance===undefined)throw Error('Tolleranza non valida');}
   const url=cell('url media'),mediaKind=cell('tipo media'),start=cell('inizio media (s)'),end=cell('fine media (s)'),timing=cell('timer media');
   if(url||mediaKind||start||end||timing){if(!url||!mediaKind||!end)throw Error('Media: tipo, URL e fine obbligatori');q.media=normalizeMedia({kind:mediaKind.toLowerCase(),url,start:start?Number(start):0,end:Number(end),timing:(timing||'after').toLowerCase()});}
   questions.push(q);
  }catch(e){throw Error('Riga '+n+': '+(e as Error).message);}
 }
 return validateQuiz({id:crypto.randomUUID(),title:quizTitle||file.name.replace(/\.xlsx$/i,'').replaceAll('_',' ').slice(0,100),...(quizCategory?{category:quizCategory}:{}),questions});
}
