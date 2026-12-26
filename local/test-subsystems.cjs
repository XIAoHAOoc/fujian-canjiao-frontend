const fs=require('fs'),ts=require('typescript'),vm=require('vm'),assert=require('assert/strict');
const file='next/components/local-operations/subsystems.ts';
assert.ok(fs.existsSync(file),'须提供子系统定义');
const ctx={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,ctx);
const {sections,visibleItems,resolveSubsystem,navigateSubsystem}=ctx.exports;
assert.deepEqual(Array.from(sections,x=>x.id),['simulation','system']);
const retired = ['teaching','roles','process','tasks','workbook','event-flow'];
for(const group of sections){
 assert.ok(group.goal);
 for(const role of ['admin','teacher','student']){
  const items=visibleItems(group,role);
  assert.ok(items.every(([module])=>!retired.includes(module)));
  if(role!=='admin'&&group.id==='system')assert.equal(items.length,0);
  else assert.ok(items.length>0,`${group.id}/${role}`);
 }
}
for(const role of ['teacher','student','admin']){
 const expected=['cases','map','models','isolation','response-start','boat-platform','records'];
 if(role!=='student')expected.push('case-learning-progress');
 assert.deepEqual(Array.from(visibleItems(sections[0],role),item=>item[0]),expected);
 assert.deepEqual(Array.from(visibleItems(sections[1],role),item=>item[0]),role==='admin'?['system']:[]);
}
assert.equal(resolveSubsystem('lessons').id,'simulation');
assert.equal(resolveSubsystem('plans').id,'simulation');
assert.equal(resolveSubsystem('resources').id,'simulation');
assert.equal(resolveSubsystem('monitor-data').id,'simulation');
assert.deepEqual(Array.from(visibleItems(sections[1],'admin'),item=>item[0]),['system']);
assert.equal(resolveSubsystem('templates','simulation'),undefined);
assert.equal(resolveSubsystem('subsystem','support').id,'simulation');
assert.equal(resolveSubsystem('subsystem','unknown').id,'simulation');
assert.equal(resolveSubsystem('portal','support'),undefined);
assert.equal(resolveSubsystem('workbook','consultation'),undefined);
let next=navigateSubsystem({module:'cases',subsystem:'simulation',lesson:'recognition',attempt:'old',course:'old'},'subsystem',{subsystem:'practical'});
assert.deepEqual(Object.keys(next).sort(),['module','subsystem']);assert.equal(next.subsystem,'simulation');
next=navigateSubsystem({module:'roles',subsystem:'practical',course:'real-course'},'process',{});
assert.equal(next.course,undefined);assert.equal(next.subsystem,undefined);
next=navigateSubsystem({module:'roles',subsystem:'practical',course:'real-course'},'teaching',{});assert.equal(next.course,undefined);
next=navigateSubsystem({module:'roles',subsystem:'practical',course:'real-course'},'cases',{});assert.equal(next.subsystem,'simulation');assert.equal(next.course,undefined);
next=navigateSubsystem({module:'portal'},'system',{});assert.equal(next.subsystem,'system');
next=navigateSubsystem({module:'plans',subsystem:'support',lesson:'planning',attempt:'mine',returnSubsystem:'support'},'map',{});assert.equal(next.subsystem,'simulation');assert.equal(next.attempt,'mine');
assert.equal(next.returnSubsystem,'simulation');
const back=navigateSubsystem(next,'plans',{returnSubsystem:''});assert.equal(back.subsystem,'simulation');assert.equal(back.returnSubsystem,undefined);
const list=navigateSubsystem(back,'plans',{lesson:'',attempt:''});assert.equal(list.lesson,undefined);assert.equal(list.attempt,undefined);
next=navigateSubsystem(next,'portal',{});assert.equal(next.attempt,undefined);assert.equal(next.subsystem,undefined);
console.log('PASS 合并后的子系统、师生菜单、停用入口与上下文隔离');
const modelTool=navigateSubsystem({module:'diffusion-phases',form:'practice'},'models',{modelTab:'aftox-native',returnForm:'practice',returnModule:'diffusion-phases'});
assert.equal(modelTool.modelTab,'aftox-native');assert.equal(modelTool.returnForm,'practice');
const returnPractice=navigateSubsystem(modelTool,'diffusion-phases',{form:'practice',returnForm:'',returnModule:''});
assert.equal(returnPractice.form,'practice');assert.equal(returnPractice.modelTab,undefined);assert.equal(returnPractice.returnForm,undefined);
const {pageAllowed,apiAllowed,subsystemAllowed}=ctx.exports;
assert.equal(pageAllowed({role:'admin'},'event-flow'),false);
assert.equal(pageAllowed({role:'teacher'},'event-flow'),false);
const restricted={restricted:true,pages:['cases','info'],menus:['cases'],apis:['cases.read']},student={role:'student',access:restricted};
assert.equal(pageAllowed(student,'info'),true);assert.equal(pageAllowed(student,'teaching'),false);assert.equal(apiAllowed(student,'cases.write'),false);assert.equal(apiAllowed(student,'cases.read'),true);
assert.deepEqual(Array.from(visibleItems(sections[0],'student',restricted),x=>x[0]),['cases']);assert.equal(subsystemAllowed(sections[0],student),true);assert.equal(subsystemAllowed(sections[1],student),false);
assert.equal(pageAllowed({role:'admin',access:restricted},'system'),true);assert.equal(apiAllowed({role:'admin',access:restricted},'events.write'),true);
assert.equal(subsystemAllowed(sections[1],{role:'student',access:{...restricted,pages:[],menus:[],apis:[]}}),false);
console.log('PASS 自定义页面与菜单分离、子系统可见性、API读写标志和管理员管理入口保留');
const precise={
 role:'teacher',access:{restricted:true,apis:[],apiRoutes:[
  {scope:'monitoring.write',method:'POST',path:'/ops/measurements/:id/review'},
  {scope:'reports.read',method:'GET',path:'/ops/reports/:id/export.docx'}
 ]}
};
assert.equal(apiAllowed(precise,'monitoring.write'),true);
assert.equal(apiAllowed(precise,'monitoring.write','POST','/ops/measurements/test-id/review'),true);
assert.equal(apiAllowed(precise,'monitoring.write','POST','/ops/measurements/test-id/review/?x=1'),true);
assert.equal(apiAllowed(precise,'monitoring.write','PUT','/ops/measurements/test-id'),false);
assert.equal(apiAllowed(precise,'monitoring.write','POST','/ops/events/test-id/measurements/withdraw'),false);
assert.equal(apiAllowed(precise,'monitoring.write','GET','/ops/measurements/test-id/review'),false);
assert.equal(apiAllowed(precise,'reports.read','GET','/ops/reports/r1/export.docx'),true);
assert.equal(apiAllowed(precise,'reports.read','HEAD','/ops/reports/r1/export.docx'),true);
assert.equal(apiAllowed(precise,'reports.read','GET','/ops/reports/r1/exportXdocx'),false);
assert.equal(apiAllowed(precise,'reports.read','GET','/ops/reports/r1/export'),false);
assert.equal(apiAllowed({role:'student',access:{restricted:true,apis:['monitoring.write']}},'monitoring.write','PUT','/ops/measurements/id'),true);
console.log('PASS 操作按钮按方法和模板路径区分、动态编号/查询/尾斜线、文件扩展名转义与原功能组兼容');
