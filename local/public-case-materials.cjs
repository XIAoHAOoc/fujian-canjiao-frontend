const { sources } = require('./public-case-sites.cjs');

const lumingVisit = 'https://zrzyt.hlj.gov.cn/zrzyt/c112208/202502/c00_31811663.shtml';
const jialingVisit = 'https://www.scspc.gov.cn/cxjshjzybhwyh_gzdt_683/202111/162567.html';
const photo = (file, caption, source) => ({ path: `/jiao-xue/report-cases/${file}.jpg`, caption, source });
const teachingPhoto = (file, caption) => ({ path: `/jiao-xue/${file}`, caption: `教学示意 · ${caption}` });

const publicCaseMaterials = {
  [sources.luming]: {
    find: [
      photo('luming-report-1', '调查报告图1 · 排水井倒塌损毁情况', sources.luming),
      '对照发现泄漏与发现井架倒塌的记录。3月28日约13:30发现排水隧洞泄漏，18:30发现4号排水井井架倒塌。两条记录分别说明泄漏现象和结构损毁。',
    ],
    control: [
      photo('luming-report-2', '调查报告图2 · 排水井拱板实际配筋与设计配筋对照', sources.luming),
      '调查认定拱板和井架工程质量存在问题。读图时对照设计和实测，在证据表中分别注明图纸、取证照片和检测资料。',
    ],
    response: [
      teachingPhoto('case-5/G市生态环境局收到事故报告.jpg', '接报与各部门信息汇总'),
      '企业在3月28日启动预案。省政府随后启动二级响应，生态环境部和应急管理部组织工作组及专家参与处置。把企业先期响应、属地调度和部级技术支持分别列入时间线。',
    ],
    evacuation: [
      photo('luming-site-3', '黑龙江省自然资源厅 · 2025年鹿鸣矿区走访资料', lumingVisit),
      '调查报告记录，3月28日15:45通知鹿鸣林场组织14户26人撤离，事件未造成人员伤亡。另一条保护线是铁力水源停用和替代供水，两项措施涉及不同人群和交接记录。',
    ],
    site: [
      photo('luming-site-2', '黑龙江省自然资源厅 · 2025年鹿鸣矿区现场照片', lumingVisit),
      '报告记载依吉密河先后设18道拦截坝，入呼兰河河口另设两道控制工程，呼兰河按河段设点削减污染。分别核对源头控漏与沿程水质变化的证据。',
    ],
    emergency: [
      photo('luming-site-4', '黑龙江省自然资源厅 · 2025年尾矿库设施走访照片', lumingVisit),
      '调查报告将钼作为主要特征污染物，受污染河道处置目标为0.07 mg/L。对比铁力与兰西方向的断面记录时，先核对采样时刻，再判断污染团迁移和是否稳定达标。',
    ],
  },
  [sources.jialing]: {
    find: [
      photo('jialing-site-1', '四川人大网 · 2021年环保世纪行嘉陵江流域照片', jialingVisit),
      '1月20日04:00陕西入四川断面首次异常；21日00:00，西湾水厂取水口记录超标。对照预警断面、取水口和报告时间三个字段，避免将不同点位的记录合并。',
    ],
    control: [
      teachingPhoto('case-5/源头排查.jpg', '沿河走访和现场溯源'),
      '调查报告追查南河至青泥河、东渡河至嘉陵江两条来源支路，并指出枯水期流量下降。以略阳城区作上游地理参照，把支流样本、企业排口和取水口分别记录。',
    ],
    response: [
      teachingPhoto('A市X区K国道甲醇储罐槽车翻车泄漏/01/1-3/驾驶人电话上报、公司负责人电话上报画面、接警中心报告.jpg', '跨省信息会商与监测数据交接'),
      '中国环境监测总站协调三省统一采样、前处理、分析方法、数据和报告格式及研判模型。课堂会商时把这五项列为跨省监测数据的交接字段。',
    ],
    evacuation: [
      photo('jialing-site-4', '四川人大网 · 2021年环保世纪行流域地理资料', jialingVisit),
      '本幕复盘饮水保护。广元市在1月21日00:30启动供水应急预案，调整水厂供水安排，启用应急水源，并向重点用水单位和部分小区送水。',
    ],
    site: [
      photo('jialing-site-5', '四川人大网 · 2021年嘉陵江流域环保设施走访资料', jialingVisit),
      '甘肃、陕西分别开展上游断源、围拦和导流，广元侧重点是保护取水。复盘时为每项措施记录责任地、处置对象和下游是否已有复测。',
    ],
    emergency: [
      photo('jialing-site-3', '四川人大网 · 2021年环保世纪行水质监测站走访资料', jialingVisit),
      '按报告整理稳定达标节点。甘肃入陕西断面为1月26日18:00，陕西入四川断面为1月30日00:00，西湾水厂取水口为1月30日16:00。三处分别标注，不用某一个点位替代全流域。',
    ],
  },
  [sources.tianjin]: {
    find: [
      photo('tianjin-report-5', '调查报告图5节选 · 事故当晚的现场监控画面', sources.tianjin),
      '调查报告将约22:52的报警与23:34先后发生的两次爆炸分开记载。对照监控时间戳和接警记录，区分已知货物信息和事后调查结论。',
    ],
    control: [
      photo('tianjin-report-2', '调查报告图2 · 事故中心区航拍图', sources.tianjin),
      '在报告航拍图上识别运抵区、邻近企业和出入道路。调查依据货物台账、监控与勘验证据逐项核实；用不同状态标注已确认堆位和待核实堆位。',
    ],
    response: [
      photo('tianjin-report-9', '调查报告附图 · 事故经过与相关记录时间线', sources.tianjin),
      '天津市成立救援处置总指挥部，统筹搜救、医疗、危化品现场处置和环境监测。结合报告时间线梳理同一时刻并行的任务和信息交接关系。',
    ],
    evacuation: [
      photo('tianjin-report-4', '调查报告图4 · 爆炸冲击波波及区示意图', sources.tianjin),
      '调查报告记载，一部分现场人员和周边群众在爆炸前已疏散。图中的冲击波波及范围用于事后复盘；课堂疏散安排还须结合实时警戒、道路和接收点状态。',
    ],
    site: [
      photo('tianjin-report-3', '调查报告图3 · 事故中心区示意图', sources.tianjin),
      '对照中心区周边道路与报告记载的污水隔离措施。分别记录场内积水、排水通道和处理后的排放去向，把现场清理和排水检测作为不同的验收记录。',
    ],
    emergency: [
      photo('tianjin-report-1', '调查报告图1 · 瑞海公司地理方位示意图', sources.tianjin),
      '将中心区、周边地下水监测井和近海水域分列。报告记载，中心区外27口新建监测井中有3口氰化物超过地下水Ⅲ类水质标准。这项结论适用于报告所列的井和监测时段。',
    ],
  },
};

module.exports = { publicCaseMaterials };
