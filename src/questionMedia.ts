export type MediaKind='audio'|'video'|'youtube';
export type MediaTiming='after'|'during';
export type QuestionMedia={kind:MediaKind;url:string;start:number;end:number;timing:MediaTiming};
export const MEDIA_MAX_CLIP=240;
export const MEDIA_MAX_POSITION=86400;
export const MEDIA_LABELS:Record<MediaKind,string>={audio:'Audio (MP3, WAV, OGG)',video:'Video (MP4, WebM)',youtube:'YouTube'};
export function youtubeId(input:string):string|undefined{
 try{const u=new URL(input);if(u.protocol!=='https:'||u.username||u.password||u.port)return;
 const host=u.hostname.toLowerCase();let id:string|null=null;
 if(host==='youtu.be')id=u.pathname.split('/')[1]||null;
 else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(host)){
  if(u.pathname==='/watch')id=u.searchParams.get('v');
  else if(/^\/(embed|shorts|live)\/[^/]+\/?$/.test(u.pathname))id=u.pathname.split('/')[2];
 }
 return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:undefined;
 }catch{return undefined}
}
export function normalizeMedia(value:unknown):QuestionMedia{
 const v=value as Partial<QuestionMedia>|null;
 if(!v||!['audio','video','youtube'].includes(v.kind??'')||!['after','during'].includes(v.timing??'')||typeof v.url!=='string'||v.url.length>2048)throw Error('Controlla tipo, URL e modalità timer del contenuto multimediale.');
 const raw=v.url.trim();let url:URL;
 try{url=new URL(raw)}catch{throw Error('Inserisci un URL HTTPS valido.')}
 if(url.protocol!=='https:'||url.username||url.password||url.port||!url.hostname.includes('.')||url.hostname==='localhost'||/^(\d+\.){3}\d+$/.test(url.hostname)||url.hostname.endsWith('.local'))throw Error('Usa un collegamento HTTPS pubblico, senza credenziali.');
 if(v.kind==='youtube'){const id=youtubeId(raw);if(!id)throw Error('Inserisci un link YouTube valido.');url=new URL('https://www.youtube.com/watch?v='+id);}
 else if(v.kind==='audio'?!/\.(mp3|wav|ogg|oga|m4a|aac)$/i.test(url.pathname):!/\.(mp4|webm|ogv|mov)$/i.test(url.pathname))throw Error('Usa un link diretto a un file '+(v.kind==='audio'?'audio (MP3, WAV, OGG, M4A, AAC)':'video (MP4, WebM, OGV, MOV)')+'.');
 const start=v.start,end=v.end;
 if(!Number.isInteger(start)||!Number.isInteger(end)||start!<0||end!<=start!||end!>MEDIA_MAX_POSITION||end!-start!>MEDIA_MAX_CLIP)throw Error('Intervallo media non valido: secondi interi, fine maggiore dell’inizio, durata massima 240 secondi.');
 url.hash='';
 if(url.href.length>2048)throw Error('URL media troppo lungo.');
 return {kind:v.kind!,url:url.href,start:start!,end:end!,timing:v.timing!};
}
export function mediaBeforeTimer(media?:QuestionMedia){return media?.timing==='after';}
