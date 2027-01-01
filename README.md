# QuizBattle 1.0.0-rc.7 ⚡

Quiz multiplayer originale, in italiano, con React, TypeScript, Vite, PWA e Firebase Realtime Database. Il progetto non richiede un server a pagamento.

## Avvio locale

Node.js 22+:

```bash
npm ci
npm test
npm run dev
npm run build
```

Senza configurazione Firebase puoi creare/modificare/importare quiz e allenarti in locale. I quiz personalizzati rimangono nel browser (localStorage); per conservarli non cancellare i dati del sito. La sfida natalizia include 30 domande, con tre formulazioni chiarite rispetto al foglio originario.

## Configura Firebase (piano Spark, gratuito)

1. Apri https://console.firebase.google.com/ e crea un progetto, per esempio quizbattle. Non attivare Google Analytics se non serve e non collegare un account di fatturazione.
2. In Authentication, premi Inizia e abilita esclusivamente il provider **Anonimo** (autenticazione silenziosa).
3. In Realtime Database crea il database (es. Europa) scegliendo **modalità bloccata**, non modalità test.
4. Nella scheda Regole sostituisci tutto con `database.rules.json` e pubblica. Il database deve essere dedicato a QuizBattle: non sovrascrivere regole di un progetto esistente.
5. Panoramica del progetto → impostazioni → Le tue app → registra una app web (</>). Non selezionare Firebase Hosting.
6. Copia i campi del tuo firebaseConfig in `public/firebase-config.json`. Esempio:
   ```json
   {
     "apiKey": "AIza...",
     "authDomain": "progetto.firebaseapp.com",
     "databaseURL": "https://progetto-default-rtdb.europe-west1.firebasedatabase.app",
     "projectId": "progetto",
     "appId": "1:123:web:abc"
   }
   ```
   Usa l'URL esatto del database dalla console, non quello dell'esempio. La configurazione client Firebase è pubblica per design: **non** inserire password, token amministrativi o chiavi di account di servizio.
7. In Authentication → Settings → Authorized domains aggiungi il dominio `rickciaahd.github.io` (e `localhost` se necessario per sviluppo).
8. Verifica nella console che il piano rimanga Spark. Non attivare Cloud Functions, Blaze o altri servizi a pagamento.

Il piano Spark di Realtime Database prevede quote (tra cui 100 connessioni simultanee): 13 giocatori + presentatore sono ben al di sotto del limite in condizioni normali. Connessioni e traffico di altre stanze consumano le stesse quote.

## Pubblicazione su GitHub Pages

1. Crea un repository pubblico vuoto chiamato `QuizBattle` su https://github.com/new, senza README iniziale.
2. Copia i file di questa cartella, compreso `.github/workflows/pages.yml`, ma non `node_modules` o `dist`.
3. Dal terminale nella cartella:

```bash
git init -b main
git add .
git commit -m "Prima versione di QuizBattle"
git remote add origin https://github.com/RickCiaahd/Quizbattle.git
git push -u origin main
```

4. GitHub → Settings → Pages → Build and deployment → Source: **GitHub Actions**.
5. Actions → Pubblica QuizBattle su GitHub Pages → Run workflow (main), se il primo push non ha pubblicato automaticamente.
6. L'indirizzo atteso è `https://rickciaahd.github.io/Quizbattle/` (verifica l'URL effettivo in Settings → Pages).
7. Per aggiornare, fai commit/push su main. Il workflow esegue test, build e deploy. È previsto un repository *pubblico* per usare Pages gratuitamente.

Documentazione ufficiale: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site ; https://firebase.google.com/docs/web/setup ; https://firebase.google.com/docs/auth/web/anonymous-auth ; https://firebase.google.com/docs/database/security ; https://firebase.google.com/pricing

## Aggiornamento dalla 0.2 alla 0.3

1. Apri Firebase Console → Realtime Database → Regole del progetto QuizBattle.
2. Sostituisci le regole del **database dedicato a QuizBattle** con il contenuto aggiornato di [database.rules.json](database.rules.json), quindi premi Pubblica. Le vecchie domande a scelta restano compatibili. Il nuovo controllo di capacità impedisce di avviare quiz con risposte libere finché le regole non sono aggiornate. Le espulsioni dalla lobby richiedono le stesse regole.
3. Ricarica QuizBattle e chiedi ai partecipanti di aggiornare la pagina prima di giocare con i nuovi formati. Non serve Cloud Storage, Functions, fatturazione o un altro servizio.

