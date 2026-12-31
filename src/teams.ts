import type {Player,Room} from './model';
export const TEAM_COLORS=['#59c9ce','#f7a94b','#a6a0ff','#e778aa','#b6dc65','#6da3ff','#fc7979','#e7d47b'];
export const LEGACY_NAMES=['Aurora','Cometa','Orsa','Nebula'];
export type Team={name:string;color:string};
export type TeamAggregation='average'|'sum';
export type TeamAggregationChoice=TeamAggregation|'auto';
export type TeamSettings={teams:Record<string,Team>;assignment:'free'|'random'|'manual';aggregation:TeamAggregation};
export const PENDING_TEAM='pending';
export function defaultTeams(count=4):TeamSettings{
 return {teams:Object.fromEntries(Array.from({length:count},(_,i)=>['t'+(i+1),{name:LEGACY_NAMES[i]??'Squadra '+(i+1),color:TEAM_COLORS[i]}])),assignment:'free',aggregation:'average'};
}
export function resizeTeams(settings:TeamSettings,count:number):TeamSettings{
 const defaults=defaultTeams(count);
 return {...settings,teams:Object.fromEntries(Object.entries(defaults.teams).map(([id,t])=>[id,settings.teams[id]??t]))};
}
export function validateTeams(s:TeamSettings):TeamSettings{
 const entries=Object.entries(s.teams);
 if(entries.length<2||entries.length>8||!['free','random','manual'].includes(s.assignment)||!['average','sum'].includes(s.aggregation))throw Error('Configura da 2 a 8 squadre.');
 const names=new Set<string>();
 for(const [id,t] of entries){const name=t.name.trim();if(!/^t[1-8]$/.test(id)||!name||name.length>24||names.has(name.toLocaleLowerCase('it-IT'))||!/^#[0-9a-f]{6}$/i.test(t.color))throw Error('Usa nomi di squadra diversi, da 1 a 24 caratteri.');names.add(name.toLocaleLowerCase('it-IT'));}
 return {...s,teams:Object.fromEntries(entries.map(([id,t])=>[id,{...t,name:t.name.trim()}]))};
}
export function teamsFor(room:Room):Record<string,Team>{
 return room.teamSettings?.teams??Object.fromEntries(LEGACY_NAMES.map((name,i)=>[name,{name,color:TEAM_COLORS[i]}]));
}
export function teamName(room:Room,id:string){return id===PENDING_TEAM?'Da assegnare':teamsFor(room)[id]?.name??id;}
export function balancedAssignments(players:Record<string,Player>,settings:TeamSettings,rng=Math.random){
 const ids=Object.keys(players),teams=Object.keys(settings.teams);
 for(let i=ids.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}
 return Object.fromEntries(ids.map((id,i)=>[id,teams[i%teams.length]]));
}

export function resolveTeamAggregation(choice:TeamAggregationChoice,settings:TeamSettings,players:Record<string,Player>):TeamAggregation{
 if(choice!=='auto')return choice;
 const sizes=new Map<string,number>();
 for(const p of Object.values(players)){
  if(p.team===PENDING_TEAM||!Object.hasOwn(settings.teams,p.team))return 'average';
  sizes.set(p.team,(sizes.get(p.team)??0)+1);
 }
 const counts=[...sizes.values()];
 return counts.length>=2&&counts.every(n=>n===counts[0])?'sum':'average';
}
export const teamAggregationKey=(pin:string)=>'qb-team-aggregation-'+pin;
export function isTeamAggregationChoice(value:unknown):value is TeamAggregationChoice{
 return value==='auto'||value==='average'||value==='sum';
}
