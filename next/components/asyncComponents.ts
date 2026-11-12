export default {
  CommonLayout: () => import('./route-layout/LeftMenuLayout'), // 通用数据表格

  // CommonDataTable: () => import('@scet/react-components/lib/CommonDataTable'), // 通用数据表格
  // CommonForm: () => import('@scet/react-components/lib/CommonForm'), // 通用表单
  // CommonFormPage: () => import('@scet/react-components/lib/CommonFormPage'), // 通用表单
  // CommonDetail: () => import('@scet/react-components/lib/CommonDetail'), // 通用详细页
  // CommonTabForm: () => import('@scet/react-components/lib/CommonTabForm'), // 通用详细页

  /* 项目内通用 */
  FjcjContainer: () => import('./container/index'), // 容器
  FjcjMenu: () => import('./common/menu'), // 菜单
  FjcjTable: () => import('./common/table'), // 表格
  FjcjSearch: () => import('./common/Form'), // 查询
  FjcjIframe: () => import('./common/iframe'), // iframe
  FjcjKml: () => import('./common/kml/LayersMangement'), // kml
  // FjcjPdfViewer: () => import('./common/pdf-viewer/index'), // pdf

  /* 环境监测典型案例模拟仿真教学 */
  FjcjXuanZeAnliShiJian: () => import('./mo-ni-fang-zhen/jiao-xue'), // 案例模拟仿真演示与教学
  FjcjYanShiAnliShiJian: () => import('./mo-ni-fang-zhen/jiao-xue/yan-shi-an-li-shi-jian'), // 案例模拟仿真演示与教学 演示案例事件
  FjcjJiaoXueInfoCard: () => import('./mo-ni-fang-zhen/info-card'), // 教学信息卡

  /* 环境应急响应实操教学 */
  // 环境应急响应闭环实操
  FjcjHjyjKechengSetting: () => import('./huan-jing-ying-ji/ke-cheng-setting'), // 教学课程创建
  FjcjJsfpAndZztx: () => import('./huan-jing-ying-ji/jueshefenpei-he-zuzhitixi'), // 角色分配与组织体系
  FjcjYjxycxbh: () => import('./huan-jing-ying-ji/ying-ji-xiang-ying'), // 应急响应闭环程序
  FjcjYjxycxbhTeacher: () => import('./huan-jing-ying-ji/ying-ji-xiang-ying/teacher'), // 应急响应闭环程序 教学人员窗口
  FjcjYjxycxbhStudent: () => import('./huan-jing-ying-ji/ying-ji-xiang-ying/student'), // 应急响应闭环程序 操作人员窗口
  FjcjRwglygz: () => import('./huan-jing-ying-ji/renwu-guanli-genzhong'), // 任务管理与跟踪

  // 环境应急教学一张图
  FjcjJiaoXueAPicture: () => import('./jiao-xue-yi-zhang-tu'), // 环境应急教学一张图

  // 应急响应启动
  FjcjYingJiXiangYingQiDong: () => import('./ying-ji-xiang-ying-qi-dong'), // 应急响应启动 事件选择
  FjcjJianKongYuJing: () => import('./ying-ji-xiang-ying-qi-dong/jian-kong-yu-jing/index'), // 应急响应启动 监控预警
  FjcjYingJiXiangYingFenJi: () => import('./ying-ji-xiang-ying-qi-dong/fen-ji/index'), // 应急响应启动 应急响应分级
  FjcjXinXiTongBao: () => import('./ying-ji-xiang-ying-qi-dong/xin-xi-tong-bao/index'), // 应急响应启动 信息通报

  // 应急开展
  FjcjChuBuPanBie: () => import('./ying-ji-zhan-kai/jian-ce/chu-bu-pan-bie/index'), // 应急开展 应急监测 污染态势初步判别
  FjcjGenZongJianCe: () => import('./ying-ji-zhan-kai/jian-ce/gen-zong-jian-ce/index'), // 应急开展 应急监测 跟踪监测阶段
  FjcjJianCeZhonZhi: () => import('./ying-ji-zhan-kai/jian-ce/jian-ce-zhon-zhi/index'), // 应急开展 应急监测 应急监测终止
  FjcjChuZhi: () => import('./ying-ji-zhan-kai/chu-zhi/index'), // 应急开展 应急处置
  FjcjZhonZhi: () => import('./ying-ji-zhan-kai/zhon-zhi/index'), // 应急开展 应急终止
  FjcjHuiFu: () => import('./ying-ji-zhan-kai/hou-qi/hui-fu/index'), // 应急开展 后期处置 事后恢复
  FjcjZongJie: () => import('./ying-ji-zhan-kai/hou-qi/zong-jie/index'), // 应急开展 后期处置 评估总结
  FjcjJianYi: () => import('./ying-ji-zhan-kai/hou-qi/jian-yi/index'), // 应急开展 后期处置 应急改进建议

  // 污染物扩散推演
  FjcjSimulatedDiffusion: () => import('./mo-ni-kuo-san'), //污染物扩散推演
  FjcjSimulatedDiffusionNew: () => import('./mo-ni-kuo-san-new'), //污染物扩散推演（新）

  // 环境应急响应教学数据库
  FjcjRiskMonitorDatabase: () => import('./jiao-xue-data-base/fengxian-wuzhi-database'), // 环境应急响应教学数据库-环境风险物质基础数据库
  FjcjTypicalPollutionScenario: () =>
    import('./jiao-xue-data-base/wuran-dainxing-qingjing-database'), // 环境应急响应教学数据库-环境污染典型情景数据库
  FjcjEmergencyResources: () => import('./jiao-xue-data-base/yingji-ziyuan-database'), // 环境应急响应教学数据库-环境应急资源库
  FjcjAccidentCaseDatabase: () => import('./jiao-xue-data-base/shigu-anli-database'), // 环境应急响应教学数据库-环境事故案例库
  FjcjClassificationDatabase: () => import('./jiao-xue-data-base/yuan-fenji-fenlei-database'), // 环境应急响应教学数据库-应急预案分级分类资料库
  FjcjCardIntelligentDatabase: () =>
    import('./jiao-xue-data-base/card-zhineng-yuan-database/index'), // 环境应急响应教学数据库-卡片式智能预案库
  FjcjLawsRegulationsDatabase: () => import('./jiao-xue-data-base/falv-faguan-biaozhun-database'), // 环境应急响应教学数据库-环境法律法规标准库

  /* 环境应急监测视频会商 */
  FjcjDataRealtime: () => import('./huanjing-jingce-video-consultation/shi-shi-shu-ju'), // 实时数据
  FjcjDataHistory: () => import('./huanjing-jingce-video-consultation/li-shi-shu-ju'), // 历史数据
  FjcjHandFillinge: () => import('./huanjing-jingce-video-consultation/shou-gong-tian-bao'), // 手工填报
  FjcjYinJiShipinHuiShan: () => import('./huanjing-jingce-video-consultation/shi-ping-hui-shan'), // 环境应急监测-视频会商
  FjcjZouhangfenxi: () => import('./huanjing-jingce-video-consultation/zou-hang-fen-xi'), // 走航分析-事件列表
  FjcjZouhangQsbaogao: () =>
    import('./huanjing-jingce-video-consultation/zou-hang-fen-xi/qu-shi-bao-gao'), // 走航分析-趋势报告
  FjcjZouhangFxbaogao: () =>
    import('./huanjing-jingce-video-consultation/zou-hang-fen-xi/fen-xi-bao-gao'), // 走航分析-分析报告

  /* 环境应急辅助 */
  FjcjYinJiZiyuanDiaoDu: () => import('./huanjing-yingji-fuzhu/yinji-ziyuan-diaodu'), // 环境应急辅助-应急资源调度
  FjcjYinJiGeliShusan: () => import('./huanjing-yingji-fuzhu/yinji-geli-shusan'), // 环境应急辅助-应急隔离与疏散
  FjcjYinJiJianceBudianFanan: () => import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan'), // 环境应急辅助-应急监测布点方案
  FjcjYinJiJianceBudianFananBdfa: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/budian-fangan'), // 环境应急辅助-应急监测布点方案-布点方案容器
  FjcjYinJiJianceDianweibuShe: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/dian-wei-bu-she'), // 环境应急辅助-应急监测布点方案-点位布设
  FjcjYinJiJianceJiancePinCi: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/jian-ce-pin-ci'), // 环境应急辅助-应急监测布点方案-监测频次
  FjcjYinJiJianceJianceXiangmu: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/jian-ce-xiang-mu'), // 环境应急辅助-应急监测布点方案-监测项目
  FjcjYinJiJianceJianceFanfa: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/jian-ce-fang-fa'), // 环境应急辅助-应急监测布点方案-监测方法
  FjcjYinJiJianceCreateFanan: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/create-fangan'), // 环境应急辅助-应急监测布点方案-生成监测方案
  FjcjYinJiJianceData: () => import('./huanjing-yingji-fuzhu/yingji-jiance-data'), // 环境应急辅助-环境应急监测数据
  FjcjYinJiJianceDataFillIn: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-data/data-fill-in'), // 环境应急辅助-环境应急监测数据-数据填入
  FjcjYinJiJianceBaogao: () => import('./huanjing-yingji-fuzhu/yingji-jiance-baogao'), // 环境应急辅助-应急监测报告
  FjcjYinJiJianceEditBaogao: () =>
    import('./huanjing-yingji-fuzhu/yingji-jiance-baogao/edit-baogao'), // 环境应急辅助-应急监测报告-编辑报告

  FjcjYinJiJianceEventList: () => import('./huanjing-yingji-fuzhu/event-baogao/event-list'), // 环境应急辅助--事件报告-事件列表
  FjcjYinJiJianceEventBaogao: () => import('./huanjing-yingji-fuzhu/event-baogao'), // 环境应急辅助-事件报告-报告清单
  FjcjYinJiJianceXcdcXxForm: () =>
    import('./huanjing-yingji-fuzhu/event-baogao/xianchagn-info-diaocha-form'), // 环境应急辅助-事件报告-现场调查信息表
  FjcjYinJiJianceJckbForm: () =>
    import('./huanjing-yingji-fuzhu/event-baogao/jian-ce-kuai-bao-form'), // 环境应急辅助-事件报告-应急监测快报
  FjcjYinJiJianceYjsjForm: () =>
    import('./huanjing-yingji-fuzhu/event-baogao/ying-ji-event-baogao-form'), // 环境应急辅助--事件报告-应急事件报告单

  FjcjYinJiJianceSjdcForm: () =>
    import('./huanjing-yingji-fuzhu/event-baogao/event-investigation-form'), // 环境应急辅助--事件报告-事故调查报告

  /* 系统管理 */
  FjcjXitongguanliYjsjlSz: () =>
    import('./system-management/liucheng-guanli/hj-yingji-shijianliu-shezhi'), // 系统管理-流程管理-环境应急事件流设置
  FjcjMoniFangzhenJiaoxueEventList: () =>
    import('./system-management/moni-fangzhen-jiaoxue-zhongxin'), //  系统管理-模拟仿真教学中心管理-事件列表
  FjcjMoniFangzhenjiaoxueEditJxnr: () =>
    import('./system-management/moni-fangzhen-jiaoxue-zhongxin/edit-jiaoxue-neirong') //  系统管理-模拟仿真教学中心管理-编辑教学内容
};
