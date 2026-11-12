// Field and workflow structure transcribed from the supplied 2023 user manual.
// Professional judgments remain authored by learners and reviewed by teachers.
const {maxCircleRadius,maxLineVertices}=require('./monitoring-layout.cjs');
const {monitoringPhases}=require('./monitoring-plan.cjs');
const {airMeanMode,waterMeanMode}=require('./tracking-summary.cjs');
const termination=require('./termination-reference.json');
const recovery=require('./recovery-reference.json');
const {stages:diffusionStages,noModel}=require('./diffusion-phases.cjs');
const field=(key,label,type='long',extra={})=>({key,label,type,required:true,...extra});
const optional=(key,label,type='long',extra={})=>field(key,label,type,{required:false,...extra});
const select=(key,label,options,extra={})=>field(key,label,'select',{options,...extra});
const multi=(key,label,options,extra={})=>field(key,label,'multiple',{options,...extra});
const table=(key,label,columns,extra={})=>field(key,label,'rows',{columns,...extra});
const step=(id,title,fields,extra={})=>({id,title,fields,...extra});
const flow=(id,title,module,paragraph,goal,steps,extra={})=>({id,title,module,paragraph,goal,steps,version:1,...extra});
const time=(key,label,extra={})=>field(key,label,'datetime',extra);
const files=(key='attachments',label='附件')=>optional(key,label,'files');
const basis=()=>field('basis','判断依据及资料来源');
const levels=['Ⅰ级','Ⅱ级','Ⅲ级','Ⅳ级'];
const media=['大气','地表水','地下水','土壤','其他'];
const pollutantRoles=['主要污染物','伴生污染物'];
const monitoringProjectColumns=()=>[select('medium','环境对象',media),select('role','污染物类别',pollutantRoles),field('pollutant','污染物','text'),field('project','监测项目','text')];
const layoutCoordinates=()=>[field('lon','经度','number',{min:-180,max:180}),field('lat','纬度','number',{min:-85,max:85})];
const layoutIdentity=()=>[select('medium','环境对象',['大气','地表水']),field('name','名称','text',{maxLength:100})];
const layoutDrawingTables=[
 table('layoutCircles','布点圆形标绘',[...layoutIdentity(),...layoutCoordinates(),field('radius','半径（米）','number',{min:1,max:maxCircleRadius})],{required:false,layoutTool:true,maxRows:40}),
 table('layoutLines','布点多段测距',[...layoutIdentity(),table('vertices','测线顶点',layoutCoordinates(),{minRows:2,maxRows:maxLineVertices})],{required:false,layoutTool:true,maxRows:40})
];
const layoutTables=[
 table('layoutSites','事故点与敏感点',[
  select('kind','标记类型',['事故点','敏感点']),select('medium','环境对象',['大气','地表水']),field('name','名称','text',{maxLength:100}),
  field('lon','经度','number',{min:-180,max:180}),field('lat','纬度','number',{min:-85,max:85})
 ],{required:false,layoutTool:true,maxRows:40}),
 table('layoutWeather','大气智能布点气象记录',[
  field('direction','风向（°）','number',{min:0,max:360}),field('speed','风速（m/s）','number',{min:0,max:150}),
  optional('meteorology','天气','text',{maxLength:100}),optional('temperature','气温（℃）','number',{min:-100,max:100}),
  optional('precipitation','降水量（mm）','number',{min:0,max:2000}),optional('humidity','湿度（%）','number',{min:0,max:100}),
  optional('visibility','能见度（km）','number',{min:0,max:500}),optional('pressure','气压（hPa）','number',{min:100,max:1200})
 ],{required:false,layoutTool:true,maxRows:1})
];
const actions=()=>[field('action','工作内容'),field('person','责任人','text'),time('time','执行时间'),optional('result','执行情况或证据')];
const recoveryActions=(label,items)=>table('actions',label,actions(),{
 presetRows:{keys:['action'],items:items.map(action=>({action})),checklist:true}
});
const reviewPresets=items=>({keys:['item','content'],items:items.map(([item,content])=>({item,content}))});
const noFollowUp='本情景无需跟踪';
const recoveryMedia=['大气','水体'];
const followUpFields=(prefix,medium)=>{
 const when={field:'monitoredMedia',contains:medium};
 return [
  optional(prefix+'Summary',medium+'监测情况','long',{when}),
  optional(prefix+'Report',medium+'跟踪监测报告','files',{when}),
  field(prefix+'Prediction',medium+'污染物迁移预测','long',{when}),
  field(prefix+'Adjustments',medium+'调整对策及依据','long',{when})
 ];
};
const measures=()=>[field('measure','措施名称','text'),field('procedure','实施步骤'),field('materials','应急物资'),basis()];
const weather=()=>[optional('windDirection','风向（度，来向）','number',{min:0,max:360}),optional('windSpeed','风速（m/s）','number',{min:0}),optional('temperature','温度（℃）','number'),optional('pressure','大气压（kPa）','number',{min:0}),optional('rain','降水情况','text')];
const investigation=()=>[field('unit','单位','text'),field('location','突发环境事件地点','text'),field('lon','经度','number',{min:-180,max:180}),field('lat','纬度','number',{min:-90,max:90}),time('arrival','到达现场时间'),...weather(),optional('waterDirection','纳污水体流向','text'),optional('waterSpeed','流速（m/s）','number',{min:0}),optional('hydrology','地下水、水情、坐标及水井标高'),field('investigator','调查人员','text'),field('recorder','记录人','text'),field('cause','事件发生时间、起因与影响范围'),field('pollutants','主要污染物、特性、泄漏量及持续时间'),optional('secondary','可能的伴生、衍生或次生污染物'),field('receptors','环境敏感点情况'),files('sitePhotos','现场及敏感点示意图'),optional('other','其他相关信息')];
const sampleColumns=[field('sampleId','样品编号','text'),field('point','采样点名称','text'),time('sampleTime','采样时间'),field('project','监测项目','text'),field('container','采样容器与保存条件'),field('person','采样人','text'),optional('description','现场情况与采样记录')];
const resultType=equals=>({field:'resultType',equals});
const estimateType=equals=>({field:'estimateType',equals});
const quantitative=resultType('定量');
const semiQuantitative=resultType('半定量');
const limitEntered={field:'compareLimit',equals:'按上限比较'};
const laboratoryResultColumns=[
 field('sampleId','样品编号','text'),field('project','项目','text'),field('method','分析方法','text'),
 select('resultType','结果类型',['定量','定性','半定量']),
 select('detection','定性结果',['检出','未检出'],{when:resultType('定性')}),
 select('estimateType','半定量表达',['估计值','范围'],{when:semiQuantitative}),
 field('value','分析结果','number',{when:quantitative}),
 field('estimatedValue','半定量估计值','number',{whenAll:[semiQuantitative,estimateType('估计值')]}),
 field('rangeLow','范围下限','number',{whenAll:[semiQuantitative,estimateType('范围')]}),
 field('rangeHigh','范围上限','number',{whenAll:[semiQuantitative,estimateType('范围')]}),
 field('unit','单位（结果、检出限及评价上限共用）','text',{when:{field:'resultType',in:['定量','半定量']}}),
 optional('detectionUnit','检出限单位','text',{when:resultType('定性')}),
 field('detectionLimit','方法检出限（定量）','number',{min:0,positive:true,when:quantitative}),
 optional('qualitativeLimit','方法检出限（定性，可选）','number',{min:0,positive:true,when:resultType('定性')}),
 optional('compareLimit','评价上限比较','select',{options:['按上限比较'],when:quantitative}),
 field('upperLimit','适用评价上限','number',{min:0,positive:true,whenAll:[quantitative,limitEntered]}),
 field('standard','评价上限依据与适用条件','long',{whenAll:[quantitative,limitEntered]}),
 optional('statsMode','有效样品统计规则（可选）','select',{options:[airMeanMode,waterMeanMode]}),
 field('quality','质控记录及结论')
];
const sampleNumber=(key,label,min=0,max=1e12)=>optional(key,label,'number',{min,max,section:'现场参数'});
const sampleText=(key,label)=>optional(key,label,'text',{section:'现场参数'});
const airSampleColumns=[...sampleColumns,
 sampleText('instrument','仪器型号及编号'),optional('endTime','采样结束时间','datetime',{section:'现场参数'}),
 sampleNumber('duration','累计采样时间（分钟）'),sampleNumber('flowBefore','采样前流量（L/min）'),sampleNumber('flowAfter','采样后流量（L/min）'),
 sampleNumber('flowAverage','平均采样流量（L/min）'),sampleNumber('temperature','气温（℃）',-100,100),sampleNumber('pressure','气压（kPa）',0,200),
 sampleNumber('humidity','相对湿度（%）',0,100),sampleNumber('windSpeed','风速（m/s）',0,150),sampleText('windDirection','主导风向'),
 sampleNumber('actualVolume','累计实况体积（m³）'),sampleNumber('standardVolume','累计标准状态体积（m³）'),
 sampleNumber('lon','经度',-180,180),sampleNumber('lat','纬度',-90,90),sampleText('weather','天气状况'),sampleText('checker','校核人员'),sampleText('auditor','审核人员')
];
const waterSampleColumns=[...sampleColumns,
 sampleText('river','河流或湖库名称'),sampleText('sectionName','断面名称'),sampleText('sectionNumber','断面号'),sampleText('verticalNumber','垂线号'),sampleText('pointNumber','点位号'),
 sampleNumber('depth','水深（m）'),sampleNumber('temperature','气温（℃）',-100,100),sampleNumber('pressure','气压（kPa）',0,200),
 sampleText('windDirection','风向'),sampleNumber('windSpeed','风速（m/s）',0,150),sampleNumber('humidity','相对湿度（%）',0,100),
 sampleNumber('waterVelocity','流速（m/s）'),sampleNumber('waterFlow','流量（m³/s）'),sampleNumber('waterTemperature','水温（℃）',-100,100),
 sampleText('sensitive','环境敏感点信息'),sampleText('appearance','样品感官指标描述'),optional('quantity','样品数量','integer',{min:1,max:1000000,section:'现场参数'}),
 sampleText('blanks','空白及平行样信息'),sampleText('checker','校核人员')
];
const resultColumns=[field('point','监测对象/点位','text'),time('sampleTime','监测/采样时间'),field('pollutant','污染物','text'),field('project','监测项目','text'),field('method','监测方法','text'),field('value','检测浓度','number'),field('unit','单位','text'),optional('limit','参考限值','number'),field('standard','限值来源/标准及适用条件'),time('analysisTime','分析时间')];
const pollutionStatus=()=>select('pollutionStatus','污染调查情况',['污染物已知、污染源已知','污染物已知、污染源未知','污染源已知、污染物未知','污染源未知、污染物未知']);
const investigationBranch=()=>[pollutionStatus(),select('sourceType','污染源类型',['固定污染源','流动污染源','尚未确定']),field('knownPollutants','已确认污染物及确认依据','long',{when:{field:'pollutionStatus',in:['污染物已知、污染源已知','污染物已知、污染源未知']}}),field('sourceSurvey','污染源现场调查与验证'),select('senses','现场感官情况',['有颜色','有气味','有颜色有气味','无色无味'],{when:{field:'pollutionStatus',in:['污染源已知、污染物未知','污染源未知、污染物未知']}}),optional('color','颜色描述','text'),optional('odor','气味描述（仅记录已有调查资料）','text'),field('verification','可能污染物的现场调查验证与确认依据')];
const disposalInvestigation=()=>[
 ...investigationBranch().map(f=>f.key==='sourceSurvey'?{...f,required:false,label:'排查补充说明'}:f),
 select('investigationMode','排查方式',['人工排查','技术溯源'],{when:{field:'pollutionStatus',in:['污染物已知、污染源未知','污染源未知、污染物未知']}}),
 multi('technicalMethods','技术方法',['仪器探查','水质监测','烟雾试验','染色试验','泵站运行','其他'],{when:{field:'pollutionStatus',in:['污染物已知、污染源未知','污染源未知、污染物未知']}}),
 field('sourceJudgment','污染源研判与依据','long',{when:{field:'pollutionStatus',in:['污染物已知、污染源未知','污染源未知、污染物未知']}}),
 ...[['fixedLocation','固定源的位置、面积规模'],['fixedProcess','生产设备、工艺流程'],['fixedMaterials','原辅材料、产品'],['fixedSamples','固定源样品采集和鉴定情况']].map(([key,label])=>field(key,label,'long',{when:{field:'sourceType',equals:'固定污染源'}})),
 ...[['mobileGoods','运输物品名称、数量'],['mobileOrigin','运输物品来源、生产或使用单位'],['mobileSamples','流动源样品采集和鉴定情况']].map(([key,label])=>field(key,label,'long',{when:{field:'sourceType',equals:'流动污染源'}})),
 optional('referenceEvidence','查询资料摘录（待现场核实）')
];
const summaryFields=[field('eventOverview','事件基本情况'),field('work','应急监测工作开展情况'),field('lessons','经验和不足'),files()];
const defs=[
flow('warning','监控预警','warning',220,'从警情接收、人工研判到发布记录、行动、调整和解除，完整记录判断过程。',[
 step('receive','警情接收',[select('object','情景对象',['企业','园区','区域']),field('alarm','警情描述'),field('source','警情来源与核实情况')]),
 step('judgment','预警研判',[select('level','预警级别',levels),basis(),field('reference','本课采用的预案或教师判定标准')]),
 step('publish','预警发布',[multi('channels','发布渠道',['内部平台','电话','短信','广播','现场告知','其他']),field('content','警情发布内容'),time('publishedAt','发布时间'),field('audience','接收对象')]),
 step('action','预警行动',[table('actions','预警行动与责任落实',actions())]),
 step('adjust','预警级别调整',[field('progress','事故进展'),select('adjustment','调整判断',['预警升级','预警降级','预警不变']),select('level','调整后预警级别',levels),basis()]),
 step('release','预警解除',[field('conditions','预警解除条件与核实结果'),select('decision','本次判断',['继续预警','提出解除建议']),field('approval','教师/指挥机构意见或待审批情况'),basis()])
]),
flow('notification','信息报告与通报','notification',239,'按接收、内部通知、初报、周边通报、续报、终报逐项保存内容。',[
 step('receive','接收信息',[time('occurredAt','发生时间'),field('location','发生地点','text'),field('cause','起因'),field('casualties','伤亡情况（未知请说明）'),field('reporter','报告人','text'),field('contact','联系方式','text'),optional('notes','备注')]),
 step('internal','内部通知',[time('occurredAt','发生时间'),field('location','具体地点','text'),field('substances','涉及物质'),field('recipients','通知对象与单位'),optional('notes','备注')]),
 step('initial','初次上报',[field('units','上报单位（可多家）'),time('time','报告时间'),field('location','地点'),field('cause','事件起因'),field('casualties','伤亡情况'),field('scope','影响范围'),field('reportingUnit','报告单位','text'),field('contact','联系方式','text')]),
 step('surrounding','周边通报',[multi('types','通报对象类型',['周边企业','支援单位','周边居民']),field('recipients','具体通报对象'),field('content','通报内容与渠道'),time('time','通报时间')]),
 step('followup','事件续报',[field('units','上报单位'),time('time','续报时间'),field('disposal','处置情况与变化'),field('next','后续工作')]),
 step('final','事件终报',[field('units','上报单位'),field('result','处置结果'),field('loss','造成的损失'),field('impact','社会影响'),select('level','事件等级',levels),field('issues','遗留问题'),field('accountability','责任追究或待调查事项'),field('unit','报告单位','text'),field('contact','联系方式','text'),optional('notes','备注')])
],{notice:'这里保存教学通报记录；不会向电话、短信或外部单位自动发送消息。'}),
flow('grading','应急响应分级','grading',255,'依据教师提供的预案和事件进展，记录初始响应等级与调整依据。',[
 step('initial','应急响应研判',[select('object','情景对象',['企业','园区','区域']),field('facts','事件详情与已核实事实'),select('level','响应级别',levels),basis(),field('reference','引用的预案版本或教师标准')]),
 step('adjust','响应级别调整',[field('progress','事故进展'),select('adjustment','调整结果',['升级','降级','不变']),select('level','调整后的响应级别',levels),basis()])
]),
flow('initial-monitoring','污染态势初步判别','emergency-monitoring',267,'完成现场调查、项目选择、方法与可测性判断、污染范围分析。',[
 step('survey','现场调查',investigation()),
 step('projects','确定监测项目',[...investigationBranch(),optional('chemicalRefs','引用已发布物质资料','reference',{target:'chemical',multiple:true}),table('projects','最终监测项目',monitoringProjectColumns())]),
 step('methods','判别方法',[table('methods','监测方法与依据',[field('project','监测项目','text'),field('method','选定判别方法'),field('reference','方法/标准依据')]),select('measurable','现场可测性',['现场可测','现场不可测']),field('materials','领取现场物资与准备','long',{when:{field:'measurable',equals:'现场可测'}}),field('laboratory','采样送实验室分析安排','long',{when:{field:'measurable',equals:'现场不可测'}})]),
 step('analysis','污染范围及程度判别',[table('results','监测与分析数据',resultColumns),field('judgment','污染范围及程度判别'),basis()])
],{version:2}),
flow('tracking-monitoring','跟踪监测','emergency-monitoring',317,'编制监测方案，准备采样、填写现场记录、实验室处理并编写本期报告。',[
 step('plan','编制监测方案',[field('name','事故名称','text'),field('overview','一 概述'),field('content','二 监测内容'),files('layout','点位布设图'),field('standard','三 评价标准'),field('requirements','四 监测数据及报告要求')]),
 step('sampling','样品采集',[table('containers','项目与采样容器',[field('project','监测项目','text'),field('container','对应采样容器','text'),field('preservation','保存条件与依据'),field('materials','所需现场物资')]),multi('types','采样类型',['大气污染物采样','水质采样']),table('airSamples','大气污染物采样记录表',airSampleColumns,{when:{field:'types',contains:'大气污染物采样'}}),optional('airPhotos','大气采样期间环境图像','files',{when:{field:'types',contains:'大气污染物采样'}}),table('waterSamples','水质采样记录表',waterSampleColumns,{when:{field:'types',contains:'水质采样'}})]),
 step('laboratory','实验室分析及数据处理',[table('results','实验室结果',laboratoryResultColumns),field('processing','数据处理过程、计算与不确定性说明'),
  table('componentTotals','污水污染物分项汇总',[
   field('sampleId','污水样品编号','text'),field('name','污染物类别','text',{maxLength:100}),
   field('basis','分项范围和质控确认依据','long',{maxLength:2000}),
   table('projects','完整分项清单',[field('project','分项项目','text')],{maxRows:30})
  ],{required:false,maxRows:20}),
  table('dischargePeriods','污水排放量试算时段',[
   field('sampleId','污水样品编号','text'),field('project','监测项目','text'),
   time('start','代表时段开始'),time('end','代表时段结束'),
   field('volume','同期计量排水体积（m³）','number',{min:0,max:1e12,positive:true}),
   field('basis','水量来源及样品代表性依据','long',{maxLength:2000})
  ],{required:false,maxRows:50})
 ]),
 step('report','应急监测报告',[field('name','事故名称','text'),field('period','监测期数','integer',{min:1,max:10000}),time('time','本次监测时间'),field('eventOverview','事件基本情况'),field('work','监测工作情况'),field('conclusion','监测结论与建议'),files()])
],{version:6}),
flow('monitoring-stop','应急监测终止','emergency-monitoring',338,'记录终止条件、审批意见和总结；不具备条件时继续下一期跟踪监测。',[
 step('conditions','终止条件判断',[select('type','事件类型',['突发水环境事件','其他突发环境事件']),field('conditions','本课采用的终止条件及逐项核实结果'),select('meets','是否具备条件',['具备','不具备']),select('approval','指挥机构是否同意或批准',['是','否','待审批']),basis()]),
 step('summary','编制应急监测总结报告',summaryFields,{whenAll:[{field:'conditions.meets',equals:'具备'},{field:'conditions.approval',equals:'是'}]})
],{continuation:'tracking-monitoring'}),
flow('disposal','应急处置','disposal',355,'按个人防护、现场排查、控源、截流、消除和废物处置形成可审查记录。',[
 step('protection','个人防护',[select('type','事件类型',['火灾爆炸','泄漏','火灾爆炸、泄漏','大气事件','水环境事件','其他事件']),table('materials','防护物资与使用说明',[field('name','应急物资','text'),field('usage','规范化使用说明及来源'),field('person','使用人员','text')]),field('risk','风险核查与教师确认')]),
 step('survey','现场排查',disposalInvestigation()),
 step('control','污染源控制',[table('measures','控源措施',measures())]),
 step('interception','扩散截流',[select('emergencyValve','应急转换阀',['开启','关闭']),select('rainValve','雨水截止阀',['开启','关闭']),field('inspection','现场核实与流向判断'),table('measures','防扩散措施与实施步骤',measures(),{whenAny:[{field:'emergencyValve',equals:'关闭'},{field:'rainValve',equals:'开启'}]})]),
 step('elimination','污染物消除',[table('measures','消除措施',measures())]),
 step('waste','应急废物处置',[table('waste','废物分类与处置记录',[field('name','废物名称','text'),select('classification','鉴别结果',['危险废物','非危险废物','待鉴别']),field('basis','鉴别依据与来源'),field('measure','处置措施'),field('standard','处置后要求/排放标准依据'),field('destination','去向与接收单位'),optional('evidence','转移或接收凭证')])])
],{version:3}),
flow('termination','应急终止','termination',430,'先核实本课采用的终止条件，再记录撤离、清消、通报与后续监测行动。',[
 step('conditions','应急终止条件与行动',[
  select('type','事件类型',[termination.ordinaryType,termination.waterSourceType]),
  multi('ordinaryConditions','现场情况',[...termination.ordinary,termination.none],{
   when:{field:'type',equals:termination.ordinaryType},exclusiveOption:termination.none
  }),
  multi('waterSourceConditions','现场情况',[...termination.waterSource,termination.none],{
   when:{field:'type',equals:termination.waterSourceType},exclusiveOption:termination.none
  }),
  field('conditions','现场情况与终止条件逐项核实'),
  select('decision','本次结论',['继续响应','申请终止']),
  select('approvalStatus','指挥机构审批状态',['待审批','不同意','已批准'],{when:{field:'decision',equals:'申请终止'}}),
  field('approval','指挥机构意见或报批记录'),
  basis(),
  table('actions','执行应急终止行动',[
   field('action','工作内容'),
   select('state','执行状态',['待执行','执行中','已完成']),
   field('person','责任人','text'),
   time('time','执行或计划时间'),
   optional('result','执行情况或证据')
  ],{whenAll:[{field:'decision',equals:'申请终止'},{field:'approvalStatus',equals:'已批准'}],actionChoices:termination.actions})
 ])
],{version:2}),
flow('recovery','事后恢复','recovery-training',442,'逐项落实现场保护、清消、跟踪评估、恢复计划与善后责任。',[
 step('protection','现场保护',[recoveryActions('现场保护内容、责任人与时间',recovery.protection)]),
 step('cleanup','现场清消与恢复',[table('actions','清消与恢复',[field('impact','污染/影响'),field('method','清消与恢复方法'),field('person','责任人','text'),time('time','时间'),field('route','处理路径'),field('result','处理结果')])]),
 step('tracking','污染物跟踪与评估',[
  multi('monitoredMedia','本情景跟踪的环境对象',[...recoveryMedia,noFollowUp],{exclusiveOption:noFollowUp}),
  ...followUpFields('air','大气'),...followUpFields('water','水体'),
  field('noFollowUpBasis','无需跟踪的依据','long',{when:{field:'monitoredMedia',contains:noFollowUp}})
 ]),
 step('plan','环境恢复计划',[table('plans','恢复计划',[field('content','环境恢复计划内容'),field('person','责任人','text'),time('time','时间')])]),
 step('aftercare','善后处置',[recoveryActions('善后事项、责任人与时间',recovery.aftercare)])
],{version:2}),
flow('evaluation','评估总结','recovery-training',466,'记录经验总结评估结论，并形成可跟踪的防控措施完善计划。',[
 step('evaluation','经验总结评估',[table('items','评估事项',[field('item','评估事项','text'),field('content','评估内容'),field('conclusion','评估结论'),optional('remarks','备注')],{presetRows:reviewPresets(recovery.evaluation)})]),
 step('plan','防控措施完善计划',[table('plans','完善计划',[field('item','完善项目','text'),field('content','完善内容'),select('started','是否开展',['已开展','计划开展','不适用']),field('plan','开展计划或不适用原因')],{presetRows:reviewPresets(recovery.plans)})])
],{version:2}),
flow('improvement','应急改进建议','recovery-training',474,'将改进措施落实到工作项、责任人和时间。',[
 step('suggestions','应急改进建议',[table('items','改进工作清单',[
  field('item','改进工作项','text'),select('started','是否开展',['已开展','计划开展','不适用']),
  field('measure','改进具体措施/不适用原因'),
  field('person','责任人','text',{when:{field:'started',in:['已开展','计划开展']}}),
  time('time','计划完成时间',{when:{field:'started',in:['已开展','计划开展']}})
 ],{presetRows:{keys:['item'],items:recovery.improvement.map(item=>({item}))}})])
],{version:2}),
flow('monitoring-plan','应急监测布点方案','plans',603,'按点位、频次、项目、方法五步编制方案，审核后可将点位写入原业务监测计划。',[
 step('points','点位布设',[...layoutTables,...layoutDrawingTables,table('points','监测点位',[field('name','点位名称','text'),select('medium','环境对象',media),field('lon','经度','number',{min:-180,max:180}),field('lat','纬度','number',{min:-90,max:90}),field('reason','布点理由与敏感点关系')]),files('layout','点位布设图')]),
 step('frequency','监测频次',[
  select('phase','本方案采用的事故阶段',monitoringPhases),
  table('stages','分阶段频次设置',[
   select('phase','事故阶段',monitoringPhases),field('pollutants','污染物类型及性质'),field('treatment','现场污染处理情况'),
   field('sensitive','周边敏感点情况'),field('degree','污染程度研判'),field('situation','事故态势研判'),
   table('frequencies','环境对象与监测频次',[
    select('medium','环境对象',media),select('decision','是否监测',['监测','不监测']),
    field('minutes','监测间隔（分钟）','integer',{min:1,max:525600,when:{field:'decision',equals:'监测'}}),
    field('basis','频次依据','long',{when:{field:'decision',equals:'监测'}})
   ],{maxRows:media.length})
  ],{maxRows:monitoringPhases.length})
 ],{stagedFrequencies:true}),
 step('projects','监测项目',[...investigationBranch(),optional('chemicalRefs','引用物质资料','reference',{target:'chemical',multiple:true}),table('projects','监测项目',[...monitoringProjectColumns(),field('unit','单位','text')])]),
 step('methods','监测方法',[table('methods','逐项目核实方法',[field('project','监测项目','text'),field('method','选用监测方法'),field('reference','方法/标准来源'),optional('lowerLimit','预警下限','number'),optional('upperLimit','预警上限','number')])]),
 step('document','生成监测方案',[field('overview','一 概述与事故概况'),field('purpose','监测目的'),field('standard','三 评价标准及适用条件'),field('requirements','四 监测数据及报告要求'),files('attachments','补充附件')])
],{version:5}),
flow('diffusion-phases','事故初中后期推演记录','diffusion-phases',478,'先建立事故情景，再逐阶段选择模型、核对参数和结果、形成处理建议。',[
 step('incident','事故发生',[
  field('name','事故名称','text'),select('pollutantType','污染物类型',['大气污染物','水体污染物','气水复合污染','其他或待核实']),
  field('pollutant','污染物名称','text'),field('location','事故点位名称','text'),
  ...layoutCoordinates(),time('occurredAt','事故发生时间'),field('scale','事故规模、数量与依据')
 ],{phase:'incident',part:'incident'}),
 ...diffusionStages.flatMap(({id, title})=>{
  const part=(key,label,fields)=>step(id+'-'+key,label,fields,{phase:id,part:key,phaseTitle:title});
  return [
   part('selection','模型选择',[
    select('airModel','大气模型',['SLAB','AFTOX','AERMOD','本地高斯烟羽',noModel]),
    select('waterModel','水模型',['WASP','QUAL2E','EFDC','本地一维河流对流扩散',noModel]),
    field('basis','模型选择理由、源项与资料依据','long')
   ]),
   part('parameters','模型参数',[
    field('source','风险源、泄漏情景及物质性质'),
    field('airParameters','大气模型参数、单位及来源','long',{modelMedium:'air'}),
    optional('meteorologyRefs','引用已保存的气象统计','model',{multiple:true,maxFiles:3,modelMedium:'air',modelType:'meteorology-summary'}),
    optional('meteorologyReview','气象资料复核与采用理由（引用统计时必填）','long',{modelMedium:'air'}),
    field('waterParameters','水模型参数、单位及来源','long',{modelMedium:'water'})
   ]),
   part('results','模型结果',[
    field('airResult','大气模型结果、单位与适用范围','long',{modelMedium:'air'}),
    optional('airRefs','引用本地高斯计算','model',{multiple:true,modelMedium:'air',modelType:'gas',modelChoice:'本地高斯烟羽'}),
    optional('slabRefs','引用本地 SLAB 官方求解记录','model',{multiple:true,modelMedium:'air',modelType:'slab',modelChoice:'SLAB'}),
    optional('slabReceptorRefs','引用 SLAB 关心点公式复算','model',{multiple:true,maxFiles:3,modelMedium:'air',modelType:'slab-receptor',modelChoice:'SLAB'}),
    optional('slabReceptorReview','关心点结果复核与采用理由（引用时必填）','long',{modelMedium:'air',modelChoice:'SLAB'}),
    optional('aftoxRefs','引用 AFTOX 教学复核记录','model',{multiple:true,modelMedium:'air',modelType:'aftox-screening',modelChoice:'AFTOX'}),
    optional('aftoxNativeRefs','引用 AFTOX 原程序结果（气体/液池/浮力烟羽）','model',{multiple:true,modelMedium:'air',modelType:'aftox-native',modelChoice:'AFTOX'}),
    optional('aftoxExternalRefs','引用外部 AFTOX 原生结果','reference',{multiple:true,target:'professional-model-result',modelMedium:'air',modelChoice:'AFTOX'}),
    optional('aermodRefs','引用外部 AERMOD 结果','reference',{multiple:true,target:'professional-model-result',modelMedium:'air',modelChoice:'AERMOD'}),
    optional('waspRefs','引用外部 WASP 结果','reference',{multiple:true,target:'professional-model-result',modelMedium:'water',modelChoice:'WASP'}),
    optional('qual2eRefs','引用外部 QUAL2E 结果','reference',{multiple:true,target:'professional-model-result',modelMedium:'water',modelChoice:'QUAL2E'}),
    optional('efdcRefs','引用外部 EFDC 结果','reference',{multiple:true,target:'professional-model-result',modelMedium:'water',modelChoice:'EFDC'}),
    field('waterResult','水模型结果、单位与适用范围','long',{modelMedium:'water'}),
    optional('waterRefs','引用本地河流计算','model',{multiple:true,modelMedium:'water',modelType:'river',modelChoice:'本地一维河流对流扩散'}),
    optional('mapFile','模型结果范围文件','files',{extensions:['kml','geojson'],maxFiles:1,mapPreview:true}),
    files('resultFiles','结果文档或原始数据')
   ]),
   ...(id==='initial'?[]:[part('pollution','污染程度',[
    ...(id==='middle'?[
     field('firewater','消防水污染区域及依据'),
     optional('mapFile','消防水污染区域文件','files',{extensions:['kml','geojson'],maxFiles:1,mapPreview:true})
    ]:[
     field('monitorData','污染监测数据摘要及来源'),
     optional('monitorWorkbook','污染监测 Excel 数据','files',{extensions:['xlsx'],maxFiles:1,workbookPreview:true})
    ]),
    field('degree','周边污染程度及依据')
   ])]),
   part('advice','处理建议',[
    field('evacuation','疏散建议及依据'),field('monitoring','监测建议及依据'),field('disposal','处置建议及依据')
   ])
  ];
 })
],{version:6,notice:'本地高斯、河流、SLAB及AFTOX原程序气体、液池和烟囱浮力分支可计算并引用。SLAB关心点公式后处理单独引用，须复核原时刻、受体和采用理由。模型参数步骤可引用气象统计并填写复核与采用理由。其余专业模型请保留外部来源；沿用只复制记录内容，不能代替本阶段核对。已提交记录保留原定义快照。'}),
flow('isolation-plan','应急隔离与疏散方案','isolation',599,'记录泄漏情景、引用距离依据、隔离范围和疏散方向，可将核定距离绘制到事件地图。',[
 step('scenario','泄漏情景',[field('substance','物质','text'),field('leakType','泄漏类型','text'),select('timeType','时间类型',['白天','夜间']),field('lon','经度','number',{min:-180,max:180}),field('lat','纬度','number',{min:-90,max:90}),...weather(),field('container','容器类型与容量'),select('fire','是否发生火灾',['是','否','不明确'])]),
 step('distances','距离与依据',[field('isolation','核定隔离半径（m）','number',{min:1,max:100000}),field('evacuation','核定疏散距离（m）','number',{min:1,max:100000}),field('direction','疏散方向与风向关系'),field('reference','距离依据、版本和适用情景'),field('approval','教师核定意见')])
],{notice:'原专业距离数据库未提供。距离须由教师或所采用资料核定；地图按填写距离绘制，不自动生成安全距离。'}),
flow('field-report','现场调查信息表','reports',682,'按手册的现场调查表记录调查事实、环境参数和污染调查结果。',[step('survey','现场调查信息表',investigation())],{reportKind:'investigation'}),
flow('rapid-report','应急监测快报','reports',686,'填写快报基本信息并逐点列出本期数据。',[step('report','应急监测快报',[field('unit','编制单位','text'),time('time','编制时间'),field('period','期数','integer',{min:1,max:10000}),multi('media','监测项目大类',media),table('points','点位检测结果',resultColumns),field('conclusion','初步结论与待确认事项'),files()])],{reportKind:'rapid'}),
flow('event-report','应急事件报告','reports',690,'整理事件事实、处置情况、损失、遗留问题与后续安排。',[step('report','应急事件报告',[time('time','报告时间'),field('unit','报告单位','text'),field('contact','联系人及联系方式','text'),field('facts','事件基本情况'),field('cause','起因与核实依据'),field('response','应急响应与处置情况'),field('loss','损失与影响'),field('issues','遗留问题及后续安排'),files()])],{reportKind:'event'}),
flow('investigation-report','事件调查报告','reports',690,'将调查过程、证据和结论逐项对应，区分已确认事实与待核实事项。',[step('report','事件调查报告',[field('unit','调查单位与人员'),time('time','调查时间'),field('facts','事件经过'),field('cause','原因调查与证据'),field('impact','影响范围及损失'),field('responsibility','责任认定或待核实事项'),field('conclusion','调查结论与建议'),files()])],{reportKind:'investigation'}),
flow('monitoring-report','应急监测报告','monitor-reports',655,'记录本次监测时间、期数、工作情况与结论，保留证据附件。',[step('report','应急监测报告',[time('time','本次监测时间'),field('period','监测期数','integer',{min:1,max:10000}),field('eventOverview','事件基本情况'),field('work','监测工作情况'),field('conclusion','监测结论与建议'),files()])],{reportKind:'monitoring'}),
flow('monitoring-summary','应急监测总结报告','monitor-reports',668,'汇总响应期间的监测工作、期数、经验及不足。',[step('report','应急监测总结报告',[time('time','编制时间'),field('periods','本次响应期间合计监测期数','integer',{min:1,max:10000}),...summaryFields])],{reportKind:'summary'})
];
defs.push(...require('./chemical-definitions.cjs')({field,optional,select,multi,table,step,flow,files}));
module.exports={definitions:defs};
