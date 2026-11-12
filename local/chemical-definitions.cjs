// Original teaching worksheets based on the supplied textbook, not a reproduction.
module.exports=function({field,optional,select,multi,table,step,flow,files}){
 const source=(pages)=>({name:`《化工安全概论》第三版，${pages}；PDF页码=印刷页码+9`,detail:'用户提供《化工安全.pdf》，扫描件。表单为教学改编，原文与图表请查阅教材。'});
 const note='本页是课堂分析和评阅记录；课堂“审批”不代替真实生产授权。专业判断由教师核验，系统不按填表结果自动判定装置安全。';
 const base=(id,title,goal,steps,pages,version=1)=>flow(id,title,'chemical-safety',null,goal,steps,{notice:note,source:source(pages),version});
 const model=(label='引用已保存源项、筛选或扩散计算')=>optional('models',label,'model',{multiple:true});
 return [
 base('chemical-hazop','HAZOP节点分析','以设计意图为起点，逐项说明偏差、原因、后果、现有保护及改进责任。',[
  step('prepare','明确节点与分析资料',[field('node','分析节点及边界','text'),field('intent','设计意图和正常操作范围'),field('team','小组成员及职责'),field('documents','PFD/P&ID、控制说明及资料版本'),files()]),
  step('deviations','偏差、原因与后果',[table('rows','偏差分析表',[field('parameter','工艺参数','text'),select('guideword','引导词',['无/不','多','少','反向','伴随','部分','其他']),field('deviation','具体偏差'),field('causes','可能原因及验证依据'),field('consequences','人员、设备和环境后果'),field('safeguards','已有保护及独立性/有效性证据')])]),
  step('actions','措施与责任落实',[field('riskBasis','课堂风险判据及来源（不得自拟成法定等级）'),table('actions','建议措施清单',[field('measure','建议及对应偏差'),field('owner','责任角色','text'),field('due','计划完成时间','text'),field('verification','拟采用的验证证据')])]),
  step('review','复核与遗留问题',[field('coverage','节点与偏差覆盖检查'),field('openIssues','未解决问题及进一步分析需求'),field('conclusion','分析结论及局限'),field('reviewer','课堂复核角色及意见')])
 ],'第8.7节，200–203页'),
 base('chemical-change','工艺变更管理','把变更申请、影响评估、实施准备与结束核查串联起来。',[
  step('request','变更申请',[field('scope','变更对象、范围及持续时间'),multi('types','涉及类型',['工艺','设备','规程','基础设施','人员','组织','法规依据']),field('beforeAfter','原状态与拟变更状态对照'),field('reason','变更理由及替代方案')]),
  step('assessment','影响与风险评估',[field('hazards','新增危险及对上下游、人员、环境的影响'),field('analysis','分析方法、证据与结论'),field('measures','所需保护措施及适用依据'),field('approval','课堂审批角色、意见及未决条件')]),
  step('implementation','实施与投用准备',[field('plan','实施步骤及责任分工'),field('documents','图纸、规程及应急资料的更新清单'),field('training','相关人员培训记录与理解检查'),field('startup','投用前核查及未满足项')]),
  step('closeout','结束与追踪',[field('evidence','实施和验证结果'),field('deviations','实际与批准方案的偏差及处理'),field('remaining','遗留问题及责任期限'),field('closure','课堂结束复核意见'),files()])
 ],'第10.4节，258–260页'),
 base('chemical-investigation','化工事故证据分析','用证据和时间线解释事故，区分事实、推断与待验证事项。',[
  step('scope','明确调查范围',[field('task','课堂调查任务、范围及角色'),field('facts','事故概况与已知事实'),field('safety','现场保护与二次风险（依据既有材料分析）'),field('questions','拟解决的问题')]),
  step('evidence','证据与事件时间线',[table('evidence','证据索引',[field('code','证据编号','text'),field('source','来源与获取时间'),field('fact','可支持的事实'),field('limits','可靠性与信息缺口')]),field('timeline','事件时间线及对应证据编号'),files()]),
  step('causes','原因与假设验证',[table('hypotheses','原因分析',[field('hypothesis','原因假设'),field('support','支持证据编号及解释'),field('counter','反证或待核实事项'),field('finding','当前结论及置信限制')]),field('system','技术、管理与组织层面的因素')]),
  step('learning','整改与经验反馈',[field('actions','整改措施、责任角色及期限'),field('verification','措施有效性验证方式'),field('lessons','可迁移的教训及适用边界'),field('report','调查结论与尚不能确定的事项')])
 ],'第11.1–11.3节，262–266页'),
 base('chemical-scenario','风险源项与模型论证','先调查危险物质与敏感目标，完成评价初判，再核实源项、说明模型选择及结果局限。',[
  step('inventory','设备与危险物质调查',[field('equipment','设备类型、位置与边界'),field('substance','物质名称/CAS及SDS版本'),field('conditions','相态、温度、绝压、库存及数据来源'),field('hazards','可燃性、毒性、反应性及敏感目标'),model('引用已保存的计算（本步建议引用评价初判）'),files()]),
  step('source','泄漏情景与源项',[field('scenario','裂口、液位、泄漏时长与控制措施假设'),field('choice','液体/气体/两相源项方法选择及理由'),model(),field('calculation','参数、单位、结果及手算复核'),field('airborne','液体泄漏与进入空气源强的区别；蒸发/闪蒸资料缺口')]),
  step('selection','气象与模型适用性',[field('weather','气象数据、代表性及来源'),model(),field('selection','释放类型、密度、Ri结果与模型选择理由'),field('limitations','地形、重气、非稳态等条件检查及未接入模型')]),
  step('results','结果比较与敏感性',[model(),field('comparison','基准与改变一个参数的结果对照'),field('receptors','关心点、阈值来源及适用条件'),field('uncertainty','数据和模型不确定性；不能得出的结论')]),
  step('conclusion','形成课堂报告',[field('summary','情景、源项和模型论证结论'),field('recommendations','监测与进一步验证建议'),field('checks','质量自检与引用资料清单'),files()])
 ],'第7章，123–158页；环安风险评价模型简要说明',2)
 ];
};
