import {activeElapsed,remainingMs,resumeWindow,resolveFlow,type FlowSettings} from './flow';
import {buildRoundReport,type RoundReport} from './report';
import {mediaBeforeTimer} from './questionMedia';
import {type Account,type CloudData,nicknameOf} from './account';
import {type ShareKey,type ShareInfo,type Visibility,CATALOG_LIMIT,createToken,nextSlot,prepareShare,importSharedQuiz,isShareKey,sortedShares} from './community';
import {type TeamSettings,validateTeams,balancedAssignments,PENDING_TEAM} from './teams';
import {initializeApp,type FirebaseOptions} from 'firebase/app';
import {getAuth,signInAnonymously,browserLocalPersistence,setPersistence,connectAuthEmulator,onIdTokenChanged,linkWithCredential,EmailAuthProvider,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,reload,type Auth,type User} from 'firebase/auth';
import {getDatabase,connectDatabaseEmulator,ref,onValue,get,set,update,runTransaction,serverTimestamp,query,orderByChild,limitToLast,type Database} from 'firebase/database';
import {type Room,type Quiz,type Player,type Submission,type Standing,type ScoringSettings,type AnswerInput,type ShuffleSettings,createShuffleSettings,resolveShuffle,matchQuiz,isWritten,answerText,DEFAULT_SCORING,resolveScoring,gradeAnswer,summarizeRound,publicQuestion} from './model';
let db:Database,auth:Auth,uid='',offset=0;
export const now=()=>Date.now()+offset;
export async function connect(){const r=await fetch(import.meta.env.BASE_URL+'firebase-config.json',{cache:'no-store'});const emulator=import.meta.env.DEV&&import.meta.env.VITE_EMULATOR==='true';const c=emulator?{apiKey:'demo',projectId:'demo-quizbattle',databaseURL:'https://demo-quizbattle-default-rtdb.firebaseio.com',appId:'demo'}:await r.json() as FirebaseOptions;if(!c.apiKey||!c.databaseURL||!c.projectId)throw Error('Firebase non configurato. La modalità allenamento è comunque disponibile.');const app=initializeApp(c);auth=getAuth(app);if(emulator)connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});await setPersistence(auth,browserLocalPersistence);await auth.authStateReady();uid=(auth.currentUser|| (await signInAnonymously(auth)).user).uid;db=getDatabase(app);if(emulator)connectDatabaseEmulator(db,'127.0.0.1',9000);onValue(ref(db,'.info/serverTimeOffset'),s=>offset=Number(s.val())||0);return uid;}
const accountOf=(u:User|null):Account=>({uid:u?.uid??'',anonymous:u?.isAnonymous??true,email:u?.email??'',verified:u?.emailVerified??false});
export function watchAccount(fn:(a:Account)=>void){return onIdTokenChanged(auth,u=>{uid=u?.uid??'';fn(accountOf(u))});}
export async function registerAccount(email:string,password:string){const result=auth.currentUser?.isAnonymous?await linkWithCredential(auth.currentUser,EmailAuthProvider.credential(email,password)):await createUserWithEmailAndPassword(auth,email,password);uid=result.user.uid;await result.user.getIdToken(true);await sendEmailVerification(result.user);}
export async function loginAccount(email:string,password:string){await signInWithEmailAndPassword(auth,email,password);}
export async function logoutAccount(){await signOut(auth);await signInAnonymously(auth);}
export async function refreshAccount(){const u=auth.currentUser;if(!u)throw Error('Accedi prima.');await reload(u);await u.getIdToken(true);return accountOf(u);}
export async function resendVerification(){if(!auth.currentUser)throw Error('Accedi prima.');await sendEmailVerification(auth.currentUser);}
export async function resetPassword(email:string){await sendPasswordResetEmail(auth,email);}
export async function readNickname(id:string):Promise<string>{return (await get(ref(db,'profiles/'+id+'/nickname'))).val()??'';}
export async function claimNickname(value:string){const nickname=nicknameOf(value);await update(ref(db),{['nicknames/'+nickname]:uid,['profiles/'+uid+'/nickname']:nickname});return nickname;}
export async function readCloud(id:string):Promise<CloudData|null>{return (await get(ref(db,'cloudLibraries/'+id))).val();}
export function watchCloud(id:string,fn:(v:CloudData|null)=>void,err:(e:Error)=>void){return onValue(ref(db,'cloudLibraries/'+id),s=>fn(s.val()),err);}
export async function writeCloud(id:string,expected:number,data:CloudData){if(uid!==id)throw Error('Account cambiato.');const path=ref(db,'cloudLibraries/'+id);await get(path);const result=await runTransaction(path,current=>(current?.revision??0)===expected?data:undefined,{applyLocally:false});if(!result.committed)throw Error('La libreria è stata modificata su un altro dispositivo.');}
export const listen=<T>(path:string,fn:(v:T|null)=>void,err:(e:Error)=>void)=>onValue(ref(db,path),s=>fn(s.val()),err);
async function requireRules03(){try{await get(ref(db,'capabilities/typedAnswers'));}catch(e){if(/permission[_ -]denied/i.test(String((e as Error).message)))throw Error('Pubblica le regole Firebase 0.3 per utilizzare questa funzionalità.');throw e;}}
export async function createRoom(quiz:Quiz,mode:Room['mode'],options?:{scoring:ScoringSettings;shuffle:ShuffleSettings;teams?:TeamSettings;flow?:FlowSettings}){if(options?.flow){try{await get(ref(db,'capabilities/flow08'))}catch(e){if(/permission[_ -]denied/i.test(String((e as Error).message)))throw Error('Pubblica le regole Firebase 0.8 per avviare le nuove partite.');throw e;}}if(quiz.questions.some(isWritten))await requireRules03();if(quiz.questions.some(q=>mediaBeforeTimer(q.media))){try{await get(ref(db,'capabilities/media'));}catch(e){if(/permission[_ -]denied/i.test(String((e as Error).message)))throw Error('Pubblica le regole Firebase 0.7 per usare la riproduzione prima del timer.');throw e;}}if(mode==='team'&&options?.teams){try{await get(ref(db,'capabilities/advancedTeams'));}catch(e){if(/permission[_ -]denied/i.test(String((e as Error).message)))throw Error('Per le squadre avanzate pubblica le regole Firebase 0.4.');throw e;}}for(let i=0;i<8;i++){const pin=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);const room:Room={owner:uid,title:quiz.title,mode,phase:'lobby',index:-1,total:quiz.questions.length,createdAt:Math.round(now()),...(options?.flow?{flow:resolveFlow(options.flow)}:{}),scoring:resolveScoring(options?.scoring??DEFAULT_SCORING),shuffle:{...createShuffleSettings(),questions:options?.shuffle.questions??false,answers:options?.shuffle.answers??false},...(mode==='team'&&options?.teams?{teamSettings:validateTeams(options.teams)}:{})};const result=await runTransaction(ref(db,'rooms/'+pin+'/meta'),current=>current?undefined:room,{applyLocally:false});if(result.committed)return pin;}throw Error('Impossibile creare un PIN. Riprova.');}
export async function kickPlayer(pin:string,playerId:string){await requireRules03();await update(ref(db,'rooms/'+pin),{['players/'+playerId]:null,['kicked/'+playerId]:true});}
export async function join(pin:string,player:Player){await set(ref(db,'rooms/'+pin+'/players/'+uid),player);}
export async function submit(pin:string,index:number,answer:AnswerInput){await set(ref(db,'rooms/'+pin+'/submissions/'+index+'/'+uid),{...(typeof answer==='string'?{text:answer}:{choices:answer}),at:serverTimestamp()});}
export async function updateFlow(pin:string,flow:FlowSettings){
 const result=await runTransaction(ref(db,'rooms/'+pin+'/meta'),(current:Room|null)=>current?.flow&&current.phase==='lobby'?{...current,flow:resolveFlow(flow)}:undefined,{applyLocally:false});
 if(!result.committed)throw Error('Modifica il ritmo solo prima di iniziare.');
}
export async function updateScoring(pin:string,settings:ScoringSettings){await update(ref(db,'rooms/'+pin+'/meta'),{scoring:resolveScoring(settings)});}
export async function updateShuffle(pin:string,patch:Partial<Pick<ShuffleSettings,'questions'|'answers'>>){
 const fallback=createShuffleSettings().seed;
 const result=await runTransaction(ref(db,'rooms/'+pin+'/meta'),(current:Room|null)=>{
  if(!current||current.phase!=='lobby')return undefined;
  return {...current,shuffle:{...resolveShuffle(current.shuffle,fallback),...patch}};
 },{applyLocally:false});
 if(!result.committed)throw Error('Il mescolamento si può modificare solo prima di iniziare.');
}
export async function assignTeams(pin:string,assignments:Record<string,string>){
 if(!Object.keys(assignments).length)return;
 await update(ref(db,'rooms/'+pin),Object.fromEntries(Object.entries(assignments).map(([id,team])=>['players/'+id+'/team',team])));
}
export async function startMatch(pin:string,original:Quiz,teamSettings?:TeamSettings){
 if(teamSettings){
  await update(ref(db,'rooms/'+pin+'/meta'),{joinClosed:true});
  try{
   const players=(await get(ref(db,'rooms/'+pin+'/players'))).val() as Record<string,Player>|null;
   if(!players||!Object.keys(players).length)throw Error('Nessun giocatore presente.');
   if(teamSettings.assignment==='random')await assignTeams(pin,balancedAssignments(players,teamSettings));
   else if(Object.values(players).some(p=>!teamSettings.teams[p.team]||p.team===PENDING_TEAM))throw Error('Assegna tutti i giocatori a una squadra prima di iniziare.');
   await startRoundOne(pin,original);
  }catch(e){await update(ref(db,'rooms/'+pin+'/meta'),{joinClosed:false}).catch(()=>{});throw e;}
  return;
 }
 await startRoundOne(pin,original);
}
async function startRoundOne(pin:string,original:Quiz){
 const result=await runTransaction(ref(db,'rooms/'+pin+'/meta'),(current:Room|null)=>{
  if(!current||current.phase!=='lobby')return undefined;
  const shuffle=resolveShuffle(current.shuffle);
  const q=matchQuiz(original,shuffle).questions[0];
  const start=Math.round(now());
  return {...current,shuffle,...roundFields(q,0,current.scoring,start)};
 },{applyLocally:false});
 if(!result.committed)throw Error('La partita è già iniziata o non è più disponibile.');
}
function roundFields(q:Quiz['questions'][number],index:number,settings:ScoringSettings|undefined,start:number){const before=mediaBeforeTimer(q.media);return {phase:before?'media':'question',index,question:publicQuestion(q,settings),startedAt:before?null:start,deadline:before?null:start+q.seconds*1000,correct:null,solution:null,stats:null,pausedAt:null,pauses:null,revealAt:null};}
export async function startQuestion(pin:string,quiz:Quiz,index:number,settings?:ScoringSettings){await update(ref(db,'rooms/'+pin+'/meta'),roundFields(quiz.questions[index],index,settings,Math.round(now())));}
export async function startMediaTimer(pin:string,index:number){const result=await runTransaction(ref(db,'rooms/'+pin+'/meta'),(current:Room|null)=>{if(!current||current.phase!=='media'||current.index!==index||!current.question)return undefined;const start=Math.round(now());return {...current,phase:'question',startedAt:start,deadline:start+current.question.seconds*1000}},{applyLocally:false});if(!result.committed)throw Error('Il timer è già iniziato o la domanda è cambiata.');}
export async function reveal(pin:string,room:Room,quiz:Quiz,players:Record<string,Player>){if(room.phase==='question')await update(ref(db,'rooms/'+pin+'/meta'),{phase:'grading'});const data=(await get(ref(db,'rooms/'+pin+'/submissions/'+room.index))).val() as Record<string,Submission>|null;const board:Record<string,Standing>={};const q=quiz.questions[room.index];for(const [id,p] of Object.entries(players)){const submission=data?.[id];const adjusted=submission?{...submission,at:room.startedAt!+activeElapsed(submission.at,room.startedAt!,room.pauses)}:undefined;const graded=gradeAnswer(q,adjusted,room.startedAt!,room.board?.[id]?.streak??0,room.scoring);board[id]={id,...p,score:(room.board?.[id]?.score||0)+graded.gain,...graded};}const result={phase:'reveal',correct:isWritten(q)?null:q.correct,solution:isWritten(q)?answerText(q):null,board,stats:summarizeRound(q,players,data||{},room.startedAt!)};if(room.flow){const report=JSON.stringify(buildRoundReport(q,room,players,data||{}));await update(ref(db,'rooms/'+pin),{...Object.fromEntries(Object.entries({...result,revealAt:Math.round(now())}).map(([k,v])=>['meta/'+k,v])),['roundReports/'+room.index]:report});}else await update(ref(db,'rooms/'+pin+'/meta'),result);}
export async function setPaused(pin:string,index:number,pause:boolean){
 const result=await runTransaction(ref(db,'rooms/'+pin+'/meta'),(current:Room|null)=>{
  if(!current?.flow||current.index!==index)return undefined;
  const time=Math.round(now());
  if(pause){if(current.phase!=='question'||remainingMs(current,time)<=0||Object.keys(current.pauses||{}).length>=20)return undefined;return {...current,phase:'paused',pausedAt:time};}
  if(current.phase!=='paused')return undefined;
  const {pausedAt,...rest}=current;return {...rest,...resumeWindow(current,time),phase:'question'};
 },{applyLocally:false});
 if(!result.committed)throw Error('Impossibile cambiare la pausa: il turno è già terminato o il limite di pause è raggiunto.');
}
export async function readReports(pin:string):Promise<RoundReport[]>{
 const data=(await get(ref(db,'rooms/'+pin+'/roundReports'))).val() as Record<string,string>|null;
 return Object.values(data||{}).filter(x=>typeof x==='string').map(x=>JSON.parse(x) as RoundReport).sort((a,b)=>a.index-b.index);
}
export async function finish(pin:string){await update(ref(db,'rooms/'+pin+'/meta'),{phase:'finished'});}
export async function readRoom(pin:string):Promise<Room|null>{return (await get(ref(db,'rooms/'+pin+'/meta'))).val() as Room|null;}
export async function deleteRoom(pin:string){await set(ref(db,'rooms/'+pin),null);}

