// Fictional classroom receptor locations, offset from the supplied case source.
// These points are not real facilities, measurements, or evacuation sites.
const cases=require('./diffusion-scenarios.json').items;
const templates=[
 ['假设居民区 A','居住区',420,35,'识别附近可能受影响的人群。'],
 ['假设居民区 B','居住区',1050,110,'比较距离和风向对关注次序的影响。'],
 ['假设学校','学校',820,70,'练习识别需要重点关注的敏感受体。'],
 ['假设卫生站','医疗',1350,150,'讨论医疗资源的位置与联络。'],
 ['假设消防集结点','应急资源',1100,245,'讨论队伍集结位置与风向的关系。'],
 ['假设道路入口','交通',650,205,'练习讨论交通管控范围。'],
 ['假设污水排口','水环境',900,185,'识别可能需要核查的水环境通道。'],
 ['假设水体监测点','水环境',1650,215,'练习选择水环境监测位置。'],
 ['假设监测点 A','监测点',750,270,'结合本次风向判断是否适合作为对照点。'],
 ['假设监测点 B','监测点',1500,90,'结合本次风向判断是否位于下风向。'],
 ['假设企业边界','企业',350,145,'练习判断厂界附近的潜在受体。'],
 ['假设应急物资点','应急资源',1950,310,'讨论资源布设与转移路线。']
];
function destination(lon,lat,meters,bearing){const rad=Math.PI/180,d=meters/6371000,a=bearing*rad,p=lat*rad,l=lon*rad;const y=Math.asin(Math.sin(p)*Math.cos(d)+Math.cos(p)*Math.sin(d)*Math.cos(a));const x=l+Math.atan2(Math.sin(a)*Math.sin(d)*Math.cos(p),Math.cos(d)-Math.sin(p)*Math.sin(y));return [((x/rad+540)%360)-180,y/rad];}
function landmarks(id){const item=cases.find(x=>x.id===id);if(!item)return [];const [lon,lat]=item.location.split(',').map(Number);if(!Number.isFinite(lon)||!Number.isFinite(lat))return [];return templates.map(([name,kind,distance,bearing,description],i)=>({type:'Feature',id:`teaching-${id}-${i}`,geometry:{type:'Point',coordinates:destination(lon,lat,distance,bearing)},properties:{name,kind,description,caseName:item.name,source:'教学假设：按案例事故点人为设置',assumed:true,distance,bearing}}));}
module.exports={landmarks};