## Aggiornamento dalla 0.3.1 alla 0.4
1. Apri Firebase Console → Realtime Database → Regole.
2. Sostituisci le regole con il contenuto di [database.rules.json](database.rules.json) e premi **Pubblica**. La nuova capacità `advancedTeams` abilita la configurazione delle squadre; il gioco individuale non richiede questo aggiornamento.
3. Ricarica QuizBattle e chiedi a tutti i partecipanti di aggiornare la pagina. Nessun servizio a pagamento richiesto.

La home ora offre PIN, Ospita, Crea quiz, I miei quiz, Allenati e ripresa rapida. La libreria dispone di ricerca, categorie, preferiti, ordinamento, elenco/griglia, copertina locale e menu azioni. In **Impostazioni** puoi impostare audio, preferenze di partita, esportare o importare un backup completo (l’importazione aggiunge copie, senza sovrascrivere quiz) e installare la PWA se supportata. I tasti freccia spostano il focus tra i controlli; campi di testo e selettori mantengono il comportamento nativo. Il telecomando effettivo dipende dal browser/TV.

## Aggiornamento dalla 0.4 alla 0.5
1. Firebase Console → Realtime Database → Regole.
2. Sostituisci le regole con [database.rules.json](database.rules.json) e premi **Pubblica**. La nuova capacità `community` sblocca la condivisione; le funzionalità di gioco 0.4 restano compatibili. Non modificare la configurazione Firebase o il piano Spark.
3. Ricarica QuizBattle.

### Community e link
- Dalla RC 6 premi **Ospita** direttamente su una scheda in Community (Esplora, Preferiti o Le mie condivisioni), oppure **Ospita senza importare** nella pagina del quiz condiviso. Il percorso `#/setup-shared/<owner>/<slot>/<token>` carica e valida il quiz usando `fetchShare`, poi apre la configurazione esistente. Non scrive nella libreria, non consuma slot di condivisione o capienza della raccolta, non conta come importazione e non sblocca il voto. Funziona anche per gli ospiti; connessione necessaria. Prima della creazione della stanza lo snapshot rimane in memoria; il normale flusso di hosting ne conserva una copia tecnica per la ripresa della partita sul dispositivo originale, secondo le regole già previste per account e ospiti. I link revocati non sono caricabili; nessuna modifica alle regole Firebase.
- In **I miei quiz**, apri il menu ⋮ di un quiz e scegli **Condividi**. Seleziona «Solo chi ha il link» (predefinito) o «Pubblica nella Community», inserisci una descrizione facoltativa e conferma di avere il diritto di condividere il contenuto.
- Il link apre una copia statica del quiz (domande, risposte corrette, immagini). Chi riceve il link può importare una copia modificabile nella propria libreria. La condivisione non sincronizza le successive modifiche del quiz originale.
- Community → Esplora mostra gli ultimi 50 quiz pubblici con ricerca e filtro categoria, senza scaricare il contenuto delle domande fino all’apertura. Community → Le mie condivisioni mostra i link creati dall’identità anonima corrente; puoi copiarli e revocarli. La revoca rimuove il contenuto e la scheda pubblica, ma non le copie già importate.
- Solo link non significa privata o cifrata: un link può essere inoltrato. Non condividere dati personali, materiali riservati o materiali altrui senza permesso. Non è previsto un sistema di moderazione, recensioni, account nominativi o sincronizzazione cloud automatica.
- Il limite è 10 condivisioni attive per identità anonima, 1.000.000 caratteri JSON per contenuto e 200 caratteri di descrizione. Le condivisioni non scadono automaticamente, a differenza delle stanze. Se cancelli i dati del browser o cambi identità, potresti perdere la possibilità di revocare i tuoi link: l’amministratore può rimuoverli dalla console Firebase. Le regole vincolano pubblicazione e revoca atomiche, proprietà, identificatori e metadati, ma non garantiscono protezione da spam, identità multiple o superamento delle quote complessive del piano gratuito. Usa la community con gruppi fidati.

## Come giocare

