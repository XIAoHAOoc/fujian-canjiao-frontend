const {test}=require('node:test');
const assert=require('node:assert/strict');
const {practiceMetadata,practiceSummary,learningOverview}=require('./case-learning-analytics.cjs');
const {filterStudents,progressSheet}=require('./case-learning.cjs');

const submission={case_version:2,version:1,submitted_at:'2026-12-26'};
const returned={...submission,version:2,review_version:2,action:'return',score:null};
const grade=score=>({...submission,version:2,review_version:2,action:'grade',score});

test('实训摘要只公开已提交记录的状态、案例版本和当前有效评分',()=>{
  const unsubmitted={status:'unsubmitted',caseVersion:null,score:null};
  assert.deepEqual(practiceSummary(undefined),unsubmitted);
  assert.deepEqual(practiceSummary({...submission,submitted_at:null,response_json:'private'}),unsubmitted);
  assert.deepEqual(practiceSummary(submission),{status:'submitted',caseVersion:2,score:null});
  assert.deepEqual(practiceSummary(returned),{status:'returned',caseVersion:2,score:null});
  assert.deepEqual(practiceSummary({...returned,version:3,submitted_at:null,response_json:'private amendment'}),{status:'returned',caseVersion:2,score:null});
  assert.deepEqual(practiceSummary({...returned,version:4,submitted_at:'2026-12-27'}),{status:'submitted',caseVersion:2,score:null});
  assert.deepEqual(practiceSummary({...grade(0),response_json:'private',submitted_response_json:'submission',feedback:'feedback'}),{status:'reviewed',caseVersion:2,score:0});
  assert.equal(practiceSummary(grade(101)).score,null);
  assert.equal(practiceSummary({...grade(85),version:3}).score,null);
});

test('实训统计查询按启用学生与最新案例版本去重，不读取作答或反馈',async()=>{
  const pool={};
  const result=await practiceMetadata(pool,async(db,sql,args)=>{
    assert.equal(db,pool);
    assert.deepEqual(args,[9]);
    assert.match(sql,/u\.role='student' AND u\.active=1/);
    assert.match(sql,/MAX\(v\.case_version\)/);
    assert.match(sql,/MAX\(h\.review_version\)/);
    assert.doesNotMatch(sql,/response_json|feedback|SELECT\s+\*/i);
    return [{...submission,user_id:'a'}];
  },9);
  assert.equal(result.length,1);
});

test('全体阅读和实训独立统计：零分有效、边界分数归类、退回计入提交但不计成绩',()=>{
  const reviewed=[0,59,60,79,80,89,90,100].map(score=>({status:'complete',practice:practiceSummary(grade(score))}));
  const students=[...reviewed,
    {status:'learning',practice:practiceSummary(submission)},
    {status:'unstarted',practice:practiceSummary(returned)},
    {status:'unstarted',practice:practiceSummary(undefined)}];
  const overview=learningOverview(students,true);
  assert.deepEqual(overview.reading,{complete:8,learning:1,unstarted:2});
  assert.equal(overview.readingCompletion,73);
  assert.deepEqual(overview.practice.counts,{unsubmitted:1,submitted:1,returned:1,reviewed:8});
  assert.equal(overview.practice.submissionRate,91);
  assert.equal(overview.practice.graded,8);
  assert.equal(overview.practice.averageScore,69.6);
  assert.deepEqual(overview.practice.bands.map(b=>b.count),[2,2,2,2]);
  const empty=learningOverview([],true);
  assert.equal(empty.readingCompletion,null);
  assert.equal(empty.practice.submissionRate,null);
  assert.equal(empty.practice.averageScore,null);
  assert.equal(empty.practice.graded,0);
  const noGrades=learningOverview([students.at(-1)],true);
  assert.equal(noGrades.practice.submissionRate,0);
  assert.equal(noGrades.practice.averageScore,null);
  assert.equal(learningOverview(students,false).practice,undefined);
});

