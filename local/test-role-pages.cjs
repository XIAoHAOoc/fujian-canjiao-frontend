const fs=require('fs'),ts=require('typescript'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
function load(file,browser){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,require:p=>p.startsWith('.')?load(path.resolve(path.dirname(file),p+'.ts'),browser):require(p),URL,URLSearchParams,window:browser,process:{env:{NEXT_PUBLIC_FJCJ_BASE_PATH:'/app'}}});return module.exports;}
assert.ok(fs.existsSync('next/components/local-operations/role-routes.ts'),'尚未实现师生独立页面路由');
const subs=load('next/components/local-operations/subsystems.ts'),r=load('next/components/local-operations/role-routes.ts');
assert.equal(r.audienceForRole('student'),'student');assert.equal(r.audienceForRole('teacher'),'teacher');assert.equal(r.audienceForRole('admin'),'teacher');
assert.notEqual(r.tokenKeyFor('teacher'),r.tokenKeyFor('student'));
assert.equal(subs.sections.length,2);
for(const audience of ['teacher','student']){
 const pathname=`/${audience}/[[...path]]`;
 assert.ok(r.parseRoleRoute(pathname,{path:['systems','spatial','student-diffusion']}).error);
 assert.ok(r.parseRoleRoute(pathname,{path:['systems','consultation','tracks']}).error);
 assert.equal(r.safeReturnTo(audience,`/${audience}/systems/consultation/history`),`/${audience}`);
 assert.equal(r.parseRoleRoute(pathname,{path:['systems','support','monitor-data']}).error,undefined);
 assert.equal(r.parseRoleRoute(pathname,{path:['systems','system','event-flow']}).moved,true);
 assert.equal(r.safeReturnTo(audience,`/${audience}/systems/system/event-flow`),`/${audience}`);
 for(const [oldPath,newPath] of [
  ['spatial','simulation/map'],['spatial/map','simulation/map'],['spatial/models','simulation/models'],
  ['support','simulation'],...['isolation','response-start','records','resources','plans','monitor-data','boat-platform','case-learning-progress'].map(k=>['support/'+k,'simulation/'+k]),
  ['practical','simulation/records'],['practical/records','simulation/records']
 ]){
  assert.equal(r.parseRoleRoute(pathname,{path:['systems',...oldPath.split('/')]}).moved,true);
  assert.equal(r.safeReturnTo(audience,`/${audience}/systems/${oldPath}?event=e1&kind=chemical`),`/${audience}/systems/${newPath}?event=e1&kind=chemical`);
 }
}
assert.ok(r.parseRoleRoute('/local-teaching',{module:'student-diffusion'}).error);
assert.equal(r.parseRoleRoute('/local-teaching',{module:'event-flow',subsystem:'system'}).module,'portal');
assert.equal(r.parseRoleRoute('/local-teaching',{module:'records',subsystem:'practical'}).subsystem,'simulation');
assert.equal(r.parseRoleRoute('/local-teaching',{module:'subsystem',subsystem:'spatial'}).module,'map');
for(const aud of ['teacher','student'])for(const group of subs.sections){
 const home=r.roleHref(aud,{module:'subsystem',subsystem:group.id});assert.equal(home,`/${aud}/systems/${group.id}`);
 for(const [module] of group.items){const parsed=r.parseRoleRoute(`/${aud}/[[...path]]`,{path:['systems',group.id,module],module:'portal',subsystem:'wrong',course:'c1'});assert.equal(parsed.module,module);assert.equal(parsed.subsystem,group.id);assert.equal(parsed.error,undefined);}
}
assert.equal(r.parseRoleRoute('/teacher/[[...path]]',{path:['login']}).login,true);
assert.equal(r.parseRoleRoute('/student/[[...path]]',{path:['systems','spatial','templates']}).error,'功能不属于此子系统');
assert.ok(r.parseRoleRoute('/teacher/[[...path]]',{path:['systems','unknown']}).error);
assert.ok(r.parseRoleRoute('/teacher/[[...path]]',{path:['systems','practical','models','unexpected']}).error);
let q={module:'models',subsystem:'practical',modelTab:'aftox-native',form:'f1',event:'e1',returnModule:'map',returnForm:'old',returnSubsystem:'spatial'};
let href=r.roleHref('student',q);assert.match(href,/^\/student\/systems\/simulation\/models\?/);for(const [k,v]of Object.entries(q).filter(([k])=>!['module','subsystem','returnSubsystem'].includes(k)))assert.ok(href.includes(`${k}=${v}`));
assert.equal(new URLSearchParams(href.split('?')[1]).get('returnSubsystem'),'simulation');
assert.equal(r.safeReturnTo('student','https://evil.test/student'),'/student');assert.equal(r.safeReturnTo('student','//evil.test/student'),'/student');assert.equal(r.safeReturnTo('student','/teacher'),'/student');
assert.equal(r.safeReturnTo('student',href),href);assert.equal(r.safeReturnTo('teacher','/teacher/login'),'/teacher');
assert.ok(!r.roleHref('teacher',{module:'map',returnModule:'https://evil.test',returnSubsystem:'evil',path:['login']}).includes('evil'));
assert.equal(subs.pageAllowed({role:'student'},'templates'),false);assert.equal(subs.pageAllowed({role:'student'},'system'),false);assert.equal(subs.pageAllowed({role:'student'},'models'),true);
console.log('PASS 合并后子系统地址、旧地址兼容、工具深链及师生可见性');
const {loginAudienceAllowed}=require('./login-audience.cjs');
for(const role of ['teacher','admin','student']){assert.equal(loginAudienceAllowed(role,undefined),true);assert.equal(loginAudienceAllowed(role,'student'),role==='student');assert.equal(loginAudienceAllowed(role,'teacher'),role!=='student');assert.equal(loginAudienceAllowed(role,'admin'),false);}
console.log('PASS 教师/管理员与学生登录边界、旧登录兼容及未知端拒绝');

