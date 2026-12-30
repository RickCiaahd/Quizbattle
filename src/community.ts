import {type Quiz,validateQuiz} from './model';
import {sanitizeImportedQuiz} from './media';

export type Visibility='link'|'public';
export type ShareKey={owner:string;slot:string;token:string};
export type ShareInfo=ShareKey&{title:string;category:string;description:string;count:number;publishedAt:number;visibility:Visibility;author?:string};
export const SHARE_LIMIT=10;
export const CATALOG_LIMIT=50;
export const SHARE_JSON_LIMIT=1_000_000;
export const SLOT_IDS=Array.from({length:SHARE_LIMIT},(_,i)=>'s'+i);
const safeOwner=/^[A-Za-z0-9_-]{1,128}$/;
const safeSlot=/^s[0-9]$/;
const safeToken=/^[0-9a-f]{32}$/;
export function isShareKey(key:ShareKey):boolean{return typeof key.owner==='string'&&typeof key.slot==='string'&&typeof key.token==='string'&&safeOwner.test(key.owner)&&safeSlot.test(key.slot)&&safeToken.test(key.token);}
export function createToken():string{return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');}
export function shareRoute(key:ShareKey){if(!isShareKey(key))throw Error('Link non valido.');return 'shared/'+key.owner+'/'+key.slot+'/'+key.token;}
export function shareUrl(key:ShareKey,base=location.href.split('#')[0]){return base+'#/'+shareRoute(key);}
export function parseShareLink(input:string):ShareKey{
 try{const hash=new URL(input.trim()).hash;const [kind,owner,slot,token,...extra]=(hash.startsWith('#/')?hash.slice(2):hash.slice(1)).split('/');const key={owner,slot,token};if(!extra.length&&kind==='shared'&&isShareKey(key))return key;}catch{}
 throw Error('Incolla un link di condivisione QuizBattle valido.');
}
export function nextSlot(existing:Record<string,ShareInfo>|null|undefined){const slot=SLOT_IDS.find(id=>!existing?.[id]);if(!slot)throw Error('Limite di 10 condivisioni attive raggiunto. Revoca un link prima di crearne un altro.');return slot;}
export function prepareShare(quiz:Quiz,visibility:Visibility,description:string,key:ShareKey,now:number){
 if(!isShareKey(key)||!['link','public'].includes(visibility)||description.trim().length>200)throw Error('Controlla i dati di condivisione.');
 const q=sanitizeImportedQuiz(validateQuiz(quiz));
 delete q.favorite;delete q.updatedAt;
 const json=JSON.stringify({format:'quizbattle',version:1,quiz:q});
 if(json.length>SHARE_JSON_LIMIT)throw Error('Quiz troppo grande per la condivisione (massimo 1 MB di testo JSON).');
 const info:ShareInfo={...key,title:q.title.trim(),category:q.category?.trim()??'',description:description.trim(),count:q.questions.length,publishedAt:Math.round(now),visibility};
 return {info,json};
}
export function importSharedQuiz(json:string,info?:ShareInfo):Quiz{
 if(typeof json!=='string'||json.length>SHARE_JSON_LIMIT)throw Error('Quiz condiviso non valido o troppo grande.');
 const data=JSON.parse(json);if(data?.format!=='quizbattle'||data.version!==1)throw Error('Formato quiz non riconosciuto.');
 const q=sanitizeImportedQuiz(data.quiz as Quiz);
 if(info&&(q.questions.length!==info.count||q.title.trim()!==info.title))throw Error('Il contenuto del quiz non corrisponde alla scheda.');
 return q;
}
export function sortedShares(data:Record<string,ShareInfo>|null|undefined):ShareInfo[]{
 return Object.values(data??{}).filter(x=>x&&isShareKey(x)&&typeof x.title==='string'&&typeof x.category==='string'&&typeof x.description==='string'&&Number.isFinite(x.publishedAt)&&Number.isInteger(x.count)&&x.count>=1&&x.count<=100&&(x.visibility==='link'||x.visibility==='public')).sort((a,b)=>b.publishedAt-a.publishedAt||a.title.localeCompare(b.title,'it'));
}
