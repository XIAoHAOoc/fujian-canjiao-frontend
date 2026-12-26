const assert = require('node:assert/strict');
const { test } = require('node:test');
const { register, practiceStatus, validateReview } = require('./case-practice.cjs');
const { practiceTemplate, publicTemplate, emptyGuided, normalizeGuided, missingGuided, objectiveResults } = require('./case-practice-templates.cjs');
const check = (condition,message,status=400) => { if(!condition) throw Object.assign(new Error(message),{status}); };
const template = practiceTemplate('public-luming-tailings-2020');

test('版本化实训模板：仅返回公开题面，验证题型和必填项，客观题判读独立于教师评分',()=>{
  assert.equal(practiceTemplate('scet-case-1').kind,'harbor');
  assert.equal(practiceTemplate('__proto__'),null);
  assert.equal(practiceTemplate('other'),null);
  assert.ok(publicTemplate(template).questions.every(q=>!Object.hasOwn(q,'correct')));
  const response=emptyGuided(template);
  assert.equal(missingGuided(template,response).length,4);
  assert.throws(()=>normalizeGuided(template,{...response,templateVersion:2},check),/版本/);
  assert.throws(()=>normalizeGuided(template,{...response,answers:{medium:['invalid']}},check),/选项/);
  assert.throws(()=>normalizeGuided(template,{...response,answers:{evidence:['time','time']}},check),/选项/);
  assert.throws(()=>normalizeGuided(template,{...response,answers:{medium:['water','noise']}},check),/选项/);
  assert.throws(()=>normalizeGuided(template,{...response,answers:{basis:'x'.repeat(1201)}},check),/过长/);
  assert.throws(()=>normalizeGuided(template,{...response,answers:{unexpected:'x'}},check),/未知题目/);
  const filled={...response,answers:{medium:['water'],evidence:['location','unit','time'],basis:'资料依据',limits:'课堂局限'}};
  const normalized=normalizeGuided(template,filled,check);
  assert.deepEqual(normalized.answers.evidence,['time','unit','location']);
  assert.deepEqual(missingGuided(template,normalized),[]);
  assert.deepEqual(objectiveResults(template,normalized),[{id:'medium',correct:true},{id:'evidence',correct:true}]);
  assert.equal(objectiveResults(template,{...normalized,answers:{...normalized.answers,evidence:['unit']}})[1].correct,false);
});

test('评阅校验、旧版数据兼容及状态转换',()=>{
  const old={version:1,submitted_at:'2026-12-26'};
  assert.equal(practiceStatus(null,null),'draft');
  assert.equal(practiceStatus(old,null),'submitted');
  const returned={action:'return',review_version:2};
  assert.equal(practiceStatus({...old,version:2},returned),'returned');
  assert.equal(practiceStatus({version:3,submitted_at:null},returned),'returned');
  assert.equal(practiceStatus({...old,version:4},returned),'submitted');
  assert.equal(practiceStatus({...old,version:5},{action:'grade',review_version:5}),'reviewed');
  assert.deepEqual(validateReview({action:'grade',version:1,score:88,feedback:'  依据充分  '},check),{action:'grade',score:88,feedback:'依据充分'});
  for(const input of [{action:'grade',score:101},{action:'grade',score:0.5},{action:'return',score:50},{action:'grade',score:'90'},{action:'grade',score:50,feedback:' '}])
    assert.throws(()=>validateReview({version:1,feedback:'修改建议',...input},check));
});

