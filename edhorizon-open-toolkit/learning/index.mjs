// Pure assessment functions; keep answer keys server-side for graded assessments.
function validate(questions) {
  if(!Array.isArray(questions)||!questions.length) throw new TypeError('Questions required');
  const ids=new Set();
  for(const q of questions) {
    if(typeof q.id!=='string'||!q.id||ids.has(q.id)||typeof q.prompt!=='string'||!q.prompt.trim()||!Array.isArray(q.options)||q.options.length<2||!q.options.every(x=>typeof x==='string'&&x.trim())||!Number.isInteger(q.correctIndex)||q.correctIndex<0||q.correctIndex>=q.options.length||!Number.isFinite(q.points)||q.points<=0) throw new TypeError('Invalid question');
    ids.add(q.id);
  }
}
export function publicQuiz(questions) {
  validate(questions);
  return questions.map(({id,prompt,options,points})=>({id,prompt,options:[...options],points}));
}
export function gradeQuiz(questions,answers) {
  validate(questions);
  if(!answers||Object.getPrototypeOf(answers)!==Object.prototype) throw new TypeError('Answers must be a plain object');
  const ids=new Set(questions.map(q=>q.id));
  for (const id of Object.keys(answers)) if(!ids.has(id)) throw new TypeError('Unknown question');
  const results=questions.map(q=>{
    const selected=Object.hasOwn(answers,q.id)?answers[q.id]:null;
    if(selected!==null&&(!Number.isInteger(selected)||selected<0||selected>=q.options.length)) throw new RangeError('Invalid answer index');
    const correct=selected===q.correctIndex;
    return {id:q.id,answered:selected!==null,correct,earned:correct?q.points:0,possible:q.points};
  });
  const earned=results.reduce((a,r)=>a+r.earned,0),possible=results.reduce((a,r)=>a+r.possible,0);
  return {earned,possible,percent:Math.round(10000*earned/possible)/100,results};
}
export function nextReview({intervalDays=0,streak=0}, rating, today) {
  if(!Number.isInteger(intervalDays)||intervalDays<0||intervalDays>365||!Number.isInteger(streak)||streak<0||!['again','hard','good','easy'].includes(rating)||typeof today!=='string') throw new TypeError('Invalid review');
  const date=new Date(today+'T00:00:00Z');
  if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==today) throw new RangeError('Invalid date');
  const next=rating==='again'?1:Math.min(365,Math.max(1,Math.ceil(intervalDays*(rating==='hard'?1.2:rating==='good'?2:3)),rating==='easy'?4:rating==='good'?2:1));
  date.setUTCDate(date.getUTCDate()+next);
  return {intervalDays:next,streak:rating==='again'?0:streak+1,dueDate:date.toISOString().slice(0,10)};
}
