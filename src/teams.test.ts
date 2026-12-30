import {describe,it,expect} from 'vitest';
import {defaultTeams,resizeTeams,validateTeams,balancedAssignments,teamName} from './teams';
import {standings,type Standing,type Room} from './model';
describe('Squadre 0.4',()=>{
 it('supporta da 2 a 8 squadre, preservando nome e colore',()=>{
  const s=defaultTeams(2);s.teams.t1.name='Rosso';
  expect(resizeTeams(s,8).teams.t1.name).toBe('Rosso');
  expect(Object.keys(validateTeams(resizeTeams(s,8)).teams)).toHaveLength(8);
  expect(()=>validateTeams(resizeTeams(s,1))).toThrow();
  s.teams.t2.name='rosso';expect(()=>validateTeams(s)).toThrow();
 });
 it('bilancia 13 giocatori in 4 gruppi senza duplicazioni',()=>{
  const ps=Object.fromEntries(Array.from({length:13},(_,i)=>['p'+i,{name:'P'+i,team:'pending'}]));
  const result=balancedAssignments(ps,defaultTeams(),()=>.4);
  expect(Object.keys(result)).toHaveLength(13);
  const sizes=['t1','t2','t3','t4'].map(id=>Object.values(result).filter(x=>x===id).length);
  expect(sizes).toEqual([4,3,3,3]);
 });
 it('calcola somma o media e mantiene la modalità individuale',()=>{
  const board:Record<string,Standing>={a:{id:'a',name:'A',team:'t1',score:900,gain:450},b:{id:'b',name:'B',team:'t1',score:500,gain:250},c:{id:'c',name:'C',team:'t2',score:1000,gain:500}};
  const settings=defaultTeams(2);
  expect(standings(board,'team',settings)[0]).toMatchObject({name:'Cometa',score:1000});
  expect(standings(board,'team',{...settings,aggregation:'sum'})[0]).toMatchObject({name:'Aurora',score:1400,gain:700});
  expect(standings(board,'solo',settings)[0].name).toBe('C');
  expect(teamName({teamSettings:settings} as Room,'t1')).toBe('Aurora');
 });
});
