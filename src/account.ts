import {type Quiz,validateQuiz} from './model';
export type Account={uid:string;anonymous:boolean;email:string;verified:boolean};
export const guestAccount:Account={uid:'',anonymous:true,email:'',verified:false};
export const CLOUD_LIMIT=2_000_000;
export type CloudData={revision:number;quizzes:string;prefs:string};
export function nicknameOf(v:string){const n=v.trim().toLowerCase();if(!/^[a-z0-9_]{3,20}$/.test(n))throw Error('Nickname: da 3 a 20 lettere, numeri o underscore.');return n;}
export function readStored<T>(storage:Storage,key:string,fallback:T):T{try{return JSON.parse(storage.getItem(key)||'null')??fallback}catch{return fallback}}
export function writeStored(storage:Storage,key:string,value:unknown){storage.setItem(key,JSON.stringify(value))}
export function encodeCloud(quizzes:Quiz[],prefs:unknown,revision:number):CloudData{
 if(quizzes.length>100)throw Error('La libreria cloud può contenere al massimo 100 quiz.');
 quizzes.forEach(validateQuiz);
 const data={revision,quizzes:JSON.stringify(quizzes),prefs:JSON.stringify(prefs)};
 if(data.quizzes.length>CLOUD_LIMIT||data.prefs.length>4000)throw Error('Spazio cloud per account esaurito (2 milioni di caratteri JSON). Esporta o riduci i quiz con immagini.');
 return data;
}
export function decodeCloud(data:CloudData){const quizzes=JSON.parse(data.quizzes) as Quiz[];if(!Array.isArray(quizzes)||quizzes.length>100)throw Error('Libreria cloud non valida.');quizzes.forEach(validateQuiz);return {quizzes,prefs:JSON.parse(data.prefs),revision:data.revision};}
export function mergeQuizzes(existing:Quiz[],incoming:Quiz[]){const result=[...existing];for(const q of incoming){const old=result.find(x=>x.id===q.id);if(!old)result.push(q);else if(JSON.stringify(old)!==JSON.stringify(q))result.push({...q,id:crypto.randomUUID(),title:(q.title.slice(0,83)+' (copia locale)')});}return result;}