// Exercise the real registered route handlers using a small transactional fixture.
// SQL execution itself is covered by the MariaDB integration in test-case-learning.cjs.
test('通用实训：学生提交、教师退回、草稿隔离、重交、评分和版本冲突',async()=>{
  let item={id:6,version:1,builtin_source_key:'public-luming-tailings-2020'};
  const users={student:{id:'student',role:'student'},other:{id:'other',role:'student'},teacher:{id:'teacher',role:'teacher'}};
  const records=new Map(),reviews=new Map(),routes=new Map(),audits=[];
  const key=(uid,id,version)=>[uid,id,version].join('/');
  const clone = value=>value===undefined?undefined:structuredClone(value);
  async function one(_db,sql,args){
    if(sql.includes('FROM operation_case\n'))return clone(Number(args[0])===item.id?item:undefined);
    if(sql.includes('FROM teaching_user'))return users[args[0]];
    if(sql.includes('SELECT case_version FROM'))return [...records.values()].filter(r=>r.user_id===args[0]&&r.case_id===args[1]).sort((a,b)=>b.case_version-a.case_version)[0];
    if(sql.includes('FROM operation_case_practice_review'))return clone(reviews.get(key(...args))?.at(-1));
    if(sql.includes('FROM operation_case_practice'))return clone(records.get(key(...args)));
    throw new Error('Unhandled read '+sql);
  }
  async function rows(_db,sql,args){
    if(sql.includes('INSERT INTO operation_case_practice_review')){
      const [user_id,case_id,case_version,review_version,reviewer_id,action,score,feedback,submitted_response_json]=args;
      const k=key(user_id,case_id,case_version),line={user_id,case_id,case_version,review_version,reviewer_id,action,score,feedback,submitted_response_json,reviewed_at:'2026-12-26'};
      reviews.set(k,[...(reviews.get(k)||[]),line]);return;
    }
    if(sql.includes('INSERT INTO operation_case_practice(')){
      const [user_id,case_id,case_version,response_json,submit]=args,k=key(user_id,case_id,case_version);
      records.set(k,{user_id,case_id,case_version,response_json,version:(records.get(k)?.version||0)+1,submitted_at:submit?'2026-12-26':null,updated_at:'2026-12-26'});return;
    }
    if(sql.includes('UPDATE operation_case_practice SET')){
      records.get(key(...args)).version++;return;
    }
    if(sql.includes('FROM operation_case_practice p JOIN')){
      return [...records.values()].filter(r=>r.case_id===args[0]).flatMap(r=>{
        const review=reviews.get(key(r.user_id,r.case_id,r.case_version))?.at(-1);
        return r.submitted_at||review?.action==='return'?[{...r,...review,username:r.user_id,display_name:r.user_id}]:[];
      });
    }
    throw new Error('Unhandled write '+sql);
  }
  const app={get:(path,fn)=>routes.set('GET '+path,fn),put:(path,fn)=>routes.set('PUT '+path,fn)};
  register(app,{pool:{},route:fn=>fn,tx:fn=>fn({}),rows,one,check,text:()=>{},parse:JSON.parse,teacher:u=>check(u.role==='teacher','需要教师权限',403),
    audit:async(...args)=>audits.push(args),excel:(_res,_name,_columns,data)=>data});
  const base='/local-api/ops/cases/:id/practice';
  const call=async(method,suffix,user,body,params={},query={})=>{let result;await routes.get(method+' '+base+suffix)({localUser:users[user],params:{id:'6',...params},body,query},{json:out=>{result=out;}});return result;};
  const draft=await call('GET','','student');
  assert.equal(draft.status,'draft');
  assert.equal(draft.template.kind,'guided');
  const full={templateVersion:1,answers:{medium:['water'],evidence:['time','unit'],basis:'第一次证据',limits:'仍需核实'}};
  await assert.rejects(call('PUT','','student',{...draft,submit:true}),/请先/);
  const submitted=await call('PUT','','student',{...draft,response:full,submit:true});
  assert.equal(submitted.status,'submitted');
  assert.equal((await call('PUT','','student',{...draft,response:full,submit:true})).version,submitted.version);
  assert.equal((await call('GET','','other')).status,'draft');
  await assert.rejects(call('GET','/submissions','student'),{status:403});
  const reviewPath='/submissions/:userId/:caseVersion/review',params={userId:'student',caseVersion:'1'};
  await assert.rejects(call('PUT',reviewPath,'student',{version:submitted.version,action:'grade',score:99,feedback:'x'},params),{status:403});
  await assert.rejects(call('PUT',reviewPath,'teacher',{version:999,action:'grade',score:99,feedback:'x'},params),{status:409});
  const returnInput={version:submitted.version,action:'return',score:null,feedback:'补充证据'};
  const returned=await call('PUT',reviewPath,'teacher',returnInput,params);
  assert.equal(returned.status,'returned');
  assert.equal((await call('PUT',reviewPath,'teacher',returnInput,params)).version,returned.version);
  assert.equal(audits.length,1);
  const nextAnswer={...full,answers:{...full.answers,basis:'学生未提交的私有修改'}};
  const edited=await call('PUT','','student',{...returned,response:nextAnswer,submit:false});
  assert.equal(edited.status,'returned');
  assert.equal(edited.submittedAt,null);
  assert.equal((await call('PUT','','student',{...returned,response:nextAnswer,submit:false})).version,edited.version);
  const list=await call('GET','/submissions','teacher');
  assert.equal(list[0].response.answers.basis,full.answers.basis);
  assert.equal(list[0].status,'returned');
  item.version=2;
  assert.equal((await call('GET','','student')).caseVersion,1);
  assert.equal((await call('GET','','student')).latestCaseVersion,2);
  const repeated=await call('PUT','','student',{...edited,submit:true});
  assert.equal(repeated.status,'submitted');
  const grade=await call('PUT',reviewPath,'teacher',{version:repeated.version,action:'grade',score:86,feedback:'已补充证据'},params);
  assert.equal(grade.status,'reviewed');
  assert.equal(grade.review.score,86);
  assert.equal((await call('GET','','student')).review.score,86);
  await assert.rejects(call('PUT','','student',{...grade,submit:false}),{status:409});
  assert.equal(reviews.get(key('student',6,1)).length,2);
  assert.equal(audits.length,2);
});
