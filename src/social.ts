import {type ShareKey,isShareKey} from './community';
import {isImageData} from './model';
export type PublicProfile={nickname:string;bio:string;avatar:string};
export type Engagement={sum:number;ratings:number;imports:number};
export type Interaction={rating:number;imported:boolean};
export const AVATARS=['⚡','🎯','🦊','🐼','🚀','👑','🎮','🧠','🌟','🐙','🦁','🌈'];
export const EMPTY_STATS:Engagement={sum:0,ratings:0,imports:0};
export const EMPTY_INTERACTION:Interaction={rating:0,imported:false};
export const REPORT_REASONS=['Contenuto inappropriato','Contenuto ingannevole','Violazione dei diritti','Spam','Altro'] as const;
export type ReportReason=typeof REPORT_REASONS[number];
export type AbuseReport=ShareKey&{reporter:string;reason:ReportReason;note:string;createdAt:number};
export type RoomDirectoryEntry={owner:string;createdAt:number;title:string};
export function shareIdentity(k:ShareKey){if(!isShareKey(k))throw Error('Condivisione non valida.');return k.owner+'/'+k.slot+'/'+k.token}
export function normalizeProfile(p:PublicProfile):PublicProfile{
 if(!/^[a-z0-9_]{3,20}$/.test(p.nickname)||typeof p.bio!=='string'||p.bio.length>160||(!AVATARS.includes(p.avatar)&&!isImageData(p.avatar)))throw Error('Profilo non valido.');
 return {nickname:p.nickname,bio:p.bio.trim(),avatar:p.avatar};
}
export function nextEngagement(stats:Engagement,old:Interaction,next:Interaction):Engagement{
 if(!Number.isInteger(next.rating)||next.rating<0||next.rating>5||(next.rating>0&&!next.imported)||old.imported&&!next.imported)throw Error('Valutazione non valida.');
 const result={sum:stats.sum+next.rating-old.rating,ratings:stats.ratings+Number(next.rating>0)-Number(old.rating>0),imports:stats.imports+Number(next.imported)-Number(old.imported)};
 if(Object.values(result).some(n=>!Number.isSafeInteger(n)||n<0)||result.ratings>result.imports||result.sum<result.ratings||result.sum>result.ratings*5)throw Error('Contatori non validi.');
 return result;
}
export function parseFavorites(raw:unknown):ShareKey[]{
 try{const items=typeof raw==='string'?JSON.parse(raw):[];return Array.isArray(items)?items.filter(isShareKey).slice(0,50):[]}catch{return []}
}
export const averageRating=(s:Engagement)=>s.ratings?s.sum/s.ratings:0;
