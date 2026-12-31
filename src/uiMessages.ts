export function friendlyMessage(raw:string):string{
 const text=String(raw||'');
 if(/auth\/network-request-failed|Failed to fetch|NetworkError|network error|ERR_INTERNET_DISCONNECTED/i.test(text))return 'Connessione non disponibile. Controlla Internet e riprova.';
 if(/auth\/too-many-requests/i.test(text))return 'Troppi tentativi di accesso. Attendi qualche minuto e riprova.';
 if(/auth\/admin-restricted-operation|auth\/operation-not-allowed/i.test(text))return 'Accesso non disponibile: il metodo di autenticazione non è abilitato.';
 if(/^(?:Firebase:\s*Error\s*\()?permission[_ -]denied\b|permission_denied at/i.test(text))return 'Operazione non autorizzata. Verifica di essere nell’account o nella stanza corretti.';
 return text;
}
export function normalizePin(value:string){return value.replace(/\D/g,'').slice(0,6)}