- Presentatore: dalla home premi **Ospita**, scegli il quiz e configura modalità, punteggio e ordine. Premi **Crea sala d’attesa** per generare il PIN. Il percorso individuale resta compatibile con le regole 0.3. Nella sala d'attesa, in **Impostazioni partita → Ordine di gioco**, puoi attivare **Mescola domande** e **Mescola risposte**. Le opzioni sono salvate nella stanza e bloccate all'inizio; l'ordine rimane stabile anche dopo una riconnessione, le opzioni e le immagini viaggiano insieme alle risposte corrette. Vero/falso conserva l'ordine convenzionale. Il quiz originale non cambia.
- Editor: quattro tipologie (scelta con una o più soluzioni, vero/falso, testo con fino a 8 varianti, numero con tolleranza facoltativa). Il testo viene confrontato senza differenze di maiuscole, accenti e spazi extra; i numeri accettano virgola o punto decimale. Le risposte scritte si inviano con il pulsante dedicato; le scelte singole restano a tocco unico.
- Puoi allegare immagini JPG, PNG e WebP a domande e opzioni. Sono compresse in JPEG nel browser, fino a 80.000 caratteri base64 per immagine e 800.000 per quiz. I quiz restano nella memoria locale e solo le immagini del turno corrente vengono inviate al database. La quota del browser può esaurirsi se salvi molte immagini: esporta i quiz in JSON per conservarne una copia.
- Dalla libreria puoi duplicare un quiz ed esportarlo in JSON (con immagini, categoria, risposte e impostazioni delle domande); Importa Excel / JSON apre anche i file nativi QuizBattle. Le esportazioni native non sono fogli Kahoot.
- Il presentatore può rimuovere un giocatore dalla lobby prima dell'inizio. Il PIN non permette al medesimo account anonimo espulso di rientrare; non è una protezione contro la creazione di nuove identità.
- Mostra il PIN/QR sul televisore (browser, PC collegato via HDMI o mirroring). I giocatori aprono lo stesso indirizzo, inseriscono PIN e nickname, o scansionano il QR.
- Seleziona Inizia. Risposte e timer si sincronizzano. Per una risposta singola basta un tocco; per la scelta multipla occorre confermare. Il turno si chiude automaticamente quando tutti hanno risposto o il tempo scade. Il presentatore può anticipare i risultati.
- Punteggio classico predefinito: 500–1.000 per risposta esatta in base alla velocità, senza penalità né bonus serie. Nella lobby il presentatore può modificare il massimo (500/1.000/2.000), disattivare il bonus velocità per assegnare il massimo a ogni risposta esatta, attivare il bonus serie (+50 per risposta esatta consecutiva oltre la prima, fino a 250; errore o mancata risposta azzerano la serie), scegliere una penalità fissa per errore (0/100/250/500, totale anche negativo, nessuna penalità per risposte non date) e abilitare/disabilitare le domande ×2 impostate nell'editor (raddoppiano punteggio e bonus serie, non la penalità). Le impostazioni valgono per la partita e sono visibili anche ai giocatori nella lobby; le partite già create con la 0.2 mantengono le regole originali. Per scelta multipla devono essere esatte tutte e solo le opzioni corrette. Il grafico aggregato mostra i voti per opzione o il numero di risposte libere corrette/errate solo alla chiusura del turno; il contenuto delle risposte dei singoli non è pubblicato.
- Squadre 0.4: da 2 a 8 con nomi e colori personalizzabili. Scelta libera, assegnazione manuale del presentatore, oppure sorteggio bilanciato all’avvio. Prima di iniziare, chiudi le assegnazioni manuali; il sistema sospende gli ingressi durante la preparazione. Punteggio per media (predefinita) o somma; classifica individuale e a squadre. Le vecchie stanze con i quattro nomi originali rimangono compatibili. **Per creare nuove partite a squadre, pubblica le regole 0.4**.
- Musica originale facoltativa con pulsante Musica, differente in sala d'attesa, domande e risultati; effetti sonori disattivabili. Il podio animato con coriandoli appare dopo l'ultima domanda e mostra anche il resto della classifica. Il pulsante Schermo intero usa l'API del browser o la modalità TV a interfaccia ridotta.
- La sezione **Partite** mostra le stanze, ricavata anche dai PIN ospitati nelle versioni precedenti conservati nel browser. Puoi riprendere le partite attive, visualizzare il podio delle concluse e cancellare manualmente una stanza (con conferma), inclusi giocatori, risposte e risultati; il quiz originale rimane nella libreria. Le stanze scadono 24 ore dopo la creazione. Quando la home è online, QuizBattle controlla i PIN locali all'apertura, periodicamente e al ritorno in primo piano: se Firebase nega l'accesso ai metadati scaduti, tenta la cancellazione con l'identità proprietaria. Non elimina automaticamente stanze leggibili, non interroga il database globale e non cancella i riferimenti in caso di errori temporanei. Non è un servizio di pulizia sempre attivo: se il browser non viene più utilizzato, se viene cancellata la sua memoria o se cambia l'identità anonima, occorre rimuovere le stanze orfane dalla console Firebase. Le regole esistenti autorizzano solo il proprietario a cancellare una stanza.

