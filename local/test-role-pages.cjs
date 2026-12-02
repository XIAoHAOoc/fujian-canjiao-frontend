const fs=require('fs'),ts=require('typescript'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
function load(file,browser){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,require:p=>p.startsWith('.')?load(path.resolve(path.dirname(file),p+'.ts'),browser):require(p),URL,URLSearchParams,window:browser,process:{env:{NEXT_PUBLIC_FJCJ_BASE_PATH:'/app'}}});return module.exports;}
assert.ok(fs.existsSync('next/components/local-operations/role-routes.ts'),'尚未实现师生独立页面路由');
const subs=load('next/components/local-operations/subsystems.ts'),r=load('next/components/local-operations/role-routes.ts');
assert.equal(r.audienceForRole('student'),'student');assert.equal(r.audienceForRole('teacher'),'teacher');assert.equal(r.audienceForRole('admin'),'teacher');
assert.notEqual(r.tokenKeyFor('teacher'),r.tokenKeyFor('student'));
for(const aud of ['teacher','student'])for(const group of subs.sections){
 const home=r.roleHref(aud,{module:'subsystem',subsystem:group.id});assert.equal(home,`/${aud}/systems/${group.id}`);
 for(const [module] of group.items){const parsed=r.parseRoleRoute(`/${aud}/[[...path]]`,{path:['systems',group.id,module],module:'portal',subsystem:'wrong',course:'c1'});assert.equal(parsed.module,module);assert.equal(parsed.subsystem,group.id);assert.equal(parsed.error,undefined);}
}
assert.equal(r.parseRoleRoute('/teacher/[[...path]]',{path:['login']}).login,true);
assert.equal(r.parseRoleRoute('/student/[[...path]]',{path:['systems','spatial','templates']}).error,'功能不属于此子系统');
assert.ok(r.parseRoleRoute('/teacher/[[...path]]',{path:['systems','unknown']}).error);
assert.ok(r.parseRoleRoute('/teacher/[[...path]]',{path:['systems','practical','models','unexpected']}).error);
let q={module:'models',subsystem:'practical',modelTab:'aftox-native',form:'f1',event:'e1',returnModule:'map',returnForm:'old',returnSubsystem:'spatial'};
let href=r.roleHref('student',q);assert.match(href,/^\/student\/systems\/spatial\/models\?/);for(const [k,v]of Object.entries(q).filter(([k])=>!['module','subsystem'].includes(k)))assert.ok(href.includes(`${k}=${v}`));
assert.equal(r.safeReturnTo('student','https://evil.test/student'),'/student');assert.equal(r.safeReturnTo('student','//evil.test/student'),'/student');assert.equal(r.safeReturnTo('student','/teacher'),'/student');
assert.equal(r.safeReturnTo('student',href),href);assert.equal(r.safeReturnTo('teacher','/teacher/login'),'/teacher');
assert.ok(!r.roleHref('teacher',{module:'map',returnModule:'https://evil.test',returnSubsystem:'evil',path:['login']}).includes('evil'));
assert.equal(subs.pageAllowed({role:'student'},'templates'),false);assert.equal(subs.pageAllowed({role:'student'},'system'),false);assert.equal(subs.pageAllowed({role:'student'},'models'),true);
console.log('PASS 六系统独立功能地址、路径优先级、非法路径拒绝、工具深链与内部回跳、师生可见性');
const {loginAudienceAllowed}=require('./login-audience.cjs');
for(const role of ['teacher','admin','student']){assert.equal(loginAudienceAllowed(role,undefined),true);assert.equal(loginAudienceAllowed(role,'student'),role==='student');assert.equal(loginAudienceAllowed(role,'teacher'),role!=='student');assert.equal(loginAudienceAllowed(role,'admin'),false);}
console.log('PASS 教师/管理员与学生登录边界、旧登录兼容及未知端拒绝');

const switched=r.switchAudienceReturn('student',{next:'/teacher/systems/spatial/models?event=e1&modelTab=aftox-native&returnForm=f1&returnModule=map'});
assert.equal(switched,'/student/systems/spatial/models?event=e1&modelTab=aftox-native&returnForm=f1&returnModule=map');
assert.equal(r.switchAudienceReturn('student',{next:'https://evil.test/teacher'}),'/student');
console.log('PASS 切换登录身份保留合法功能深链及工具上下文，拒绝外部回跳');

const origin='http://127.0.0.1:8080';
const target=r.roleHref('student',{module:'student-diffusion',event:'e1',experiment:'p2'});
const pathToLab='/app'+target;
const labContext={event:'e1',experiment:'p2'};
function checkLabReturn(openerUrl,canClose,expected,openerClosed=false){
  const actions=[];
  const browser={
    location:{origin},closed:false,
    opener:openerUrl===null?null:{
      closed:openerClosed,
      get location(){
        if(openerUrl==='inaccessible')throw new Error('Cross-origin opener');
        return {href:openerUrl};
      },
      focus(){actions.push('focus');}
    },
    close(){actions.push('close');browser.closed=canClose;},
    setTimeout(callback){callback();}
  };
  const routes=load('next/components/local-operations/role-routes.ts',browser);
  routes.returnToStudentLab(labContext,()=>actions.push('navigate'));
  assert.deepEqual(actions,expected);
}
checkLabReturn(origin+pathToLab,true,['focus','close']);
checkLabReturn(origin+pathToLab,false,['focus','close','navigate']);
checkLabReturn(origin+pathToLab,true,['navigate'],true);
checkLabReturn(origin+pathToLab.replace('experiment=p2','experiment=p3'),true,['navigate']);
checkLabReturn(origin+pathToLab.replace('event=e1','event=e2'),true,['navigate']);
checkLabReturn(origin+pathToLab.replace('/student/','/teacher/'),true,['navigate']);
checkLabReturn('http://other.test'+pathToLab,true,['navigate']);
checkLabReturn('inaccessible',true,['navigate']);
checkLabReturn(null,true,['navigate']);
console.log('PASS 课堂资料返回原学生实验标签，保留同页回退并匹配来源、学生端、事件及实验');
