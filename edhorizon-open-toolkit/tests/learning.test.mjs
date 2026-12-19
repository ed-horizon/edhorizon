import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicQuiz,gradeQuiz,nextReview} from '../learning/index.mjs';
const questions=[{id:'one',prompt:'2 + 2?',options:['4','5'],correctIndex:0,points:2},{id:'two',prompt:'3 + 3?',options:['6','7'],correctIndex:0,points:3}];
test('public view excludes answer keys',()=>assert.ok(!Object.hasOwn(publicQuiz(questions)[0],'correctIndex')));
test('weighted scoring and omitted answer',()=>{const r=gradeQuiz(questions,{one:0});assert.equal(r.earned,2);assert.equal(r.possible,5);assert.equal(r.percent,40);assert.equal(r.results[1].answered,false);});
test('invalid questions and answers',()=>{assert.throws(()=>publicQuiz([questions[0],questions[0]]));assert.throws(()=>gradeQuiz(questions,{one:4}));assert.throws(()=>gradeQuiz(questions,{other:0}));});
test('review scheduling UTC calendar dates',()=>{assert.deepEqual(nextReview({intervalDays:2,streak:1},'good','2026-12-30'),{intervalDays:4,streak:2,dueDate:'2027-01-03'});assert.deepEqual(nextReview({intervalDays:40,streak:4},'again','2026-12-31'),{intervalDays:1,streak:0,dueDate:'2027-01-01'});});
test('invalid review inputs',()=>assert.throws(()=>nextReview({},'easy','2026-02-30')));
