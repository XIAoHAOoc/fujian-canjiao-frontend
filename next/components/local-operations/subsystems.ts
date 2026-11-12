export type GuideStep = { title: string; detail: string; module: string; outcome: string };
export type Subsystem = { id: string; title: string; shortTitle: string; icon: string; goal: string; preparation: string; result: string; items: string[][]; teacher: GuideStep[]; student: GuideStep[]; exercises: string[] };
export const sections: Subsystem[] = [
 { id:'simulation', title:'环境监测典型案例模拟仿真教学', shortTitle:'案例仿真教学子系统', icon:'almffzjx', goal:'用典型案例理解事故发展、处置动作与监测知识，将教师演示和学生自学连接起来。', preparation:'内置及教师发布的案例可直接学习；教师可在教学信息卡页面维护案例，正式作业需要课次码。', result:'案例阅读记录、处置要点与课后练习反馈。', items:[['cases','案例模拟仿真演示与教学','almffzjx'],['info','教学信息卡','jxxxk']], exercises:['recognition'],
 teacher:[{title:'选择本节案例',detail:'先浏览案例，确认本课要讲的事故和演示环节；明确学习目标。',module:'cases',outcome:'选定案例与课堂重点'},{title:'准备知识讲解',detail:'打开信息卡，挑选要讲解的污染物、危害和处置依据。',module:'info',outcome:'明确资料来源与讨论问题'},{title:'带领演示与讨论',detail:'按事故发展环节演示，暂停讨论关键动作；课后可布置练习并反馈。',module:'cases',outcome:'学生能说明动作及依据'}],
 student:[{title:'进入案例看过程',detail:'选择教师指定案例，按环节观看演示；有学习记录时继续上次位置。',module:'cases',outcome:'认识事故时间线'},{title:'查信息卡找依据',detail:'阅读污染物、危害和应急监测知识，区分事实与推测。',module:'info',outcome:'整理带来源的学习要点'},{title:'复盘关键动作',detail:'返回案例核对处置顺序，记录不理解的问题；正式作业从“本系统练习与反馈”领取。',module:'cases',outcome:'形成个人案例分析'}] },
 { id:'practical', title:'环境应急响应实操教学', shortTitle:'应急实操教学子系统', icon:'yjxybhgl', goal:'围绕课程组织学生分组、承担角色、完成环节任务，由教师评阅并推进课程。', preparation:'教师先配置教学案例、学生账号与评分规则，再建课分组。学生先加入教师分配的课程。', result:'分组角色、任务作答、过程记录与课程成绩。', items:[['teaching','教学课程创建','almffzjx'],['roles','角色分配与组织体系','yjxybhgl'],['process','应急响应闭环程序','yjxybhgl'],['tasks','任务管理与跟踪','yjxybhgl'],['events','事件管理与协作','yjxyqds'],['chemical-safety','化工安全分步实训','yjxybhgl'],['risk-tools','风险源项计算实验室','wrwksty'],['warning','监控预警','yjxyqds'],['notification','信息报告与通报','yjxyqds'],['grading','应急响应分级','yjxyqds'],['emergency-monitoring','应急监测分步实训','yjjcbdfajsjjc'],['disposal','应急处置','yjxyqds'],['termination','应急终止','yjxyqds'],['recovery-training','后期处置','yjxyqds'],['diffusion-phases','事故初中后期推演','wrwksty'],['response','应急开展','yjxyqds'],['models','污染物扩散推演','wrwksty'],['records','环境应急响应教学数据库','jxxxk'],['overview','本地业务总览','yjglyss']],exercises:['response'],
 teacher:[{title:'创建教学课程',detail:'选择已有教学案例，填写课程与班级；没有案例时先到系统管理配置环节、题目和评分标准。',module:'teaching',outcome:'建立有评分规则的课程'},{title:'分组与分配角色',detail:'进入组织图添加救援组、专家组，选择职责和学生并保存；也可选各组重复实训。核对职责覆盖后开始课程。',module:'roles',outcome:'每名学生知道自己的职责'},{title:'组织任务与评阅',detail:'查看当前环节任务，评阅开放题；达到提交和评分条件后推进环节，结课后导出成绩。',module:'process',outcome:'形成可查阅的课程结果'}],
 student:[{title:'找到我的课程',detail:'打开教师分配的课程；列表为空时请教师检查是否将你加入分组。',module:'teaching',outcome:'明确本次课程与任务'},{title:'查看小组和职责',detail:'在组织图或分组信息中查看本人角色，确认与同组成员的协作关系。',module:'roles',outcome:'明确个人分工'},{title:'完成本环节任务',detail:'进入当前环节按角色作答、提交结果；等待教师评分和开放下一环节。',module:'process',outcome:'获得作答记录与反馈'}] },
 { id:'spatial', title:'环境应急一张图教学', shortTitle:'一张图教学子系统', icon:'yjglyss', goal:'在同一地图中认识事故位置、监测点与资源，练习空间分析和标注。', preparation:'卫星底图需要网络；选择有权限的事件后才能保存对应标注。底图不可用可切换离线坐标图。',result:'点位与区域标注、测量结果及GeoJSON。',items:[['map','环境应急一张图','yjglyss']],exercises:['planning'],
 teacher:[{title:'准备教学地图',detail:'选择本次授权事件，检查已有监测点、资源和事件位置。',module:'map',outcome:'明确学生分析的空间范围'},{title:'演示空间工具',detail:'演示图层开关、测距、测面积和标注，解释坐标及单位。',module:'map',outcome:'学生掌握基本地图操作'},{title:'检查空间成果',detail:'在事件地图核对已保存标注和导出内容，并结合学生练习说明评阅。',module:'map',outcome:'核对标注与布设理由'}],
 student:[{title:'找到事故与图层',detail:'选择教师授权的事件，打开需要的监测点和资源图层。',module:'map',outcome:'定位本次任务区域'},{title:'测量与标注',detail:'用测距、测面积分析位置关系；有执行权限时绘制并保存标注。',module:'map',outcome:'记录坐标、距离和范围'},{title:'核对并整理结果',detail:'检查标注所属事件，导出需要的数据，回到练习记录布点理由。',module:'map',outcome:'形成空间分析依据'}] },
 { id:'consultation',title:'环境应急监测视频会商',shortTitle:'监测会商教学子系统',icon:'hjyjjcsphs',goal:'把监测趋势、历史数据、走航分析与会商讨论组织成一条课堂流程。',preparation:'先由教师在应急辅助中准备点位、数据和质控；会商需要授权事件及实际设备权限。',result:'数据分析依据、走航趋势与会商讨论结论。',items:[['monitoring','实时数据','yjjcbdfajsjjc'],['history','历史数据','yjjcbdfajsjjc'],['manual-data','手工填报','yjjcbdfajsjjc'],['tracks','走船分析','yjjcbdfajsjjc'],['video','本地视频会商','hjyjjcsphs']],exercises:['analysis'],
 teacher:[{title:'选定监测事件',detail:'查看质控通过的数据趋势，提出本节课的分析问题；没有数据先在应急辅助中准备。',module:'monitoring',outcome:'建立有数据依据的问题'},{title:'组织数据分析',detail:'利用历史筛选和走船分析，引导学生比较时间、位置和来源。',module:'history',outcome:'形成可核查的数据解释'},{title:'开展会商讨论',detail:'创建或进入会商室，按事件权限邀请成员；结合分析结果讨论并通过练习收集结论。',module:'video',outcome:'讨论结论与个人反馈'}],
 student:[{title:'看趋势与项目',detail:'选择授权事件，查看项目、监测值与参考限值，不把未通过质控数据当作有效结果。',module:'monitoring',outcome:'读懂曲线及单位'},{title:'查历史并比较',detail:'按来源、项目和时间筛选，必要时进入走船分析；说明异常和数据局限。',module:'history',outcome:'形成有依据的分析'},{title:'参与会商与反馈',detail:'使用教师提供的邀请码参与讨论；设备权限由本人授权。练习中记录结论与待确认问题。',module:'video',outcome:'整理分析与讨论结果'}] },
 {id:'support',title:'环境应急辅助',shortTitle:'应急辅助教学子系统',icon:'yjzydd',goal:'按“准备方案—采样质控—资源支持—报告归档”的业务链开展辅助实训。',preparation:'教师需分配事件和成员权限，准备监测方法、限值依据与资源资料。工具操作按原业务权限校验。',result:'布点方案、检测与质控记录、资源台账和报告。',items:[['resources','应急资源调度','yjzydd'],['isolation','应急隔离与疏散','yjglyss'],['plans','应急监测布点方案及数据集成','yjjcbdfajsjjc'],['monitor-data','环境应急监测数据','yjjcbdfajsjjc'],['monitor-reports','应急监测报告','sjbg'],['reports','事件报告','sjbg']],exercises:['planning','simulation','reporting'],
 teacher:[{title:'准备布点与任务',detail:'建立或核对监测点、方法、频次和限值，审核计划并分配执行成员。',module:'plans',outcome:'有依据的监测计划'},{title:'组织采样与质控',detail:'指导数据录入或导入，审核检测值与预警处置，必要时安排资源调度。',module:'monitor-data',outcome:'可用于分析的有效数据'},{title:'核对报告与证据',detail:'从事件或监测报告检查事实、任务及质控数据，指导学生提交、修改和归档。',module:'reports',outcome:'完成报告和处置闭环'}],
 student:[{title:'认识资源和范围',detail:'按教师指定位置查询资源，说明搜索半径与选择理由；调度库存需要事件负责人权限。',module:'resources',outcome:'形成资源选择方案'},{title:'完成授权数据任务',detail:'按已审核点位和方法录入或查阅数据；需要执行成员权限，质控由负责人审核。',module:'monitor-data',outcome:'记录采样与质控依据'},{title:'整理监测报告',detail:'查阅或编制有权限的监测报告，将实际数据、方法和结论对应；个人成果另存练习。',module:'monitor-reports',outcome:'形成报告与依据'}]},
 {id:'system',title:'系统管理',shortTitle:'教学管理子系统',icon:'yjxybhgl',goal:'为课堂准备教学案例、账号与权限，并查阅系统操作记录。',preparation:'教师负责自己的教学案例；账号管理与系统审计仅管理员开放。学生从其他五个子系统学习。',result:'教学案例版本、学生账号与权限准备。',items:[['event-flow','环境应急事件流程设置','yjxybhgl'],['templates','模拟仿真教学中心管理','almffzjx'],['system','本地账号管理与操作审计','yjxybhgl']],exercises:[],
 teacher:[{title:'配置教学案例',detail:'配置环节、题目、任务角色、答案或人工评分标准；已有课程使用冻结的案例版本。',module:'templates',outcome:'可用于建课的教学案例'},{title:'配置事件协作流程',detail:'如需事件办理实训，先选事件和执行成员，配置六步办理职责与验收要求；可在同一事件组建文字交流群。',module:'event-flow',outcome:'准备可执行的事件流程与协作范围'},{title:'检查课堂准备',detail:'核对案例是否有完整任务和评分要求，账号由管理员建立，再到应急实操创建课程。',module:'templates',outcome:'具备建课前提'}],student:[{title:'联系教师完成准备',detail:'本子系统由教师与管理员使用。学生不配置系统参数或他人账号。',module:'templates',outcome:'获得教师分配的学习任务'}]}
];
export const moduleAliases: Record<string,string>={'event-flow':'events',roles:'teaching',process:'teaching',templates:'teaching',tasks:'teaching',response:'events',history:'monitoring','manual-data':'monitoring',tracks:'monitoring',isolation:'manual','chemical-safety':'manual',warning:'manual',notification:'manual',grading:'manual','emergency-monitoring':'manual',disposal:'manual',termination:'manual','recovery-training':'manual','diffusion-phases':'manual',plans:'monitoring','monitor-data':'monitoring','monitor-reports':'reports'};
export const lightModules=['event-flow','chemical-safety','risk-tools','portal','subsystem','workbook','info','records','history','tracks','manual-data','system','warning','notification','grading','emergency-monitoring','disposal','termination','recovery-training','diffusion-phases','plans','reports','monitor-reports','isolation'];
export function pageAllowed(user:any,key:string){if(['event-flow','templates','system','overview'].includes(key)&&user.role==='student')return false;if(key==='system'&&user.role!=='admin')return false;return ['portal','subsystem'].includes(key)||user.role==='admin'||!user.access?.restricted||user.access.pages.includes(key);}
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
export function visibleItems(group:Subsystem,role:string,access?:any){return group.items.filter(([key])=>(key!=='system'||role==='admin')&&(!['templates','event-flow'].includes(key)||role!=='student')&&(key!=='overview'||role!=='student')&&(role==='admin'||!access?.restricted||access.pages.includes(key)&&access.menus.includes(key)));}
export function subsystemAllowed(group:Subsystem,user:any){return (group.id!=='system'||user.role!=='student')&&(visibleItems(group,user.role,user.access).length>0||group.exercises.length>0&&pageAllowed(user,'workbook'));}
export function resolveSubsystem(module:string,id?:string):Subsystem|undefined{
 if(module==='portal')return undefined;
 const chosen=sections.find(s=>s.id===id);
 if(module==='subsystem')return chosen||sections[0];
 if(module==='workbook')return chosen;
 return (chosen?.items.some(i=>i[0]===module)?chosen:sections.find(s=>s.items.some(i=>i[0]===module)));
}
export function navigateSubsystem(current:Record<string,any>,module:string,extra:Record<string,string>={}){
 const next:Record<string,string>={module};
 if(module==='portal')return {...next,...extra};
 const group=resolveSubsystem(module,extra.subsystem||(module==='workbook'?current.returnSubsystem:undefined)||current.subsystem);
 if(group)next.subsystem=group.id;
 if(module!=='subsystem'){
  if(current.lesson)next.lesson=String(current.lesson);
  if(current.attempt)next.attempt=String(current.attempt);
  for(const key of ['returnForm','returnModule'])if(current[key])next[key]=String(current[key]);
  if(module!=='workbook'){
   const origin=current.module==='workbook'?current.subsystem:current.returnSubsystem;
   if(sections.some(s=>s.id===origin))next.returnSubsystem=origin;
  }
  if(['roles','process','tasks'].includes(module)&&current.course)next.course=String(current.course);
 }
 const merged={...next,...extra};
 for(const key of Object.keys(merged))if(!merged[key])delete merged[key];
 return merged;
}

