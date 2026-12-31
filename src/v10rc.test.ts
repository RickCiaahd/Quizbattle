import {describe,it,expect} from 'vitest';
import {friendlyMessage,normalizePin} from './uiMessages';
import {VERSION} from './HelpPage';
import {calculateAwards} from './awards';
import type {Room,Quiz} from './model';
describe('1.0 RC interface contracts',()=>{
 it('accepts a pasted formatted PIN without truncating digits',()=>{expect(normalizePin('123 456')).toBe('123456');expect(normalizePin(' 123-456-789 ')).toBe('123456');expect(normalizePin('00 1234')).toBe('001234')});
 it('localizes network errors but preserves useful domain validation',()=>{expect(friendlyMessage('Firebase: Error (auth/network-request-failed).')).toContain('Connessione non disponibile');expect(friendlyMessage('permission_denied at /rooms')).toContain('non autorizzata');expect(friendlyMessage('Verifica domanda 3: testo.')).toBe('Verifica domanda 3: testo.')});
 it('identifies this as a release candidate',()=>expect(VERSION).toBe('1.0.0-rc.6'));
 it('keeps quiet about awards where old rooms have no reports',()=>{
 const room:Room={owner:'owner',title:'Quiz',mode:'solo',phase:'finished',index:0,total:1,createdAt:1,board:{}};
 const quiz:Quiz={id:'q',title:'Quiz',questions:[{id:'one',text:'Question?',options:['A','B'],correct:[0],seconds:10}]};expect(calculateAwards(room,quiz,[])).toEqual([]);
 });
});
