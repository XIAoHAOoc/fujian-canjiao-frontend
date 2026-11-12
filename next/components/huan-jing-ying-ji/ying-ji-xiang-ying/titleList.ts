import mockData from '@tools/mockData';
export const titleList = [
  mockData(10, (id, i, {}) => {
    return {
      id,
      text: '收到上级通知，TL公司二甲苯装置加热炉区域发生爆炸起火导致附近的重石脑油贮罐和轻重整液贮罐爆裂燃烧，急需支援，你应该（）。（单选）',
      option: [
        {
          index: 'A',
          content: '立即赶赴现场',
          isTrue: false
        },
        {
          index: 'B',
          content: '携带应急设备等物资赶赴现场',
          isTrue: false
        },
        {
          index: 'C',
          content: '按照要求穿戴消防装备，携带应急设备等物资赶赴现场',
          isTrue: true
        },
        {
          index: 'D',
          content: '按照要求穿戴消防装备，赶赴现场',
          isTrue: false
        }
      ]
    };
  })?.data,
  [
    {
      text: '现场火势凶猛，需采取＿、＿、＿、＿ 等措施尽快灭火。 (排序)',
      option: [
        {
          index: 'A',
          content: '利用水罐消防车打出消防水幕隔离周边罐区',
          isTrue: false
        },
        {
          index: 'B',
          content: '根据现场风向、风速及泄漏燃爆区域情况',
          isTrue: false
        },
        {
          index: 'C',
          content: '开启罐区尚未破坏的自动喷水冷却系统，喷水降温',
          isTrue: false
        },
        {
          index: 'D',
          content: '利用消防泡沫进行灭火工作',
          isTrue: false
        }
      ]
    },
    {
      text: '穿戴好防护服到达现场后，应该（）。（多选）',
      option: [
        {
          index: 'A',
          content: '确认企业已开启应急转换阀，已关闭雨水截止阀',
          isTrue: false
        },
        {
          index: 'B',
          content: '确认企业已关闭应急转换阀，已开启雨水截止阀',
          isTrue: false
        },
        {
          index: 'C',
          content: '指导厂区技术人员关闭输送管道阀门',
          isTrue: false
        },
        {
          index: 'D',
          content: '协助厂区技术人员关闭输送管道阀门',
          isTrue: false
        }
      ]
    },
    {
      text: '依照《常用危险化学品应急处置速查手册》中，二甲苯的火灾事件的隔离建议，＿、＿、＿、＿。  (排序)',
      option: [
        {
          index: 'A',
          content: '对事故区域800m范围内划分隔离区',
          isTrue: false
        },
        {
          index: 'B',
          content: '在危险区域设立警戒线',
          isTrue: false
        },
        {
          index: 'C',
          content: '撤离800m范围内无关人员',
          isTrue: false
        },
        {
          index: 'D',
          content: '隔离区内禁止无关人员进入',
          isTrue: false
        }
      ]
    },
    {
      text: '在现场安全的区域，已设立临时救治站，将部分伤亡人员运送就近医院救治；若不小心碰触到二甲苯，对受伤人员做（）等急救措施。（多选）',
      option: [
        {
          index: 'A',
          content: '皮肤接触：脱去被污染的衣着，用肥皂水和清水彻底冲洗皮肤。',
          isTrue: false
        },
        {
          index: 'B',
          content: '眼睛接触：提起眼睑，用流动清水或生理盐水冲洗。就医。',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '吸入：迅速脱离现场至空气新鲜处。保持呼吸道通畅。如呼吸困难，给输氧。如呼吸停止，立即进行人工呼吸。就医。',
          isTrue: false
        },
        {
          index: 'D',
          content: '食入：饮足量水，催吐。就医。',
          isTrue: false
        }
      ]
    },
    {
      text: '迅速赶往现场后，＿、＿、＿、＿，快速测定出污染物的种类、浓度、范围等数据，能为处理过程中的正确决策提供科学依据。',
      option: [
        {
          index: 'A',
          content: '采样、保存、送样',
          isTrue: false
        },
        {
          index: 'B',
          content: '实验室分析',
          isTrue: false
        },
        {
          index: 'C',
          content: '根据相关资料和气象条件，制定环境应急和应急监测方案',
          isTrue: false
        },
        {
          index: 'D',
          content: '开展现场巡查监测',
          isTrue: false
        }
      ]
    },
    {
      text: '根据现场各组提出的物资及人员需求进行调配，人员不足时可协调社会环境机构进行补充，对于交通不便或物资不够，可根据实际情况适当增加运输车辆和调配社会物资。'
    },
    {
      text: '根据现场各组提出的物资及人员需求进行调配，人员不足时可协调社会环境机构进行补充，对于交通不便或物资不够，可根据实际情况适当增加运输车辆和调配社会物资。'
    },
    {
      text: '在确保安全的前提下，有序组织媒体记者采访报道，通过电视台和政府网站等权威媒体（），召开新闻发布会，正确引导舆论。（多选）',
      option: [
        {
          index: 'A',
          content: '报道事件处置进展',
          isTrue: false
        },
        {
          index: 'B',
          content: '公布环境质量状况',
          isTrue: false
        },
        {
          index: 'C',
          content: '报道群众转移安置',
          isTrue: false
        },
        {
          index: 'D',
          content: '发布事件概况',
          isTrue: false
        }
      ]
    },
    {
      text: '观察到事发点，大气污染物扩散到外环境可能造成环境污染，经现场情况了解事故暂未得到控制，有进一步扩大的趋势；根据灾情，估算火场冷却和灭火所需泡沫和用水量，提出应急处置建议'
    },
    {
      text: '到各安置点开展防病知识宣传和外环境消杀，指导群众做好饮食安全和饮用水消毒卫生，可通过＿、＿、＿、＿加强知识宣传和确保群众饮食饮水安全。',
      option: [
        {
          index: 'A',
          content: '派发防病消毒知识宣传单',
          isTrue: false
        },
        {
          index: 'B',
          content: '发放饮水消毒的漂白粉精片',
          isTrue: false
        },
        {
          index: 'C',
          content: '做好政治思想工作',
          isTrue: false
        },
        {
          index: 'D',
          content: '现场演示如何进行简单的预防',
          isTrue: false
        }
      ]
    },
    {
      text: '通过（）公开事故发生及处置情况，并调派人员协助安抚公众情绪，舆情得到有效的引导。（多选）',
      option: [
        {
          index: 'A',
          content: '网站',
          isTrue: false
        },
        {
          index: 'B',
          content: '微博',
          isTrue: false
        },
        {
          index: 'C',
          content: '公众号',
          isTrue: false
        },
        {
          index: 'D',
          content: '信息栏',
          isTrue: false
        }
      ]
    }
  ],
  [
    {
      text: ''
    },
    {
      text: '确认企业已开启应急池阀门，已关闭雨水排放口，做好污水雨水在线监测，对事故区域附近开展（）排查。（多选）',
      option: [
        {
          index: 'A',
          content: '安全隐患',
          isTrue: false
        },
        {
          index: 'B',
          content: '事件影响范围',
          isTrue: false
        },
        {
          index: 'C',
          content: '可能引发泄漏物燃烧爆炸的各种危险源',
          isTrue: false
        },
        {
          index: 'D',
          content: '事故起因',
          isTrue: false
        }
      ]
    },
    {
      text: ''
    },
    {
      text: ''
    },
    {
      text: '以现有环境监测力量，可监测大气的常规项目，暂无能力检测单因子二甲苯浓度，但可联合第三方监测机构，对二甲苯进行现场监测。现场进行布点监测，（），两个监测点均使用便携式监测设备监测二甲苯浓度，实时记录并及时上报。（单选）',
      option: [
        {
          index: 'A',
          content:
            '以事故为顶点，现场主导风向为轴线，按照污染烟团的扩散情况及下风向风险环境敏感点的分布位置，在下风险划扇形区域作为布点范围，在点源上风向设置对照点，点源下风向厂界处设置监测点',
          isTrue: false
        },
        {
          index: 'B',
          content:
            '以事故为顶点，现场主导风向为轴线，按照污染烟团的扩散情况及下风向风险环境敏感点的分布位置，在下风险划扇形区域作为布点范围，点源上风向厂界处设置监测点，在点源下风向设置对照点',
          isTrue: false
        }
      ]
    },
    {
      text: ''
    },
    {
      text: ''
    },
    {
      text: '根据快速监测结果及环境污染扩散趋势分析，（），向总指挥建议疏散下风向0.5公里内的企业职工和周边居民；同时，关注源头控制的情况及风向情况的变化，及时作出疏散工作的调整。（多选）',
      option: [
        {
          index: 'A',
          content:
            '结合现场快速监测结果，浓度超过《工作场所有害因素职业接触限值化学有害因素》中二甲苯的时间加权平均容许浓度限值，接触8小时以上可能会对人体造成影响',
          isTrue: false
        },
        {
          index: 'B',
          content: '根据模型模拟预测30分钟后，影响范围将扩散到0.5公里。',
          isTrue: false
        },
        {
          index: 'C',
          content: '根据烟雾团扩散的形式，目测估算速度，可能影响范围将扩散到0.5公里。',
          isTrue: false
        },
        {
          index: 'D',
          content: '结合现场快速监测结果，浓度超过平常值',
          isTrue: false
        }
      ]
    },
    {
      text: ''
    },
    {
      text: '现场情况上报给上级，根据《企业事业单位突发环境事件应急管理办法》，企业信息上报的内容一般包括（）。（多选）',
      option: [
        {
          index: 'A',
          content: '企业级周边概况、事件的时间、地点、涉及物质',
          isTrue: false
        },
        {
          index: 'B',
          content: '简要经过',
          isTrue: false
        },
        {
          index: 'C',
          content: '已造成或者可能造成的污染情况',
          isTrue: false
        },
        {
          index: 'D',
          content: '已采取的措施',
          isTrue: false
        }
      ]
    }
  ],
  [
    {
      text: '着火罐体的明火被全部扑灭后，你应该（）。（单选）',
      option: [
        {
          index: 'A',
          content: '离开事故现场',
          isTrue: false
        },
        {
          index: 'B',
          content: '继续向罐体喷水冷却',
          isTrue: false
        },
        {
          index: 'C',
          content: '询问其他组别，是否需支援',
          isTrue: false
        },
        {
          index: 'D',
          content: '现场等待总指挥发号指令',
          isTrue: false
        }
      ]
    },
    {
      text: '⁣⁣⁣⁣　⁣⁣⁣⁣　当环境污染事故发生后，在人员组织、疏散及抢救的同时，应该查清事故源，对污染源进行有效控制。当事故源被控制后，要（），防止二次污染事故的发生。⁣（单选）',
      option: [
        {
          index: 'A',
          content: '对现场泄漏物进行覆盖、收容、稀释和处理',
          isTrue: false
        },
        {
          index: 'B',
          content: '及时抽出罐区围堰内的消防废水，防止着火贮罐漏油溢出扩散',
          isTrue: false
        },
        {
          index: 'C',
          content: '打开围堰的阀门，让消防废水流进雨水管网',
          isTrue: false
        },
        {
          index: 'D',
          content: '关闭应急转换阀，开启雨水截止阀，让消防废水流出',
          isTrue: false
        }
      ]
    },
    {
      text: '协调通知企业职工和居民，有组织有秩序的疏散人群，确保所有的居民安全，＿、＿、＿、＿，同时妥善做好转移人员的安抚工作。',
      option: [
        {
          index: 'A',
          content: '转移可能受影响居民到集合点安置',
          isTrue: false
        },
        {
          index: 'B',
          content: '疏散车辆考虑公交车和的士车，可在10分钟内紧急调动',
          isTrue: false
        },
        {
          index: 'C',
          content: '制定疏散路线',
          isTrue: false
        },
        {
          index: 'D',
          content: '引导人员有序上车，撤离现场',
          isTrue: false
        }
      ]
    },
    {
      text: ''
    },
    {
      text: '根据物料成分和可能产生的环境影响，选择（）、甲苯、（）、非甲烷总烃等特征污染物和该企业可能产生的甲硫醇、乙硫醇、硫化氢等有害污染物以及（）、（）、PM10、PM2.5等常规污染物指标进行监测。（单选）',
      option: [
        {
          index: 'A',
          content: '苯、二甲苯；二氧化氮、二氧化硫',
          isTrue: false
        },
        {
          index: 'B',
          content: '苯、二甲苯；二氧化硫、一氧化氮',
          isTrue: false
        },
        {
          index: 'C',
          content: '苯、二甲苯；二氧化铝、一氧化氮',
          isTrue: false
        },
        {
          index: 'D',
          content: '苯、二甲苯；二氧化铝、二氧化氮',
          isTrue: false
        }
      ]
    },
    {
      text: '统计现场应急物资情况，组织做好（），保障支援突发环境事件应急处置工作的需要。（多选）',
      option: [
        {
          index: 'A',
          content: '环境应急救援物资紧急生产',
          isTrue: false
        },
        {
          index: 'B',
          content: '调度沙袋、灭火泡沫等物资',
          isTrue: false
        },
        {
          index: 'C',
          content: '物资紧急配送工作',
          isTrue: false
        },
        {
          index: 'D',
          content: '现场救援工作',
          isTrue: false
        }
      ]
    },
    {
      text: '组织疏散人群时，可以通过广播或者短信的方式（）。（多选）',
      option: [
        {
          index: 'A',
          content: '告知疏散人员接触二甲苯后的急救措施',
          isTrue: false
        },
        {
          index: 'B',
          content: '主要污染物特征',
          isTrue: false
        },
        {
          index: 'C',
          content: '风险源和风险物质',
          isTrue: false
        },
        {
          index: 'D',
          content: '让大家带好湿毛巾，有必要时捂住口鼻进行紧急防护',
          isTrue: false
        }
      ]
    },
    {
      text: ''
    },
    {
      text: '密切关注受事件影响地区市场供应情况及公众反应，加强对重要生活必需品等商品的市场监管和调控。禁止或限制受污染食品和饮用水的生产、加工、流通和食用，防范因突发环境事件造成的集体中毒等。'
    },
    {
      text: '向周边临近单位、社区、受影响区域人群通报事件信息，决定疏散，应当通知居民（）。（多选）',
      option: [
        {
          index: 'A',
          content: '主要污染物特征',
          isTrue: false
        },
        {
          index: 'B',
          content: '避难所位置',
          isTrue: false
        },
        {
          index: 'C',
          content: '风险源和风险物质',
          isTrue: false
        },
        {
          index: 'D',
          content: '疏散路线',
          isTrue: false
        }
      ]
    }
  ],
  [
    {
      text: '经现场抢险一段时间，事态已得到有效控制，现场已消除安全隐患，转入现场监护阶段，此时，应（）。（单选）'
    },
    {
      text: '抽出罐区围堰内的消防废水送至污水处理站处理，事态已得到有效控制，通过无人机趋势观察，事故现场均已得到控制，将情况上报至指挥部。'
    },
    {
      text: '确定环境安全后，安排疏散人员有序返回住所。'
    },
    {
      text: ''
    },
    {
      text: '持续跟踪监测，实时记录并及时上报。'
    },
    {
      text: ''
    },
    {
      text: ''
    },
    {
      text: '根据现场处置情况及监测结果，建议应急终止，符合下列条件之一的，即满足应急终止条件（）。（多选）',
      option: [
        {
          index: 'A',
          content: '事件现场得到控制，事件条件已经消除',
          isTrue: false
        },
        {
          index: 'B',
          content: '污染源的泄漏或释放已经降至规定限值以内',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'D',
          content: '被监测物质浓度降低',
          isTrue: false
        }
      ]
    },
    {
      text: ''
    },
    {
      text: ''
    }
  ],
  [
    {
      text: '收到应急终止的指令，你应该（）。（单选）',
      option: [
        {
          index: 'A',
          content: '撤离现场',
          isTrue: false
        },
        {
          index: 'B',
          content: '参加现场处置人员及服装的消洗',
          isTrue: false
        },
        {
          index: 'C',
          content: '撤离现场，参加现场处置人员及服装的消洗',
          isTrue: false
        },
        {
          index: 'D',
          content: '参加现场处置人员及服装的消洗后，撤离现场',
          isTrue: false
        }
      ]
    },
    {
      text: '收到应急终止的指令，应该＿、＿、＿、＿。（排序）',
      option: [
        {
          index: 'A',
          content: '协助企业做好现场清理工作',
          isTrue: false
        },
        {
          index: 'B',
          content: '事故产生的废水可少量分批输送到企业/园区污水处理厂',
          isTrue: false
        },
        {
          index: 'C',
          content: '事故使用过的物资，按危废进行处置',
          isTrue: false
        },
        {
          index: 'D',
          content: '自身消洗去污工作，在医护人员的帮助下进行体检',
          isTrue: false
        }
      ]
    },
    {
      text: '收到应急终止指令，拆除警戒线，撤离现场，符合下列条件之一的，即满足应急终止条件（）。（多选）',
      option: [
        {
          index: 'A',
          content: '事件现场得到控制，事件条件已经消除',
          isTrue: false
        },
        {
          index: 'B',
          content: '污染源的泄漏或释放已经降至规定限值以内',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'D',
          content: '被监测物质浓度降低',
          isTrue: false
        }
      ]
    },
    {
      text: '收到应急终止的指令，你应该（）。（多选）',
      option: [
        {
          index: 'A',
          content: '对抢险人员进行体检',
          isTrue: false
        },
        {
          index: 'B',
          content: '撤离事故现场',
          isTrue: false
        },
        {
          index: 'C',
          content: '将伤亡人员运送就近医院救治',
          isTrue: false
        },
        {
          index: 'D',
          content: '撤离临时救治站，进行体检',
          isTrue: false
        }
      ]
    },
    {
      text: '收到应急终止指令，已完成应急响应过程的监测工作，需写应急监测总结报告，主要包含事件基本情况、应急监测工作开展情况、经验和不足、报告附件，以下（）对这4部分内容描述正确。（多选）',
      option: [
        {
          index: 'A',
          content:
            '事件基本情况。主要阐述与环境影响有关的内容。对于自然灾害引发的应急监测，重点陈述应急监测期间发现异常情况和处置处理措施。',
          isTrue: false
        },
        {
          index: 'B',
          content:
            '应急监测工作开展情况。以监测方案的变更为节点，总结应急监测启动到结束总体情况，重点突出监测工作发挥的作用、得出的监测结论以及提出的工作建议。注意运用累积性术语，如“截至××月××日，××站对××个地表水点位监测××次，累计出具监测数据××个，编制应急监测报告××期”。',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '经验和不足。总结分析该次应急监测行动在组织管理、监测方法等方面的经验和教训，以及在监测技术和能力建设方面暴露出的短板和不足，提出工作改进思路和建议。',
          isTrue: false
        },
        {
          index: 'D',
          content: '报告附件。主要包括综合性的图表、关键的数据汇总表、重要的现场照片等。',
          isTrue: false
        }
      ]
    },
    {
      text: '收到应急终止指令，清点物资，做好相关的统计工作，符合下列条件之一的，即满足应急终止条件（）。（多选）',
      option: [
        {
          index: 'A',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'B',
          content: '污染源的泄漏或释放已经降至规定限值以内',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'D',
          content: '被监测物质浓度降低',
          isTrue: false
        }
      ]
    },
    {
      text: '应急终止后，整理应急相关资料成发布稿，组织新闻发布会对外发布事故及处置结果。'
    },
    {
      text: ''
    },
    {
      text: '收到应急终止的指令，你应该（）。（单选）',
      option: [
        {
          index: 'A',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'B',
          content: '污染源的泄漏或释放已经降至规定限值以内',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'D',
          content: '被监测物质浓度降低',
          isTrue: false
        }
      ]
    },
    {
      text: '收到应急终止的指令，向上级汇报事故及处置结果，符合下列条件之一的，即满足应急终止条件（）。（多选）',
      option: [
        {
          index: 'A',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'B',
          content: '污染源的泄漏或释放已经降至规定限值以内',
          isTrue: false
        },
        {
          index: 'C',
          content:
            '已采取一切必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
          isTrue: false
        },
        {
          index: 'D',
          content: '被监测物质浓度降低',
          isTrue: false
        }
      ]
    }
  ]
];
