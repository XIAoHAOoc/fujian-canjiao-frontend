export type GuideStep = { title: string; detail: string; module: string; outcome: string };
export type Subsystem = { id: string; title: string; shortTitle: string; icon: string; goal: string; preparation: string; result: string; items: string[][]; hiddenMenuItems?: string[]; teacher: GuideStep[]; student: GuideStep[]; exercises: string[] };
export const sections: Subsystem[] = [
 {
  id:'simulation', title:'教学工具', shortTitle:'教学工具', icon:'almffzjx',
  goal:'结合案例、地图和扩散模型，学习应急响应与隔离疏散。',
  preparation:'从教学数据库查阅参考资料。卫星底图需要网络，可切换到离线坐标图。',
  result:'案例阅读记录、地图标注、扩散推演结果与疏散方案。',
  items:[
   ['cases','案例演示','almffzjx'],
   ['student-growth','专业学习档案','jxxxk'],
   ['lessons','内置课程','jxxxk'],
   ['case-organization','应急组织架构图','almffzjx'],
   ['map','环境应急一张图','yjglyss'],
   ['models','污染物扩散推演','wrwksty'],
   ['resources','应急资源调度','yjzydd'],
   ['isolation','应急隔离与疏散','yjglyss'],
   ['response-start','应急响应启动','yjxyqd'],
   ['plans','应急监测布点方案及数据集成','yjjcbdfajsjjc'],
   ['monitor-data','环境应急监测数据','yjjcbdfajsjjc'],
   ['boat-platform','无人船管理平台','yjjcbdfajsjjc'],
   ['records','教学数据库','jxxxk'],
   ['case-learning-progress','学生案例演示进度','almffzjx']
  ],
  hiddenMenuItems:['lessons','case-organization','resources','monitor-data','plans'], exercises:[],
  teacher:[
   {title:'选择案例',detail:'明确事故经过和本课重点。',module:'cases',outcome:'选定课堂案例'},
   {title:'推演污染扩散',detail:'在地图上分析污染物影响范围。',module:'models',outcome:'扩散推演结果'},
   {title:'组织应急演练',detail:'演示响应启动和隔离疏散。',module:'response-start',outcome:'应急处置要点'}
  ],
  student:[
   {title:'阅读案例',detail:'按环节观看演示，记录关键动作。',module:'cases',outcome:'事故时间线'},
   {title:'分析影响范围',detail:'在地图上查看事故位置和周边环境。',module:'map',outcome:'地图标注'},
   {title:'练习隔离疏散',detail:'结合影响范围绘制隔离与疏散区域。',module:'isolation',outcome:'疏散方案'}
  ]
 },
 {id:'system',title:'系统管理',shortTitle:'教学管理',icon:'yjxybhgl',goal:'管理本地账号、访问权限和操作审计。',preparation:'使用管理员账号进入。',result:'账号与权限管理、操作审计记录。',items:[['system','本地账号管理与操作审计','yjxybhgl']],exercises:[],teacher:[],student:[]}
];
export const moduleAliases: Record<string,string>={response:'events',history:'monitoring','manual-data':'monitoring',tracks:'monitoring',isolation:'manual','chemical-safety':'manual',warning:'manual',notification:'manual',grading:'manual','emergency-monitoring':'manual',disposal:'manual',termination:'manual','recovery-training':'manual','diffusion-phases':'manual',plans:'monitoring','monitor-data':'monitoring','monitor-reports':'reports'};
export const lightModules=['chemical-safety','risk-tools','portal','subsystem','info','student-growth','case-learning-progress','records','history','tracks','manual-data','system','warning','notification','grading','emergency-monitoring','disposal','termination','recovery-training','diffusion-phases','plans','reports','monitor-reports','isolation','boat-platform'];
const retiredPages=['teaching','roles','process','tasks','workbook','templates','event-flow'];
export function pageAllowed(user:any,key:string){if(key==='student-growth')return user.role==='student'&&pageAllowed(user,'cases')&&apiAllowed(user,'cases.read','GET','/ops/cases');if(key==='case-organization')key='cases';if(retiredPages.includes(key))return false;if(['overview','case-learning-progress'].includes(key)&&user.role==='student')return false;if(key==='system'&&user.role!=='admin')return false;return ['portal','subsystem','lessons'].includes(key)||user.role==='admin'||!user.access?.restricted||user.access.pages.includes(key);}
export function apiAllowed(user:any,key:string,method?:string,path?:string){
 if(user.role==='admin'||!user.access?.restricted||user.access.apis.includes(key))return true;
 return !!user.access.apiRoutes?.some(route=>{
  if(route.scope!==key)return false;
  if(!method||!path)return true;
  const verb=method.toUpperCase();
  if(route.method!==(verb==='HEAD'?'GET':verb))return false;
  const pattern=route.path.split(/(:[A-Za-z_]\w*)/).map(part=>
   part.startsWith(':')?'[^/]+':part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  ).join('');
  return new RegExp('^'+pattern+'/?$').test(path.split('?')[0]);
 });
}
export function visibleItems(group:Subsystem,role:string,access?:any){return group.items.filter(([key])=>!group.hiddenMenuItems?.includes(key)&&pageAllowed({role,access},key)&&(key==='lessons'||role==='admin'||!access?.restricted||access.menus.includes(key)||key==='student-growth'&&access.menus.includes('cases')));}
export function subsystemAllowed(group:Subsystem,user:any){return (group.id!=='system'||user.role!=='student')&&visibleItems(group,user.role,user.access).length>0;}
export function legacySubsystem(id?:string) {
 if(id==='spatial')return {id:'simulation',landing:'map',items:['map','models']};
 if(id==='support')return {id:'simulation',landing:'subsystem',items:['resources','isolation','response-start','plans','monitor-data','boat-platform','records','case-learning-progress']};
 if(id==='practical')return {id:'simulation',landing:'records',items:['records']};
}
export function resolveSubsystem(module:string,id?:string):Subsystem|undefined{
 if(module==='portal')return undefined;
 const chosen=sections.find(s=>s.id===(legacySubsystem(id)?.id||id));
 if(module==='subsystem')return chosen||sections[0];
 return (chosen?.items.some(i=>i[0]===module)?chosen:sections.find(s=>s.items.some(i=>i[0]===module)));
}
export function navigateSubsystem(current:Record<string,any>,module:string,extra:Record<string,string>={}){
 const next:Record<string,string>={module};
 if(module==='portal')return {...next,...extra};
 const group=resolveSubsystem(module,extra.subsystem||current.subsystem);
 if(group)next.subsystem=group.id;
 if(module!=='subsystem'){
  if(current.lesson)next.lesson=String(current.lesson);
  if(current.attempt)next.attempt=String(current.attempt);
  for(const key of ['returnForm','returnModule'])if(current[key])next[key]=String(current[key]);
  {
   const origin=legacySubsystem(current.returnSubsystem)?.id||current.returnSubsystem;
   if(sections.some(s=>s.id===origin))next.returnSubsystem=origin;
  }
 }
 const merged={...next,...extra};
 if(group)merged.subsystem=group.id;
 for(const key of Object.keys(merged))if(!merged[key])delete merged[key];
 return merged;
}

