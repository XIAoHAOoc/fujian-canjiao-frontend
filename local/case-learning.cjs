const {caseDisplay} = require('./case-display.cjs');

const statuses = {unstarted:'未开始', learning:'学习中', complete:'已完成'};
const practiceStatuses = {unsubmitted:'未提交', submitted:'待评阅', returned:'已退回', reviewed:'已评分'};
const formatter = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'medium'});
const learningTime = value => value ? formatter.format(new Date(value)) : '—';

// Use the learner's revision, including when an older edition has fewer steps.
function learningSummary(definition, progress) {
  const completed = new Set(progress?.completedActions);
  const stages = definition.stages.map(({name, actions}) => ({
    name, total: actions.length, read: actions.filter(action => completed.has(action.id)).length,
  }));
  const total = stages.reduce((sum, item) => sum + item.total, 0);
  const read = stages.reduce((sum, item) => sum + item.read, 0);
  const updatedAt = progress?.updatedAt ?? null;
  const status = total > 0 && read === total ? 'complete' : updatedAt ? 'learning' : 'unstarted';
  const stage = updatedAt && stages[progress.stage] ? progress.stage : null;
  const step = stage == null ? -1 : definition.stages[stage].actions.findIndex(a => a.id === progress.resumeActionId);
  return {
    read, total, status, updatedAt, stages,
    stage, step: step < 0 ? null : step,
    position: stage == null ? '' : `第${stage+1}幕 · ${stages[stage].name}${step < 0 ? '' : ' · 第'+(step+1)+'步'}`,
  };
}

function filterStudents(students, search = '', status = '', practiceStatus = '') {
  const keyword = search.trim().toLowerCase();
  return students.filter(row => (!status || row.status === status) &&
    (!practiceStatus || row.practice?.status === practiceStatus) &&
    (!keyword || [row.displayName, row.username].some(text => text.toLowerCase().includes(keyword))));
}

function progressSheet(caseName, students, stages, includePractice = false) {
  const columns = [
    ['caseName','案例名称',54], ['username','学生账号',20], ['displayName','学生姓名',18],
    ['version','学习版本',12], ['status','完成状态',14], ['read','已读动作',12], ['total','全部动作',12],
    ['position','最近位置',34], ['updated','最近保存（北京时间）',26],
    ...stages.map((item,i)=>['stage'+i, `第${i+1}幕 · ${item.name}`,22]),
    ...(includePractice ? [['practiceStatus','实训状态',14], ['practiceVersion','实训案例版本',16], ['practiceScore','实训成绩',14]] : []),
  ].map(([key,header,width])=>({key,header,width}));
  const data = students.map(row=>({
    caseName:caseDisplay(caseName), username:row.username, displayName:row.displayName,
    version:row.caseVersion ? 'v'+row.caseVersion : '—', status:statuses[row.status],
    read:row.read, total:row.total, position:row.position || '—',
    updated:learningTime(row.updatedAt),
    ...Object.fromEntries(row.stages.map((item,i)=>['stage'+i, item.read+' / '+item.total])),
    ...(includePractice ? {practiceStatus:practiceStatuses[row.practice.status], practiceVersion:row.practice.caseVersion == null ? '—' : 'v'+row.practice.caseVersion, practiceScore:row.practice.score} : {}),
  }));
  return {columns,data};
}

module.exports={learningSummary,filterStudents,progressSheet,statuses,practiceStatuses,learningTime};
