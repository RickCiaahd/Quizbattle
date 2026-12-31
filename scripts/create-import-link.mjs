import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const [file,base='https://rickciaahd.github.io/Quizbattle/']=process.argv.slice(2);
try{
 if(!file)throw Error('Uso: node scripts/create-import-link.mjs quiz.json [URL QuizBattle]');
 const data=readFileSync(file);
 if(data.byteLength>2*1024*1024)throw Error('File JSON troppo grande (massimo 2 MB).');
 const quiz=JSON.parse(data.toString('utf8'));
 if(quiz?.format!=='quizbattle'||quiz.version!==1||typeof quiz.quiz?.title!=='string'||!Array.isArray(quiz.quiz.questions)||!quiz.quiz.questions.length)throw Error('Formato QuizBattle JSON non riconosciuto.');
 const compact=JSON.stringify(quiz);
 const token='v1.'+gzipSync(compact,{level:9}).toString('base64url');
 if(token.length>24_000)throw Error('Link troppo lungo. Usa il file JSON con l’importazione senza spoiler.');
 const url=new URL(base);if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('URL QuizBattle non valido.');
 url.hash='/import/'+token;console.log(url.href);
}catch(e){console.error(e.message);process.exitCode=1;}
