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
/** Direct hosting route: references the existing share, never an imported library ID. */
export function sharedHostRoute(key:ShareKey){return 'setup-'+shareRoute(key);}
export function parseSharedHostRoute(parts:readonly string[]):ShareKey{
 const [kind,owner,slot,token]=parts;
 const key={owner,slot,token};
 if(parts.length!==4||kind!=='setup-shared'||!isShareKey(key))throw Error('Link per ospitare non valido.');
 return key;
}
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

/** A pack references individually revocable shares, whether link-only or public. */
export function sharePackRoute(keys:readonly ShareKey[]){
 if(keys.length<2||keys.length>SHARE_LIMIT||keys.some(k=>!isShareKey(k)||k.owner!==keys[0].owner)||new Set(keys.map(k=>k.slot)).size!==keys.length)throw Error('Pacchetto di quiz non valido.');
 return ['shared-pack',keys[0].owner,...keys.flatMap(k=>[k.slot,k.token])].join('/');
}
export function sharePackUrl(keys:readonly ShareKey[],base=location.href.split('#')[0]){return base+'#/'+sharePackRoute(keys);}
export function parseSharePackRoute(parts:readonly string[]):ShareKey[]{
 if(parts[0]!=='shared-pack'||parts.length<6||parts.length>2+SHARE_LIMIT*2||parts.length%2!==0)throw Error('Link di gruppo non valido.');
 const keys:ShareKey[]=[];
 for(let i=2;i<parts.length;i+=2)keys.push({owner:parts[1],slot:parts[i],token:parts[i+1]});
 sharePackRoute(keys);
 return keys;
}
export function parseSharedLinkRoute(input:string):string{
 try{return shareRoute(parseShareLink(input));}catch{}
 try{
  const url=new URL(input.trim());
  if(!['http:','https:'].includes(url.protocol)||!url.hash.startsWith('#/'))throw Error();
  return sharePackRoute(parseSharePackRoute(url.hash.slice(2).split('/')));
 }catch{throw Error('Incolla un link di condivisione QuizBattle valido.');}
}
/** Preflight every quiz and reserve distinct free slots before any network write. */
export function prepareSharePack(quizzes:readonly Quiz[],existing:Record<string,ShareInfo>|null|undefined,owner:string,author:string,now:number,visibility:Visibility='link'){
 if(quizzes.length<2||quizzes.length>SHARE_LIMIT||new Set(quizzes.map(q=>q.id)).size!==quizzes.length)throw Error('Seleziona da 2 a 10 quiz distinti.');
 const free=SLOT_IDS.filter(slot=>!existing?.[slot]);
 if(quizzes.length>free.length)throw Error('Slot disponibili: '+free.length+'. Revoca una condivisione o esporta un backup.');
 const infos:ShareInfo[]=[],updates:Record<string,unknown>={};
 quizzes.forEach((quiz,i)=>{
  const key:ShareKey={owner,slot:free[i],token:createToken()};
  const {info,json}=prepareShare(quiz,visibility,'',key,now);
  info.author=author;infos.push(info);
  updates['sharedQuizzes/'+owner+'/'+key.slot+'/'+key.token]={info,quiz:json};
  updates['shareIndex/'+owner+'/'+key.slot]=info;
  if(visibility==='public')updates['quizCatalog/'+owner+'_'+key.slot]=info;
 });
 return {infos,updates};
}
