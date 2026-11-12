const stateNames={dispatch:'待下达',submit:'待提交',grade:'待评分',done:'已完成'};
function tracking(course){
 const stages=course.definition.stages;
 const questions=(course.status==='completed'?stages:[stages[course.stageIndex]])
  .flatMap(s=>s.questions.map(q=>({...q,stageTitle:s.title})));
 const answers=new Map(course.submissions.map(s=>[`${s.userId}-${s.questionId}`,s]));
 const instructions=new Set((course.instructions||[]).map(i=>`${i.userId}-${i.questionId}`));
 const rows=course.groups.flatMap(g=>g.members.flatMap(m=>questions.filter(q=>!q.role||m.roles.includes(q.role)).map(q=>{
  const key=`${m.userId}-${q.id}`,submission=answers.get(key),dispatched=course.dispatchMode!=='instruction'||instructions.has(key);
  return {key,groupId:g.id,group:g.name,member:m,question:q,submission,dispatched,
   state:submission?(submission.score===null?'grade':'done'):(dispatched?'submit':'dispatch')};
 })));
 const groups=course.groups.map(g=>{
  const tasks=rows.filter(r=>r.groupId===g.id);
  const assigned=g.members.filter(m=>tasks.some(r=>r.member.userId===m.userId));
  return {id:g.id,name:g.name,expected:tasks.length,students:assigned.length,unassigned:g.members.length-assigned.length,
   completed:assigned.filter(m=>tasks.filter(r=>r.member.userId===m.userId).every(r=>r.state==='done')).length,
   counts:Object.fromEntries(Object.keys(stateNames).map(state=>[state,tasks.filter(r=>r.state===state).length]))};
 });
 return {rows,groups};
}
module.exports={tracking,stateNames};
