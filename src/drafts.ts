import type {Quiz} from './model';
export type Draft={quiz:Quiz;baseVersion:string|null;savedAt:number};
const prefix='qb-draft-';
export function draftStorage(scope:string){return scope?localStorage:sessionStorage;}
const key=(scope:string,id:string)=>prefix+(scope||'guest')+':'+id;
// Non-cryptographic fingerprint, used only to detect edits to the source quiz.
export function quizVersion(q:Quiz|undefined):string|null{
 if(!q)return null;const json=JSON.stringify(q);let h=2166136261;
 for(let i=0;i<json.length;i++)h=Math.imul(h^json.charCodeAt(i),16777619);
 return json.length+':'+(h>>>0)+':'+(q.updatedAt??0);
}
export function readDraft(storage:Storage,scope:string,id:string):Draft|null{
 try{const d=JSON.parse(storage.getItem(key(scope,id))||'null');return d?.quiz?.id===id&&Array.isArray(d.quiz.questions)&&d.quiz.questions.length&&typeof d.savedAt==='number'?d:null}catch{return null}
}
export function writeDraft(storage:Storage,scope:string,draft:Draft){storage.setItem(key(scope,draft.quiz.id),JSON.stringify(draft));}
export function removeDraft(storage:Storage,scope:string,id:string){storage.removeItem(key(scope,id))}
export function listDrafts(storage:Storage,scope:string):Draft[]{
 const start=prefix+(scope||'guest')+':',drafts:Draft[]=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(start)){const d=readDraft(storage,scope,k.slice(start.length));if(d)drafts.push(d)}}
 return drafts.sort((a,b)=>b.savedAt-a.savedAt)
}
export function moveQuestion<T>(items:T[],from:number,to:number){
 if(from<0||to<0||from>=items.length||to>=items.length||from===to||!Number.isInteger(from)||!Number.isInteger(to))return items;
 const result=[...items];result.splice(to,0,result.splice(from,1)[0]);return result
}