## Importazione Excel

Supporta file .xlsx del modello Kahoot con intestazioni Question/Answer oppure Domanda/Risposta, massimo 100 domande, da 2 a 4 opzioni. Risposte corrette numerate da 1 a 4, separate da virgole, spazi o punto e virgola. Tempi disponibili 5, 10, 20, 30, 60, 90, 120, 240 secondi. Il limite file è 5 MB. Non importa immagini/audio dal foglio; le domande sono modificabili nell'editor prima di salvarle nel browser. Il formato JSON nativo conserva invece i nuovi tipi e le immagini.

## Sicurezza e limiti MVP

- Le regole negano accesso globale, permettono accesso ai metadati con PIN e utente anonimo, registrazioni solo prima dell'inizio e una risposta immutabile per giocatore/turno, validata dal tempo server.
- Un giocatore può leggere la propria risposta, non quelle degli altri; il presentatore può leggere tutte le risposte. Solo il proprietario anonimo può modificare i metadati e chiudere la stanza.
- Il quiz importato o creato viene conservato nel browser del presentatore, non nel database pubblico. Le soluzioni, incluse le varianti testuali e i numeri con tolleranza, sono inviate soltanto nella fase risultati. Il quiz natalizio dimostrativo è pubblico nel codice sorgente, quindi non garantisce segretezza contro chi cerca le risposte nel bundle.
- Il presentatore calcola punti e classifica client-side (non è una piattaforma per esami, tornei con premi o utenti ostili). Il proprietario è considerato fidato. Non c'è protezione forte da bot, uso di identità anonime multiple o tentativi di indovinare PIN. Evitare nickname contenenti dati personali. Non ci sono regole di anti-abuso/App Check o backend autoritativo.
- Il presentatore gestisce i turni dal suo browser. In caso di perdita della connessione, Firebase si riconnette automaticamente; la home mostra anche la possibilità di riprendere la stanza attiva nello stesso browser. Il timer continua durante l'interruzione. La proprietà e il nickname sono associati all'identità anonima persistente (e per l'host al quiz salvato localmente): cambiare browser o cancellarne i dati impedisce il recupero della stessa identità. Per la versione 0.3 sono necessarie le regole aggiornate, retrocompatibili con le domande a scelta.
- Modalità PWA: manifest, icone, service worker e cache di navigazione. Necessaria rete per il multiplayer, non per l'allenamento dopo che gli asset sono stati caricati e messi in cache.
- Non è un clone ufficiale Kahoot; non usa i suoi asset o la sua musica.

## Emulazione locale (facoltativa)

Java compatibile con Firebase CLI, quindi da un altro terminale:
```bash
npx firebase-tools emulators:start --only auth,database --project demo-quizbattle
VITE_EMULATOR=true npm run dev
```
Usa profili browser diversi per host e giocatori. Gli emulatori sono attivati solo nell'ambiente Vite di sviluppo con il flag.

Test automatico delle regole con 13 giocatori (inclusi testo, numero, espulsione e protezione delle soluzioni) (Python 3, senza dipendenze Python):
```bash
npx --yes --package firebase-tools@13.35.1 firebase emulators:exec --only auth,database --project demo-quizbattle "python scripts/test_emulator.py"
```
Il test usa esclusivamente localhost e un progetto demo, non il progetto reale.

## 0.6 — Account e Cloud
1. Firebase Console → Authentication → Metodo di accesso → **Email/password** → abilita il primo interruttore (non è necessario il link di accesso senza password). Mantieni **Anonimo** abilitato.
2. Realtime Database → Regole → sostituisci tutto con `database.rules.json` e pubblica. Nessuna modifica al piano Spark o ad Analytics.
3. Apri QuizBattle, seleziona **Accedi**, registrati e verifica la mail. Torna nella pagina account, premi **Ho verificato l’email** e riserva il nickname (3–20 caratteri, lettere ASCII minuscole, numeri e underscore; univoco senza distinzione di maiuscole). Login tramite email/password; email mai pubblica.
4. La registrazione collega, quando possibile, l'identità anonima già presente nel browser e conserva le vecchie condivisioni; accedere a un account distinto non trasferisce invece i link dell'identità anonima. Prima del cambio di identità esporta i quiz e gestisci i vecchi link.
5. Gli ospiti continuano a creare/importare/esportare, ospitare e partecipare. I nuovi quiz sono in sessionStorage (la scheda; alcuni browser possono ripristinarla). I quiz salvati prima della 0.6 in localStorage non vengono cancellati. La prima libreria cloud importa la raccolta ospite; per un account esistente usa **Importa quiz di questo browser**. Le copie in conflitto con lo stesso ID ricevono un ID nuovo.
6. Gli account verificati sincronizzano quiz, preferiti e impostazioni con un limite applicativo di 100 quiz e 2 milioni di caratteri JSON per account. Le regole limitano la stringa a 2 milioni e impediscono letture/scritture estranee; il limite di 100 quiz è lato client. In caso di conflitto tra dispositivi la versione locale rimane intatta fino alla scelta manuale nella pagina Account. Le modifiche in attesa sono conservate nella cache locale dell'account e l'uscita è bloccata finché non sincronizzate; esporta un backup in caso di problemi.
7. Le pubblicazioni pubbliche e tramite link richiedono ora email verificata e nickname; le copie già condivise restano consultabili e il proprietario originale può revocarle. Il nickname dell'autore compare nelle nuove pubblicazioni. Gli ospiti possono importare copie temporanee.
8. Le partite degli ospiti conservano la copia integrale del quiz solo nella sessione della scheda e una scheda storica con PIN e titolo nel browser, per la pulizia delle stanze. Non è possibile riprendere la conduzione se la copia temporanea è scomparsa. Le impostazioni e quote Firebase si applicano a tutto il progetto; nessuna attivazione di servizi a pagamento.

### 0.6.1
Tutti i quiz, incluso il quiz natalizio iniziale, possono essere eliminati previa conferma. Il menu azioni usa una finestra modale scorrevole sopra la navigazione fissa. Non cambia lo schema Firebase; non occorre ripubblicare le regole.

### 0.6.2
Corrette pubblicazione e revoca delle condivisioni: l'aggiornamento atomico usa il riferimento radice Firebase senza un percorso vuoto. Regole invariate.

## 0.7 — Guide, modelli e clip audio/video
- In Firebase Realtime Database → **Regole**, pubblica integralmente `database.rules.json` aggiornato (nuova fase `media`). Mantieni Spark e i provider Auth già attivi.
- Apri Quiz → Crea / importa → **Guida all’importazione e modelli**. Scarica Excel o JSON, modifica gli esempi o usa il prompt AI. Sono ancora accettati i fogli Kahoot standard e i JSON versione 1 precedenti.
- Il modello Excel include colonne facoltative: tipo domanda (choice, truefalse, text, number), risposte accettate (separate da |), numero corretto, tolleranza, moltiplicatore, tipo media, URL media, inizio/fine e timer. Lascia vuoti i campi non applicabili. JSON usa `media:{kind,url,start,end,timing}`. Usa URL HTTPS diretti autorizzati per audio/video o link YouTube ufficiali incorporabili, non file caricati; intervalli in secondi interi, durata massima 240 s.
- Il player è solo sul dispositivo del presentatore (o nell’allenamento individuale). Il link non viene inviato ai giocatori nella stanza; è comunque parte del quiz e quindi condiviso se pubblichi il quiz. Il caricamento di terze parti si attiva con Riproduci contenuto. Musica di gioco sospesa durante la fase multimediale. Timer dopo (fase media, avvio automatico a fine clip opzionale e pulsante manuale) oppure prima (il timer corre mentre il presentatore avvia la riproduzione). Puoi disabilitare l’avvio automatico per ripetere una clip prima delle risposte. Se il contenuto è bloccato o non disponibile puoi avviare il timer manualmente.
- Le prestazioni/compatibilità di media remoti dipendono da browser, codec, provider e connessione; YouTube può mostrare titolo, pubblicità e altri elementi del player. Nessun download o estrazione di tracce da YouTube. Nessun servizio a pagamento attivato. Non è previsto il caricamento di audio/video sul cloud Firebase.

## 0.8 — Editor, ritmo e report
- Pubblica il file aggiornato `database.rules.json` nel progetto Firebase dedicato. Le librerie e gli account non vengono migrati o cancellati; le vecchie stanze rimangono compatibili, ma i report completi sono disponibili solo per nuove stanze 0.8. L'app verifica la capacità `flow08` prima di creare una nuova stanza. Chiedi a tutti i partecipanti di ricaricare la pagina prima delle nuove partite.
- L'editor salva una bozza **locale** per quiz e identità, anche incompleta. Gli ospiti usano la sessione della scheda; gli account usano la memoria locale dello stesso browser. Le bozze non vengono pubblicate né sincronizzate nel cloud fino a Salva quiz. Si recuperano da Quiz → Bozze da completare. Annulla/Ripeti conserva fino a 30 passaggi in memoria durante l'editing; duplicazione, trascinamento su desktop, pulsanti Sposta su smartphone, verifica e anteprima TV sono disponibili. In caso di modifica/eliminazione del quiz originale mentre una bozza è aperta, l'editor offre il salvataggio come copia. Non modificare la stessa bozza contemporaneamente in due schede dello stesso browser. Se lo spazio locale è esaurito, l'app mostra un avviso, senza promettere il recupero.
- In Configura partita e in lobby puoi scegliere l'avanzamento automatico (8 secondi dopo i risultati, sospendibile) e la classifica intermedia. Le partite restano manuali per impostazione predefinita. Il presentatore può mettere in pausa il timer delle domande normali (fino a 20 pause per turno) e riprenderlo senza penalizzare i giocatori: il tempo di risposta considera solo gli intervalli effettivamente attivi. Le clip con timer contemporaneo non offrono la pausa del turno; il contenuto prima del timer ha già il proprio controllo di riproduzione.
- Il report di fine partita mostra corrette/totale, accuratezza e media dei tempi delle sole risposte inviate, oltre alle tre domande con minore percentuale di corrette. Il report Excel include due fogli (Giocatori, Domande). I report per turno sono privati, scritti atomicamente con il risultato e cancellati con la stanza; scaricali prima della scadenza (24 ore). Restano valide le quote Spark e il modello di fiducia del presentatore.
- L'app controlla periodicamente `version.json` (anche al ritorno in primo piano); non ricarica mai da sola. Invita ad aggiornare quando l'editor è chiuso e non risultano modifiche cloud in attesa. La riconnessione preserva le risposte già registrate, le bozze e le impostazioni del turno; il timer prosegue normalmente salvo pausa esplicita.

## Novità 0.9 — Community e moderazione

Prima di usare le funzioni nuove pubblica **l'intero** `database.rules.json` nel progetto Firebase dedicato. La pagina `regole.html` del sito pubblicato permette di copiarlo con un pulsante. Le regole precedenti non autorizzano le nuove operazioni.

- Profilo pubblico facoltativo: nickname, avatar (emoji o immagine ridotta), biografia; nessuna email pubblica.
- Community: ricerca per autore, preferiti personali (fino a 50), ordinamento dei 50 quiz più recenti per importazioni o valutazione; profilo autore con fino a 10 pubblicazioni recenti. I contatori registrano al massimo una importazione per account verificato per pubblicazione; il voto è modificabile dopo l'importazione. Gli ospiti possono importare ma non incrementano i contatori.
- Aggiorna una pubblicazione esistente preservando URL, visibilità e statistiche. Le copie già importate non cambiano automaticamente.
- Media sui dispositivi dei giocatori: opzione disattivata per impostazione iniziale. Il partecipante deve toccare il controllo di riproduzione; il presentatore decide quando avviare il timer. Riproduzione subordinata alla disponibilità del file e alle restrizioni del browser, senza sincronizzazione al fotogramma. Usa solo materiale che hai diritto di condividere.
- Esporta i quiz in Excel (testi, risposte, timer, punteggi, tipi e URL dei media; per conservare le immagini usa JSON). Condivisione rapida dei risultati tramite funzione di sistema o copia del testo.

### Abilitare l'amministratore
Accedi con un account verificato. In Firebase Authentication → Utenti copia il suo UID. In Realtime Database → Dati crea il nodo `admins` e, al suo interno, una chiave con l'UID esatto e valore booleano `true` (non testo). Non aggiungere utenti non fidati. Solo il proprietario del progetto può concedere questo ruolo dalla console; le regole vietano la modifica del ruolo da parte dei client. Ricarica QuizBattle e apri il pannello nel profilo/account. Il pannello permette di consultare le ultime 50 segnalazioni e pubblicazioni e le ultime 50 stanze registrate dalla 0.9, moderare con conferma e rimuovere stanze. Non è un sistema di telemetria globale e non include le stanze create prima della 0.9.

Nessun servizio a pagamento, Cloud Functions o Firebase Storage è richiesto.

## 0.9.1 — Presentazione e premi

Nessuna modifica alle regole Firebase, ai provider di accesso o al piano Spark. La presentazione permette di scegliere un tema locale e disattivare i premi individuali prima della partita o nella sala d’attesa. I giocatori possono scegliere indipendentemente il tema del proprio dispositivo nelle impostazioni. Il tema del presentatore e i riconoscimenti non vengono sincronizzati con i telefoni.

La cerimonia sullo schermo del presentatore usa i report già disponibili dalla 0.8, senza nuovi nodi o permessi. I premi hanno pari merito quando i valori coincidono; quelli senza una prestazione valida non vengono assegnati. I tempi escludono le pause; il cecchino richiede almeno metà delle risposte, la rimonta considera il recupero fra i turni con punteggi ricostruibili, il premio dell’ultimo secondo richiede una risposta corretta entro l’ultimo secondo del timer, e il fortunato riguarda solo il vero/falso. Se mancano report, il podio rimane disponibile. I riconoscimenti non cambiano i punti.

Il riepilogo personale registra i turni osservati sullo stesso dispositivo e nella stessa scheda, anche dopo un aggiornamento della pagina; non può ricostruire risultati saltati durante una disconnessione o in un altro browser. L’editor aggiunge elenco ricercabile, indicatori di validazione, anteprima telefono/TV e conferma di eliminazione. Le animazioni rispettano le preferenze di movimento ridotto; il timer aggiorna l’interfaccia soltanto durante la fase di risposta.

## 1.0 RC — collaudo prima del rilascio stabile

La versione 1.0.0-rc.7 è una release candidate, non ancora la 1.0 stabile. Non richiede modifiche alle regole Firebase 0.9, migrazioni dati, nuovi provider o servizi a pagamento. È mantenuto il logo a fulmine già riconoscibile sulle installazioni: nome, icone, metadati PWA e schermata iniziale sono coordinati.

- Guida integrata e pagina delle novità, raggiungibili dal footer e dalle impostazioni.
- PIN incollabile anche con spazi, messaggi di connessione più chiari e comando di nuovo tentativo dopo un errore iniziale.
- Anteprima di audio e video nell'editor avviata esplicitamente dall'utente.
- PWA: precache di tutti gli asset compilati, non solo il bundle principale. Nessuna cache di configurazione Firebase o contenuti multimediali esterni. Le nuove versioni del service worker possono attendere la chiusura delle schede; l'aggiornamento manuale è disponibile fuori dalle partite. Il precaricamento richiede il primo accesso online.
- Per ripetere il collaudo con 20 giocatori simulati e verificare accessi, regole, media e Community: `npx --yes --package firebase-tools@13.35.1 firebase emulators:exec --only auth,database --project demo-quizbattle 'python scripts/test_emulator.py'`. Usa esclusivamente il progetto demo, non il database reale.

Per la versione stabile, verificare almeno una partita su dispositivi fisici Android, iOS e TV/Fire Stick, incluso audio, riconnessione, classifica, premi, importazione Excel/JSON e salvataggio cloud. I test su emulatori e browser non sostituiscono il collaudo sui dispositivi reali.

Per il test browser della RC, avvia `npm run build` e `npm run preview -- --host 127.0.0.1 --port 4173`. In un altro terminale, con Python, Playwright e Chromium installati, avvia `python scripts/test_browser_rc.py` (facoltativamente imposta `CHROMIUM_PATH`). Il test isola la configurazione Firebase, blocca le richieste remote e usa un file WAV di silenzio generato localmente per verificare l'anteprima.

### RC 2 — punteggio a squadre

Automatico è il nuovo valore predefinito per le stanze a squadre: somma a parità di membri fra almeno due squadre partecipanti, media altrimenti. Le squadre vuote non contano. Il presentatore può sempre scegliere somma o media; il criterio effettivo viene memorizzato in Firebase insieme all’inizio della partita, usando lo schema esistente. La preferenza in sala d’attesa è locale al browser, come la configurazione del presentatore; le stanze già avviate non cambiano criterio.

### RC 3 — importazione senza spoiler e da link

In **Quiz → Crea / importa → Importa senza spoiler** puoi scegliere un Excel (.xlsx) o JSON QuizBattle, oppure incollare un link di importazione. L'app valida il contenuto e mostra soltanto titolo, categoria e numero di domande. Il salvataggio avviene solo premendo **Aggiungi alla libreria**; non viene aperto l'editor. L'importazione classica con modifica rimane disponibile. Gli ID sono rigenerati e non viene sovrascritto alcun quiz esistente. Per gli ospiti vale la normale libreria temporanea; con account verificato e nickname vale il salvataggio cloud esistente.

Per generare un link da un JSON nativo, con Node.js 22+:

```bash
node scripts/create-import-link.mjs quiz.json
```

Il link contiene il JSON compresso gzip, Base64URL, nel frammento `#/import/v1.<payload>`. Non è un URL che scarica un file remoto: non invia il contenuto a un nuovo server. **Non è cifrato, privato o revocabile** e include le soluzioni; condividilo solo con chi può riceverle. Non pubblica nella Community e non garantisce anti-spoiler a chi decodifica il link. Il limite è 24.000 caratteri per token e 2 MB per il JSON decompresso, verificato durante la decompressione. Per link troppo lunghi, quiz ricchi di immagini o browser privi di DecompressionStream, usa il file JSON/XLSX con l'importazione senza spoiler. Nessuna nuova dipendenza o modifica delle regole Firebase.

La build di verifica sui branch `rc/**` esegue anche il collaudo browser isolato; solo `main` pubblica su GitHub Pages.

### RC 4 — selezione multipla e condivisione di gruppo

In **I miei quiz → Seleziona** spunta i quiz da gestire. La selezione rimane anche cambiando filtri; il contatore indica eventuali elementi fuori filtro. Puoi esportare i selezionati come **backup JSON** (Impostazioni → Backup dei quiz → Importa backup), eliminare i quiz selezionati con conferma oppure condividere fino a dieci quiz. Se ne scegli uno solo si apre la normale condivisione singola.

**Condividi selezionati** crea un link di gruppo per più quiz. Dalla RC 5 la schermata permette di mantenere la visibilità solo tramite link (predefinita) oppure pubblicare tutti i quiz selezionati nella Community; ogni quiz pubblico appare come scheda individuale. La scelta richiede conferma esplicita, senza pubblicare automaticamente. Serve un account verificato con nickname e uno slot libero per ogni quiz. Gli slot restano i dieci previsti dalle regole Firebase; se non bastano puoi revocare link esistenti o esportare il backup. Tutti i quiz sono validati prima di un singolo aggiornamento atomico alla radice del database: nessuna nuova regola, nodo, servizio o configurazione Firebase. In modalità pubblica l’aggiornamento comprende anche le singole schede del catalogo `quizCatalog`; gli import tramite link di gruppo aggiornano i contatori pubblici per gli utenti verificati (best effort).

Il collegamento `#/shared-pack/<owner>/<slot>/<token>/...` contiene soltanto i riferimenti alle singole condivisioni, non un nuovo oggetto di database. Il destinatario vede titolo, categoria e numero di domande e sceglie quali copie importare; l'importazione selezionata avviene in una sola operazione di libreria, nei limiti già esistenti. Se un link interno non è disponibile o è stato revocato, gli altri rimangono importabili. Ogni quiz resta gestibile da Community → Le mie condivisioni; conservare il collegamento di gruppo, perché non viene salvato come elemento separato. Revocare un quiz non cancella le copie già importate e cancellare il quiz locale non revoca i link. L'anti-spoiler riguarda l'interfaccia, non la crittografia.

I backup non richiedono un account e mantengono le immagini. Rispetta il limite di 500 quiz e 8 MB per file e i limiti della libreria di destinazione (per account cloud, massimo 100 quiz e 2 milioni di caratteri JSON). Non distribuire contenuti per cui non hai diritto di condivisione.

### RC 7 — preparazione opzionale delle domande

In Configura la partita e nella sala d’attesa, **Avviso prossima domanda** e **Tempo di lettura** sono indipendenti (0, 3, 5 secondi; nuove partite 3+3, stanze precedenti senza opzioni 0+0). L'avviso precede la domanda; nella lettura compaiono testo e immagine, non le opzioni o il campo risposta. Il timer effettivo mantiene la durata del quiz. Il server già impedisce invii prima di `startedAt`; il punteggio e i report usano questo timestamp. Nella modalità automatica l'avviso è incluso negli 8 secondi tra risultati e domanda; l'ultima classifica mantiene 8 secondi. Una clip prima del timer sostituisce la lettura; i media durante il timer vengono mostrati dopo la preparazione. Host e player derivano lo stato dalle medesime date nel meta della stanza, senza scritture periodiche e senza nuove regole Firebase. Le opzioni sono nascoste nell'interfaccia, non cifrate nei dati della stanza: non è un sistema anti-cheat. Aggiornare anche i dispositivi partecipanti.
