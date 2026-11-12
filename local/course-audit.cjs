const actionNames = {
 'course.create':'创建课程','course.groups':'保存分组','course.organization':'保存组织体系',
 'course.start':'开始课程','course.instruction':'下达职责指令','course.dispatch-mode':'设置任务开放方式','course.feedback-mode':'设置解析开放方式',
 'answer.submit':'提交作答','answer.grade':'教师评分','course.advance':'开放下一环节','course.complete':'完成课程',
 'course.confirmation-mode':'设置课前任务确认','course.confirm':'学生确认职责与任务','course.confirmation-open':'开放第一环节',
 'course.archive':'课程移入回收站','course.restore':'恢复课程','course.import':'批量建课'
};
// Resolve labels from the frozen course, never from a later template revision.
function auditFields(event, course) {
 const d=event.detail||{}, fields=[], add=(label,value)=>{if(value!==undefined&&value!==null)fields.push({label,value:String(value)});};
 const stages=course.definition.stages, people=course.groups.flatMap(g=>g.members);
 const person=id=>{const p=people.find(p=>p.userId===id);return p?`${p.displayName}（${p.username}）`:id;};
 const submission=event.action==='answer.grade'?course.submissions.find(s=>s.id===d.submissionId):event.action==='answer.submit'?course.submissions.find(s=>s.userId===event.actorId&&s.questionId===d.questionId):null;
 const questionId=d.questionId||submission?.questionId;
 const stage=questionId?stages.find(s=>s.questions.some(q=>q.id===questionId)):stages[d.stageIndex];
 const q=stage?.questions.find(q=>q.id===questionId);
 if(stage)add(event.action==='course.advance'?'结束环节':'所属环节',stage.title);
 if(event.action==='course.advance'&&stages[d.stageIndex+1])add('开放环节',stages[d.stageIndex+1].title);
 if(q){add('任务',q.prompt);add('任务职责',q.role||'全员任务');add('任务满分',q.maxScoreCents/100);}
 if(submission){add('作答学生',person(submission.userId));const answer=submission.answer;add('提交答案',Array.isArray(answer)?answer.map(id=>q?.options.find(o=>o.id===id)?.label||id).join(q?.type==='sort'?' → ':'；'):answer);}
 // A later regrade must not overwrite the score/feedback shown for this event.
 if(event.action==='answer.grade'){add('当次得分',d.score);add('当次评语',d.feedback);}
 if(event.action==='course.instruction'){
  add('指令职责',d.role||'全员任务');add('接收学生',(d.students||[]).map(person).join('、'));
  add('指令内容与成果要求',d.note);add('新增开放题数',d.added);add('原已开放题数',d.existing);
 }
 if(event.action==='course.dispatch-mode')add('任务开放方式',d.mode==='instruction'?'教师按职责下达指令':'自动开放当前环节');
 if(event.action==='course.feedback-mode')add('解析开放方式',d.mode==='after_submit'?'本人提交后开放（讲解练习）':'课程结束后开放（考核）');
 if(event.action==='course.confirmation-mode')add('课前确认方式',d.mode==='required'?'学生确认后教师开放第一环节':'开课后直接进入任务');
 if(event.action==='course.confirm'){add('确认时小组',d.groupName);add('确认时职责',(d.roles||[]).join('、')||'全员任务');add('确认时组织版本',d.organizationVersion);add('确认时案例',d.caseName);add('任务概要',(d.stages||[]).map(s=>`${s.title}：${s.tasks}项`).join('\n'));}
 if(event.action==='course.confirmation-open'){add('确认学生数',d.students);add('组织版本',d.organizationVersion);}
 if(['course.archive','course.restore'].includes(event.action)){add('课程名称',d.name);add('当时课程状态',d.status);add('当时环节',d.stageIndex+1);add('回收版本',d.version);}
 if(event.action==='course.groups'){add('小组数',d.groups);add('学生数',d.students);}
 if(event.action==='course.create'){add('冻结案例',course.definition.name);add('冻结案例版本',d.templateVersion);}
 if(event.action==='course.organization'){
  add('组织版本',d.version);
  for(const node of d.nodes||[])add(node.name,`${node.kind==='expert'?'专家组':'职责组'}；职责：${(node.duties||[]).join('、')||'无'}；成员：${(node.members||[]).map(person).join('、')||'未配置'}`);
 }
 return fields;
}
module.exports={actionNames,auditFields};
