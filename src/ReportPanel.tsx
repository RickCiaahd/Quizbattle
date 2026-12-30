import {useEffect,useState} from 'react';
import {type Room} from './model';
import {type RoundReport,summarizeReport,exportReport} from './report';
import {readReports} from './firebase';
export function ReportPanel({pin,room}:{pin:string;room:Room}){
 const [rounds,R]=useState<RoundReport[]|null>(null),[err,E]=useState(''),[busy,B]=useState(false);
 const load=()=>{E('');readReports(pin).then(R).catch(e=>E((e as Error).message))};
 useEffect(load,[pin]);
 if(err)return <section className="panel"><h2>Report partita</h2><p>{err}</p><button className="ghost" onClick={load}>Riprova</button></section>;
 if(!rounds)return <section className="panel">Caricamento report…</section>;
 if(!rounds.length)return <section className="panel"><h2>Report partita</h2><p>Non disponibile per partite avviate prima della 0.8.</p></section>;
 const {rows,hardest}=summarizeReport(room,rounds),pct=(n:number)=>Math.round(n*100)+'%',seconds=(ms:number|null)=>ms===null?'—':(ms/1000).toFixed(2)+' s';
 return <section className="panel report-panel"><div className="split"><h2>Report partita</h2><button disabled={busy} onClick={async()=>{B(true);try{await exportReport(room,rounds)}catch(e){E((e as Error).message)}finally{B(false)}}}>Esporta Excel</button></div><p className="muted">{rounds.length}/{room.total} domande analizzate. Scarica il report prima che la stanza scada (24 ore).</p><div className="report-scroll"><table><thead><tr><th>Giocatore</th><th>Punti</th><th>Corrette</th><th>Tempo medio</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.score}</td><td>{p.correct}/{p.rounds} · {pct(p.accuracy)}</td><td>{seconds(p.averageMs)}</td></tr>)}</tbody></table></div><h3>Domande più difficili</h3>{hardest.map(q=><div key={q.index} className="report-question"><strong>{q.index+1}. {q.text}</strong><span>{pct(q.accuracy)} corrette</span></div>)}</section>
}
