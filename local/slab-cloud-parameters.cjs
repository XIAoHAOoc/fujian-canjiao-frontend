// Parse the original fixed-width EDITS / EDITCC tables without changing the solver.
const VERSION='slab-cloud-parameters-1.0';
const cloudKeys=['x','zc','h','bb','b','bbx','bx','cv','rho','temperature','u','ua'];
const contourKeys=['cc','b','betac','zc','sig','xc','bx','betax'];
function need(condition,message){if(!condition)throw Object.assign(new Error(message),{status:422});}
function numbers(line,width,count,gapAt=-1,gap=0){
 if(line.length!==width*count+gap)return null;
 const parts=Array.from({length:count},(_,i)=>line.slice(i*width+(i>=gapAt&&gapAt>=0?gap:0),(i+1)*width+(i>=gapAt&&gapAt>=0?gap:0)).trim());
 if(!parts.every(s=>/^[+-]?\d\.\d{2}E[+-]\d{2,3}$/i.test(s)))return null;
 const values=parts.map(Number);need(values.every(Number.isFinite),'SLAB云团参数含无效数值');return values;
}
function parse(raw,input){
 const parts=raw.split(/^problem input\s*$/m).slice(1);
 need(parts.length===input.meteorology.length,'SLAB云团参数的气象组数不一致');
 return parts.map((part,weatherIndex)=>{
  const lines=part.split(/\r?\n/);let section=null,cloud=[],contour=[],mode;
  for(let i=0;i<lines.length;i++){
   const line=lines[i];
   if(/^\s*x\s+zc\s+h\s+bb\s+b\s+bbx\s+bx\s+cv\s+rho\s+t\s+u\s+ua\s*$/.test(line)){section='cloud';continue;}
   if(/^\s*t\s+cc\(t\)/.test(line)){section='contour';mode='time';continue;}
   if(/^\s*x\s+cc\(x\)/.test(line)){section='contour';mode='distance';continue;}
   if(section==='cloud'){
    const row=numbers(line,10,12);if(row)cloud.push(Object.fromEntries(cloudKeys.map((k,j)=>[k,row[j]])));else if(cloud.length)section=null;
   }else if(section==='contour'){
    const row=numbers(line,10,mode==='time'?9:10,mode==='time'?-1:6,mode==='time'?0:10);
    if(row){
     if(mode==='time')contour.push({time:row[0],...Object.fromEntries(contourKeys.map((k,j)=>[k,row[j+1]]))});
     else contour.push({x:row[0],cc:row[1],b:row[2],betac:row[3],zc:row[4],sig:row[5],time:row[6],xc:row[7],bx:row[8],betax:row[9]});
    }else if(contour.length)section=null;
   }
  }
  need(cloud.length===61&&contour.length===61,'SLAB云团参数缺行、格式异常或表不完整（每表须61行）');
  need(mode===(input.idspl===4?'time':'distance'),'SLAB云团参数自变量与释放类型不匹配');
  const timeBreaks=[];
  contour.forEach((p,i)=>{
   need(Object.values(p).every(Number.isFinite)&&p.time>=0&&p.cc>=0&&p.b>=0&&p.betac>=0&&p.zc>=0&&p.sig>=0&&p.bx>=0&&p.betax>=0,'SLAB浓度分布参数超出物理范围');
   const c=cloud[i];need(c.h>=0&&c.b>=0&&c.bb>=0&&c.bx>=0&&c.bbx>=0&&c.cv>=0&&c.cv<=1&&(c.rho>0||i===0&&c.rho===-1)&&(c.temperature>0||i===0&&c.temperature===-1),'SLAB原云团状态超出物理范围');
   if(i)need(c.x>cloud[i-1].x,'SLAB原云团空间节点不递增，不能插值');
   // Each pair is printed by the same original calculation, using 3 significant digits.
   need((mode==='time'?p.xc:p.x)===c.x&&p.zc===c.zc&&p.b===c.b,'SLAB云团状态与浓度参数表逐行不匹配');
   if(i&&p.time<=contour[i-1].time)timeBreaks.push({index:i,previous:contour[i-1].time,current:p.time});
  });
  const warnings=[];
  const bxMismatch=contour.flatMap((p,i)=>p.bx!==cloud[i].bx?[i]:[]);
  if(input.idspl===4&&bxMismatch.length)warnings.push('瞬时源原浓度参数表的bx列与同次EDITs云团状态表不一致。原源码WRITE使用bxp(k)而非bxp(i)；两列均保留，不能把异常列静默修正为原生输出。');
  if(input.idspl!==4)need(bxMismatch.length===0,'SLAB纵向半宽在两原表中不一致');
  if(timeBreaks.length)warnings.push(`原浓度参数表存在${timeBreaks.length}处时间不递增；按原顺序保留，不排序拼接或跨越回跳插值。`);
  const singularRows=contour.flatMap((p,i)=>p.betac===0||p.sig===0||p.betax===0?[i]:[]);
  if(singularRows.length)warnings.push('存在零扩散宽度，涉及除零的公式点须单独处理，不能把缺失替成零浓度。');
  if(cloud[0].rho===-1||cloud[0].temperature===-1)warnings.push('原云团状态首行密度或温度为-1（原程序未给定的特殊值），按原文保留，不作为物性参与计算。');
  return {weatherIndex,mode,cloud,contour,timeBreaks,bxMismatch,singularRows,warnings};
 });
}
function native(result){
 const slab=require('./slab.cjs');slab.nativeResults(result);
 const input=slab.decode(result.artifact.input,result.input.basis,false);
 return {version:VERSION,inputSha256:result.artifact.inputSha256,predictSha256:result.artifact.predictSha256,runs:parse(result.artifact.predict,input),
  formula:'c(x,y,z,t)=cc·[erf((x−xc+bx)/(√2·betax))−erf((x−xc−bx)/(√2·betax))]·[erf((y+b)/(√2·betac))−erf((y−b)/(√2·betac))]·[exp(−(z−zc)²/(2·sig²))+exp(−(z+zc)²/(2·sig²))]',
  note:'原始EDITs云团状态和EDITCC浓度分布参数逐列读取。前三类释放的cc、b、betac、zc、sig以x为自变量，xc、bx、betax另以t为自变量；瞬时源均以t为自变量。这里提供原表证据，不把原参数表本身当作固定关心点的浓度时间序列。保留原生三位有效数字、零宽度、时间回跳和bx列差异；既有计算记录和求解器不改写。'};
}
module.exports={parse,native,VERSION,cloudKeys};
