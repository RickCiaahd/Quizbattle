import {importQuiz} from './media';
import type {Quiz} from './model';

export const MAX_IMPORT_TOKEN_CHARS=24_000;
export const MAX_IMPORT_JSON_BYTES=2*1024*1024;
const prefix='v1.';
const invalid=()=>new Error('Link di importazione non valido o incompleto.');

/** An import link carries the quiz in its URL fragment. It never fetches a remote file. */
export function importTokenFromLink(input:string):string{
 const value=input.trim();
 let hash:string;
 if(value.startsWith('#'))hash=value;
 else{
  try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol))throw invalid();hash=u.hash;}
  catch{throw invalid();}
 }
 const match=/^#\/import\/(v1\.[A-Za-z0-9_-]+)$/.exec(hash);
 if(!match)throw invalid();
 if(match[1].length>MAX_IMPORT_TOKEN_CHARS)throw Error('Link troppo lungo. Importa il file JSON.');
 return match[1];
}

export async function decodeImportToken(token:string):Promise<Quiz>{
 if(token.length>MAX_IMPORT_TOKEN_CHARS)throw Error('Link troppo lungo. Importa il file JSON.');
 if(!token.startsWith(prefix)||!/^v1\.[A-Za-z0-9_-]+$/.test(token))throw invalid();
 if(typeof DecompressionStream==='undefined')throw Error('Il browser non supporta i link compressi. Importa il file JSON.');
 const payload=token.slice(prefix.length);
 if(payload.length%4===1)throw invalid();
 let bytes:Uint8Array<ArrayBuffer>;
 try{
  const binary=atob(payload.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(payload.length/4)*4,'='));
  bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 }catch{throw invalid();}
 // Limit the decompressed bytes while streaming, not after allocating the whole JSON.
 const chunks:Uint8Array[]=[];let total=0;
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   total+=value.byteLength;
   if(total>MAX_IMPORT_JSON_BYTES){await reader.cancel();throw Error('Quiz troppo grande (massimo 2 MB). Importa un file più piccolo.');}
   chunks.push(value);
  }
 }catch(e){if(total>MAX_IMPORT_JSON_BYTES)throw e;throw invalid();}
 finally{reader.releaseLock();}
 if(!total)throw invalid();
 const data=new Uint8Array(total);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}
 try{return await importQuiz(new File([data],'quiz.json',{type:'application/json'}));}
 catch(e){if(e instanceof SyntaxError)throw invalid();throw e;}
}
