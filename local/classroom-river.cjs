const { destination, riverConcentration, runModel } = require('./models.cjs');

const id = 'qingwan-river';
const model = '河流一维对流扩散';
const version = 'qingwan-classroom-river-1';
const reference = {
  name:'USGS Water-Supply Paper 2330，第 51 页，式 (3)，保守溶质取 K=0',
  url:'https://pubs.usgs.gov/wsp/2330/report.pdf'
};
const scope = '一维、等流速、等断面、横断面完全混合。只描述瞬时注入的保守示踪物沿河向的浓度，不计支流、潮汐、沉降和衰减。';
const scenario = {
  id, name:'青湾河示踪物入河教学案例', pollutant:'虚构保守示踪物', lon:119.32, lat:26.06,
  occurredAt:'课堂设定：0 分钟，示踪物瞬时入河', scale:'课堂设定：瞬时入河 320 kg',
  channel:[{distance:0,coordinate:[119.32,26.06]}]
};
for (const [length,bearing] of [[350,88],[550,51],[520,115],[580,75],[400,125]]) {
  const previous = scenario.channel.at(-1);
  scenario.channel.push({distance:previous.distance+length,coordinate:destination(...previous.coordinate,length,bearing),bearing});
}
const range = scenario.channel.at(-1).distance;
const field = (key,label,unit,min,max,step) => ({key,label,unit,min,max,step});
const fields = [
  field('time','入河后经过时间','s',1,14400,60),
  field('velocity','断面平均流速','m/s',0.05,3,0.05),
  field('diffusion','纵向弥散系数','m²/s',0.1,200,1),
  field('area','过水断面积','m²',1,1000,1),
  field('mass','瞬时释放质量','kg',0.01,5000,1),
  field('level','课堂浓度阈值','mg/L',0.001,10000,0.1)
];

function pointAt(channel,distance) {
  const endIndex = channel.findIndex(mark=>mark.distance>=distance);
  if (endIndex===0) return channel[0].coordinate;
  const start = channel[endIndex-1];
  return destination(...start.coordinate,distance-start.distance,channel[endIndex].bearing);
}

const landmark = (index,name,kind,coordinate,description,riverDistance) => ({
  type:'Feature',id:`teaching-${id}-${index}`,geometry:{type:'Point',coordinates:coordinate},
  properties:{name,kind,description,riverDistance,source:'课堂假设，位置和点位名称为虚构',assumed:true}
});
const landmarks = [
  landmark(0,'近段断面 A','监测点',pointAt(scenario.channel,360),'事故点下游沿河 360 m。',360),
  landmark(1,'中段断面 B','监测点',pointAt(scenario.channel,900),'事故点下游沿河 900 m。',900),
  landmark(2,'下游断面 C','监测点',pointAt(scenario.channel,1450),'事故点下游沿河 1 450 m。',1450),
  landmark(3,'岸上道路入口','岸上参照',destination(...pointAt(scenario.channel,1100),210,168),'位于岸上，一维河流模型无法判读。'),
  landmark(4,'假设消防集结点','应急资源',destination(...pointAt(scenario.channel,300),280,5),'课堂假设的便携监测设备位置。'),
  landmark(5,'假设应急物资点','应急资源',destination(...pointAt(scenario.channel,1600),250,172),'课堂假设的备用采样用品位置。')
];
scenario.landmarks = landmarks;

const defaults = (index,stage) => {
  const values = {time:stage.offsetMinutes*60, velocity:0.75, diffusion:45, area:85, mass:320, level:2.5};
  const sources = {
    time:'青湾河样例时间线，从示踪物入河起计',
    velocity:'青湾河样例假设，三阶段默认相同，未用现场水文校准',
    diffusion:'青湾河样例假设，用于比较纵向弥散的影响',
    area:'青湾河样例假设，采用恒定过水断面积',
    mass:'青湾河样例假设，320 kg 保守示踪物瞬时入河',
    level:'青湾河样例自设判读阈值，用于课堂读图'
  };
  return {
    scenario, model, caseVersion:version, values, sources, editable:index===1?['velocity','diffusion']:[],
    objective:stage.objective,instruction:stage.task,rubric:stage.rubric,
    requirements:'判读一个河道断面，说明阈值河段、至少一项模型假设及现场仍需核实的证据。',
    plan:{fields:[
      {key:'arrival',label:'事故时间线',value:`0 分钟瞬时入河，本阶段查看 ${stage.offsetMinutes} 分钟快照`,source:sources.time},
      {key:'reach',label:'判读河段',value:`事故点起沿虚构河道 ${range} m`,source:'青湾河教学示意图'},
      {key:'threshold',label:'比较口径',value:'同一课堂阈值 2.5 mg/L',source:sources.level}
    ],basis:'用于比较断面平均浓度和下游传播。岸上地点及图示河道之外不适用。'}
  };
};

const interpolatedReach = (channel,start,end) => [
  pointAt(channel,start),...channel.filter(item=>item.distance>start&&item.distance<end).map(item=>item.coordinate),
  pointAt(channel,end)
];
const feature = (id,geometry,style) => ({id,geometry,properties:{style}});

function calculate(scenario,values,id) {
  const {level,...parameters} = values;
  const channel = scenario.channel;
  const range = channel.at(-1).distance;
  const output = runModel('river',{...parameters,range});
  const {centreDistance,centreConcentration,scope,formula,profile,input,unit} = output;
  const half = centreConcentration>=level ? Math.sqrt(4*input.diffusion*input.time*Math.log(centreConcentration/level)) : null;
  const start = half===null?null:Math.max(0,centreDistance-half);
  const end = half===null?null:Math.min(range,centreDistance+half);
  const interval = start!==null&&start<=end ? [start,end] : null;
  const features = [feature('river-axis',{type:'LineString',coordinates:channel.map(item=>item.coordinate)},{lineColor:'#55b7e7',lineWidth:5})];
  if (interval) {
    const geometry = start===end ? {type:'Point',coordinates:pointAt(channel,start)}
      : {type:'LineString',coordinates:interpolatedReach(channel,start,end)};
    features.push(feature('river-threshold',geometry,{lineColor:'#ffad42',lineWidth:8}));
  }
  return {
    id, version:output.version, source:{model:'river',version:output.version},
    input:{model,mode:'calculation',mapping:{level}},unit,scope,thresholds:[`≥ ${level} ${unit}`],
    features,boundaryCount:interval?1:0,clipped:interval!==null&&(centreDistance-half<0||centreDistance+half>range),
    maximum:riverConcentration(input,Math.min(range,centreDistance)),
    note:'青湾河和监测断面均为课堂虚构。本图以橙色标出达到课堂阈值的河道中心线段。',
    river:{range,interval,centreDistance,centreConcentration,profile,formula,reference}
  };
}

function classify(distance,{river}) {
  if (!Number.isFinite(distance)||distance<0||distance>river.range) return 'unavailable';
  return river.interval && distance>=river.interval[0] && distance<=river.interval[1] ? 'inside' : 'outside';
}

module.exports = {id,model,scope,scenario,fields,defaults,calculate,classify};
