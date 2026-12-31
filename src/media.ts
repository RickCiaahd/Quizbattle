import {normalizeMedia} from './questionMedia';
import {IMAGE_LIMIT,isImageData,validateQuiz,type Quiz} from './model';
/** Compress uploaded raster images in the browser; never fetch remote images. */
export async function compressImage(file:File):Promise<string>{
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>10*1024*1024)throw Error('Usa JPG, PNG o WebP fino a 10 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise<void>((ok,fail)=>{img.onload=()=>ok();img.onerror=()=>fail(Error('Immagine non valida.'));img.src=url;});
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Immagini non supportate dal browser.');
  for(const size of [960,720,540,400,300]){
   const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.82,.68,.5,.35]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=IMAGE_LIMIT&&isImageData(data))return data;}
  }
  throw Error('Impossibile comprimere questa immagine.');
 }finally{URL.revokeObjectURL(url);}
}
export function duplicateQuiz(quiz:Quiz,rename=true):Quiz{
 const copy=structuredClone(quiz);copy.id=crypto.randomUUID();copy.questions=copy.questions.map(q=>({...q,id:crypto.randomUUID()}));
 if(rename)copy.title=copy.title.slice(0,92)+' (copia)';
 return copy;
}
export function exportQuiz(quiz:Quiz){
 const text=JSON.stringify({format:'quizbattle',version:1,quiz},null,2);
 const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=(quiz.title.replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,80)||'QuizBattle')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function importQuiz(file:File):Promise<Quiz>{
 if(file.size>2*1024*1024)throw Error('File JSON troppo grande (massimo 2 MB).');
 const data=JSON.parse(await file.text());if(data?.format!=='quizbattle'||data.version!==1)throw Error('Formato QuizBattle JSON non riconosciuto.');
 return sanitizeImportedQuiz(data.quiz as Quiz);
}
export function sanitizeImportedQuiz(raw:Quiz):Quiz{
 const q=validateQuiz(raw);
 // Rebuild only supported fields; imported IDs never overwrite a local quiz.
 return duplicateQuiz({id:'',title:q.title,category:q.category,cover:q.cover,favorite:q.favorite===true,updatedAt:Date.now(),questions:q.questions.map(v=>({
  id:'',text:v.text,kind:v.kind,options:v.options,correct:v.correct,seconds:v.seconds,points:v.points,
  accepted:v.accepted,target:v.target,tolerance:v.tolerance,image:v.image,optionImages:v.optionImages,...(v.media?{media:normalizeMedia(v.media)}:{})
 }))},false);
}

export function exportBackup(quizzes:Quiz[],filename='QuizBattle-backup.json'){
 const data=JSON.stringify({format:'quizbattle-backup',version:1,quizzes});
 if(quizzes.length>500||new Blob([data]).size>8*1024*1024)throw Error('Backup troppo grande (massimo 500 quiz e 8 MB). Seleziona meno quiz.');
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function importBackup(file:File):Promise<Quiz[]>{
 if(file.size>8*1024*1024)throw Error('Backup troppo grande (massimo 8 MB).');
 const data=JSON.parse(await file.text());
 if(data?.format!=='quizbattle-backup'||data.version!==1||!Array.isArray(data.quizzes)||data.quizzes.length>500)throw Error('Backup QuizBattle non riconosciuto.');
 return data.quizzes.map(sanitizeImportedQuiz);
}