const switched=r.switchAudienceReturn('student',{next:'/teacher/systems/spatial/models?event=e1&modelTab=aftox-native&returnForm=f1&returnModule=map'});
assert.equal(switched,'/student/systems/simulation/models?event=e1&modelTab=aftox-native&returnForm=f1&returnModule=map');
assert.equal(r.switchAudienceReturn('student',{next:'https://evil.test/teacher'}),'/student');
console.log('PASS 切换登录身份保留合法功能深链及工具上下文，拒绝外部回跳');

// Growth is a local student-only projection, inheriting both the case page and
// its existing GET permission. It never grants a new server permission.
const growthModule='student-growth';
const simulation=subs.sections.find(group=>group.id==='simulation');
const restricted=(pages,menus,apis=[],apiRoutes=[])=>({role:'student',access:{restricted:true,pages,menus,apis,apiRoutes}});
const hasGrowth=user=>subs.visibleItems(simulation,user.role,user.access).some(([key])=>key===growthModule);
const allowed=restricted(['cases'],['cases'],['cases.read']);
assert.equal(r.roleHref('student',{module:growthModule}),'/student/systems/simulation/student-growth');
assert.equal(r.parseRoleRoute('/student/[[...path]]',{path:['systems','simulation',growthModule]}).module,growthModule);
assert.equal(r.safeReturnTo('student','/student/systems/simulation/student-growth'),'/student/systems/simulation/student-growth');
assert.equal(subs.lightModules.includes(growthModule),true);
assert.equal(subs.pageAllowed(allowed,growthModule),true);
assert.equal(hasGrowth(allowed),true);
assert.equal(subs.pageAllowed(restricted(['cases'],['cases'],[],[{scope:'cases.read',method:'GET',path:'/ops/cases'}]),growthModule),true);
for(const denied of [restricted([],['cases'],['cases.read']),restricted(['cases'],['cases'],[]),
 restricted(['cases'],['cases'],[],[{scope:'cases.read',method:'GET',path:'/ops/cases/:id'}]),
 restricted(['cases'],['cases'],[],[{scope:'cases.read',method:'POST',path:'/ops/cases'}]),
 {role:'teacher'},{role:'admin'}]){
 assert.equal(subs.pageAllowed(denied,growthModule),false);
 assert.equal(hasGrowth(denied),false);
}
assert.equal(hasGrowth(restricted(['cases'],[],['cases.read'])),false);
console.log('PASS 学生成长中心独立路由、菜单及案例读取权限继承，教师和管理员无入口');