async function requireSharing(){try{await get(ref(db,'capabilities/community'));}catch(e){if(/permission[_ -]denied/i.test(String((e as Error).message)))throw Error('Per la community pubblica le regole Firebase 0.5.');throw e;}}
export async function listShares(){await requireSharing();return sortedShares((await get(ref(db,'shareIndex/'+uid))).val());}
export async function listCommunity(){await requireSharing();return sortedShares((await get(query(ref(db,'quizCatalog'),orderByChild('publishedAt'),limitToLast(CATALOG_LIMIT)))).val()).filter(x=>x.visibility==='public');}
export async function publishShare(quiz:Quiz,visibility:Visibility,description:string){
 await requireSharing();
 const author=await readNickname(uid);if(!auth.currentUser?.emailVerified||!author)throw Error('Per condividere serve un account verificato con nickname.');
 const existing=(await get(ref(db,'shareIndex/'+uid))).val() as Record<string,ShareInfo>|null;
 const key:ShareKey={owner:uid,slot:nextSlot(existing),token:createToken()};
 const {info,json}=prepareShare(quiz,visibility,description,key,now());info.author=author;
 const path=key.owner+'/'+key.slot+'/'+key.token;
 const updates:Record<string,unknown>={['sharedQuizzes/'+path]:{info,quiz:json},['shareIndex/'+uid+'/'+key.slot]:info};
 if(visibility==='public')updates['quizCatalog/'+uid+'_'+key.slot]=info;
 await update(ref(db),updates);
 return info;
}
export async function fetchShare(key:ShareKey){
 if(!isShareKey(key))throw Error('Link non valido.');
 await requireSharing();
 const value=(await get(ref(db,'sharedQuizzes/'+key.owner+'/'+key.slot+'/'+key.token))).val() as {info:ShareInfo;quiz:string}|null;
 if(!value)throw Error('Quiz condiviso non trovato o condivisione revocata.');
 if(!value.info||value.info.owner!==key.owner||value.info.slot!==key.slot||value.info.token!==key.token)throw Error('Scheda condivisa non valida.');
 return {info:value.info,quiz:importSharedQuiz(value.quiz,value.info)};
}
export async function revokeShare(info:ShareInfo){
 if(!isShareKey(info)||info.owner!==uid)throw Error('Non puoi revocare questa condivisione.');
 await requireSharing();
 const existing=(await get(ref(db,'shareIndex/'+uid+'/'+info.slot))).val() as ShareInfo|null;
 if(!existing||existing.token!==info.token)throw Error('La condivisione è già cambiata. Aggiorna la lista.');
 const updates:Record<string,unknown>={['sharedQuizzes/'+uid+'/'+info.slot+'/'+info.token]:null,['shareIndex/'+uid+'/'+info.slot]:null};
 if(info.visibility==='public')updates['quizCatalog/'+uid+'_'+info.slot]=null;
 await update(ref(db),updates);
}
