function issues(d){
 const out=[],add=(message,stageIndex,questionIndex,field)=>out.push({message,stageIndex,questionIndex,field});
 if(!d?.name?.trim())add('填写案例名称',undefined,undefined,'name');
 if(!d?.stages?.length)add('添加教学环节',undefined,undefined,'stages');
 for(const [i,s]of(d?.stages||[]).entries()){
  if(!s.title?.trim())add('填写环节名称',i,undefined,'title');if(!s.questions?.length)add('原站未返回本环节任务，请补充任务或删除空环节',i,undefined,'questions');
  for(const [j,q]of(s.questions||[]).entries()){
   if(!q.prompt?.trim())add('填写题干',i,j,'prompt');
   if(!['single','multiple','sort','text'].includes(q.type))add('核定题型',i,j,'type');
   if(typeof q.points!=='number'||!Number.isFinite(q.points)||q.points<=0||q.points>1000||Math.abs(q.points*100-Math.round(q.points*100))>1e-5)add('核定满分（0.01～1000，最多两位小数）',i,j,'points');
   if(q.type==='text'){if(!q.rubric?.trim())add('填写开放题评分标准',i,j,'rubric');}
   else{
    const opts=(q.optionsText||'').split('\n').map(s=>s.trim()).filter(Boolean),answer=Array.isArray(q.correctKeys)?q.correctKeys:q.correctKeys?[q.correctKeys]:[];
    if(opts.length<2||opts.length>20)add('核定2～20个候选选项',i,j,'optionsText');
    if(!answer.length||new Set(answer).size!==answer.length||answer.some(a=>!opts[Number(a)-1]||String(Number(a))!==a)||q.type==='single'&&answer.length!==1||q.type==='sort'&&answer.length!==opts.length)add(q.type==='sort'?'核定全部选项的正确顺序':'核定标准答案',i,j,'correctKeys');
   }
  }
 }
 return out;
}
module.exports={issues};