test('阅读状态、实训状态与姓名组合筛选；导出延续原阅读列，只附加授权的实训摘要',()=>{
  const base={read:1,total:2,caseVersion:1,stages:[{name:'第一幕',read:1,total:2}],position:'',updatedAt:null,status:'learning'};
  const students=[
    {...base,username:'Alice',displayName:'甲同学',practice:practiceSummary(grade(0))},
    {...base,username:'Bob',displayName:'乙同学',practice:practiceSummary(returned)},
    {...base,username:'Charlie',displayName:'甲同学',status:'complete',practice:practiceSummary(grade(90))},
  ];
  const filtered=filterStudents(students,'甲','learning','reviewed');
  assert.deepEqual(filtered.map(s=>s.username),['Alice']);
  assert.equal(filterStudents(students,'bob','','reviewed').length,0);
  assert.equal(filterStudents(students,'','','returned')[0].username,'Bob');
  const plain=progressSheet('教学案例',filtered,base.stages);
  const combined=progressSheet('教学案例',filtered,base.stages,true);
  assert.deepEqual(combined.columns.slice(0,plain.columns.length),plain.columns);
  assert.equal(combined.data[0].practiceStatus,'已评分');
  assert.equal(combined.data[0].practiceVersion,'v2');
  assert.equal(combined.data[0].practiceScore,0);
  assert.equal(progressSheet('教学案例',[students[1]],base.stages,true).data[0].practiceScore,null);
  assert.ok(!Object.hasOwn(plain.data[0],'practiceScore'));
});

// Node 22 releases without the built-in SQLite module can still run the pure tests above.
// This executes the real metadata SQL against a relational fixture; it is not a substitute for MariaDB integration.
let DatabaseSync;
try { ({DatabaseSync}=require('node:sqlite')); } catch {}
test('关系型数据库夹具：仅查询当前案例、启用学生、最新实训及最新评阅', {skip: !DatabaseSync}, async()=>{
  const db=new DatabaseSync(':memory:');
  try {
    db.exec(`
      CREATE TABLE teaching_user(id TEXT PRIMARY KEY,role TEXT,active INTEGER);
      CREATE TABLE operation_case_practice(user_id TEXT,case_id INTEGER,case_version INTEGER,version INTEGER,submitted_at TEXT,response_json TEXT,
        PRIMARY KEY(user_id,case_id,case_version));
      CREATE TABLE operation_case_practice_review(user_id TEXT,case_id INTEGER,case_version INTEGER,review_version INTEGER,action TEXT,score INTEGER,submitted_response_json TEXT,
        PRIMARY KEY(user_id,case_id,case_version,review_version));
      INSERT INTO teaching_user VALUES ('a','student',1),('b','student',1),('c','student',0),('d','teacher',1),('e','student',1);
      INSERT INTO operation_case_practice VALUES
        ('a',9,1,2,'2026-12-25','historical'),('a',9,2,1,NULL,'private draft'),
        ('b',9,2,5,NULL,'private amendment'),('c',9,2,1,'2026-12-25','disabled'),('d',9,2,1,'2026-12-25','teacher'),
        ('e',8,1,1,'2026-12-25','other case'),('e',9,1,2,'2026-12-25','completed');
      INSERT INTO operation_case_practice_review VALUES
        ('a',9,1,2,'grade',85,'historical'),('b',9,2,2,'return',NULL,'old'),('b',9,2,4,'return',NULL,'submitted'),
        ('e',9,1,2,'grade',0,'completed');
    `);
    const metadata=await practiceMetadata(db,async(connection,sql,args)=>connection.prepare(sql).all(...args),9);
    const byId=Object.fromEntries(metadata.map(row=>[row.user_id,practiceSummary(row)]));
    assert.deepEqual(byId,{
      a:{status:'unsubmitted',caseVersion:null,score:null},
      b:{status:'returned',caseVersion:2,score:null},
      e:{status:'reviewed',caseVersion:1,score:0},
    });
    assert.equal(metadata.length,3);
    assert.ok(metadata.every(row=>!Object.hasOwn(row,'response_json')&&!Object.hasOwn(row,'submitted_response_json')));
  } finally {db.close();}
});
