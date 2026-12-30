import {describe,it,expect} from 'vitest';
import {nicknameOf,encodeCloud,decodeCloud,mergeQuizzes,CLOUD_LIMIT} from './account';
import type {Quiz} from './model';
const quiz:Quiz={id:'a',title:'Quiz',questions:[{id:'q',text:'Question?',options:['A','B'],correct:[0],seconds:20}],favorite:true};
describe('Account library',()=>{
 it('normalizes and validates a unique nickname',()=>{expect(nicknameOf('  RicK_123 ')).toBe('rick_123');for(const n of ['a','two words','àbc','x'.repeat(21)])expect(()=>nicknameOf(n)).toThrow()});
 it('preserves quiz IDs, favorites, preferences and revision',()=>{const p={sound:false};expect(decodeCloud(encodeCloud([quiz],p,4))).toEqual({quizzes:[quiz],prefs:p,revision:4})});
 it('deduplicates unchanged quizzes and preserves conflicting versions as copies',()=>{expect(mergeQuizzes([quiz],[quiz])).toEqual([quiz]);const result=mergeQuizzes([quiz],[{...quiz,title:'Edited'}]);expect(result).toHaveLength(2);expect(result[1].id).not.toBe(quiz.id);expect(result[1].title).toContain('Edited')});
 it('keeps an intentionally empty library empty after cloud synchronization',()=>{expect(decodeCloud(encodeCloud([],{sound:false},2))).toEqual({quizzes:[],prefs:{sound:false},revision:2})});
 it('limits number of quizzes and settings size',()=>{expect(()=>encodeCloud(Array(101).fill(quiz),{},1)).toThrow();expect(()=>encodeCloud([quiz],{text:'x'.repeat(4001)},1)).toThrow();expect(CLOUD_LIMIT).toBe(2000000)});
});
