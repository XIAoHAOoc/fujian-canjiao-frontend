import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, Button, Card, Checkbox, Descriptions, Empty, Input, InputNumber, Select, Space, Steps, Tabs, Tag, Typography } from 'antd';
import { ActionDialog, attempt, download, f, Loaded, stamp, useLoad } from './common';
import { classroomBasePath } from './classroom-config';
import { roleHref } from './role-routes';
import { apiAllowed, pageAllowed } from './subsystems';
import DiffusionLabMap, { type Landmark, type MapResult, type Scenario } from './diffusion-lab-map';
import { ResourceEvidenceTable, resourceVersionLabel, type ResourceEvidence } from './lab-resource-reference';
import ClassroomStudentRoster, { studentRosterPath } from './classroom-student-roster';
import { MonitoringDifference, MonitoringEvidenceTable, baselineLabel, evidenceLabel, matchingBaselines,
  type MonitoringBaseline, type ObservationEvidence, type ReferencePoint } from './lab-monitoring-reference';
import styles from '../../styles/student-diffusion-lab.module.css';

const base = '/ops/teaching/diffusion';
const phaseNames = {initial:'事故初期',middle:'事故中期',late:'事故后期'};
type Phase = keyof typeof phaseNames;
const followingPhase:Partial<Record<Phase,Phase>> = {initial:'middle',middle:'late'};
const statusNames = {draft:'草稿',submitted:'待评阅',returned:'已退回',reviewed:'已评分'};
type Status = keyof typeof statusNames;
type ReviewStatus = Exclude<Status,'draft'>;
const reviewStatuses:ReviewStatus[] = ['submitted','returned','reviewed'];
const answerOptions = [
  {value:'inside',label:'落入超阈值区域'},
  {value:'outside',label:'未落入本次绘制的超阈值区域'},
  {value:'unavailable',label:'当前无法判读'}
];
const riverAnswers = [
  {value:'inside',label:'本断面达到课堂阈值'},
  {value:'outside',label:'本断面未达到课堂阈值'},
  {value:'unavailable',label:'不在模型可判读的河道上'}
];
type Answer = {id:string,state:string};
type MonitoringAnswer = {landmarkId:string,measurementId:string,baselineId?:string,reason:string,analysis:string};
type ReadingChoice = {id:string,kind?:string,category:string,title:string,version:number};
type Reading = ReadingChoice & {source:string,url?:string,fields:{key:string,label:string,value:string}[]};
type ReadingAnswer = {id:string,explanation:string};
type ResourceAnswer = {id:string,reason:string};
type Observations = {mapViewed:boolean,windTo:number|null,landmarks:Answer[],basis:string,conclusion:string,
  monitoring?:MonitoringAnswer,reading?:ReadingAnswer,resource?:ResourceAnswer};
type Check = {key:string,label:string,ok:boolean,required:boolean,judgments?:{id:string,expected:string,ok:boolean}[]};
type Comparison = {id:string,name:string,model:string,result:MapResult};
type Settings = {
  title:string, objective:string, instruction:string, requirements:string, rubric:string,
  scenario:Scenario, caseVersion:string, model:string, comparisons?:Comparison[],
  monitoring?:ObservationEvidence[], referencePoints?:ReferencePoint[], readings?:Reading[], demoCase?:{id:string,version:number,name:string}|null,
  monitoringBaselines?:MonitoringBaseline[],
  resources?:ResourceEvidence[],
  plan:{fields:{key:string,label:string,value:string,source:string}[],basis:string}
};
type Field = {key:string,label:string,unit:string,min:number,max:number,step:number,value:number,source:string,editable:boolean};
type Lab = {
  id:string, version:number, status:Status, score:number|null, feedback:string|null, input:{parameters:Values,legacy:boolean},
  observations:Observations, checks:Check[], result:MapResult|null, configVersion:number|null, submittedAt:string|null,
  previousRun?:{parameters:Values,result:MapResult}|null
};
type Detail = {
  config:{id:string,eventId:string,version:number,phase:Phase,published:boolean,config:Settings},
  lab:Lab|null, fields:Field[], landmarks:Landmark[], closed?:boolean, teacherReference?:string|null
};
type Values = Record<string,number|null>;
type Entry = {id:string,title:string,phase:Phase,scenarioId:string,published:boolean,status?:Status,
  result:{bearing:number|null,riverCentre:number|null,riverInterval:[number,number]|null,maximum:number,threshold:number,model:string|null,unit?:string}|null};
type EventChoice = {id:string,name:string,stage:string};
type LessonPack = {scenarioId:string,title:string,version:string};
type Setup = {
  id:string|null, version:number, published:boolean, closed:boolean, fields:Field[],
  config:Settings & {values:Values,sources:Record<string,string>,editable:string[],required:string[],comparisonIds:string[],monitoringIds:string[],referencePointIds:string[],demoCaseId?:string},
  candidates:{id:string,name:string,model:string}[], configurableChecks:{key:string,label:string}[],
  modelOptions:{id:string,name:string,scope:string}[],
  presets:{id:string,version:number,eventName:string,title?:string}[],
  demoCases:{id:string,name:string,version:number}[],examples:ObservationEvidence[],referencePointChoices:ReferencePoint[],
  readingKinds:{key:string,name:string}[], sampleReading:Reading|null,
  resourceChoices:ResourceEvidence[],
  teacherReference?:string|null,
  progress?:Record<Status|'notStarted',number>
};
type ReviewEntry = {id:string,status:ReviewStatus,student:string,username:string,phase:Phase,title:string,score:number|null};
type Props = {api:any,user:any,onChange:(target:string,params?:Record<string,string>)=>void,e?:{id:string},experimentId?:string,revision:number};
const blank = ():Observations => ({mapViewed:false,windTo:null,landmarks:[],basis:'',conclusion:''});

const fieldOptions = (items:{id:string,name:string}[]) => items.map(item=>({value:item.id,label:item.name}));
const emptyEvidence:MonitoringAnswer = {landmarkId:'',measurementId:'',reason:'',analysis:''};
const emptyReading:ReadingAnswer = {id:'',explanation:''};
const emptyResource:ResourceAnswer = {id:'',reason:''};
const readingLabel = (reading:ReadingChoice) => `${reading.title} · v${reading.version}`;

function ClassroomWorksheet({scenarioId,model}:{scenarioId:string,model:string}) {
  const worksheets:Record<string,{model:string,file:string}> = {
    'qingwan-river':{model:'河流一维对流扩散',file:'qingwan-river'},
    'ach-hcn':{model:'本地高斯烟羽',file:'gaussian-plume'},
    'trichloroethylene':{model:'本地高斯烟羽',file:'model-applicability'}
  };
  const worksheet = worksheets[scenarioId];
  if (!worksheet || worksheet.model!==model) return null;
  return <Button className={styles.notice} target="_blank" rel="noopener"
    href={`${classroomBasePath}/classroom/worksheets/${worksheet.file}.html`}>打开学生任务单（可打印）</Button>;
}

function ReadingDetails({reading,href,fromStudentLab=false}:{reading:Reading,href?:string,fromStudentLab?:boolean}) {
  return <details className={styles.reading}>
    <summary>{readingLabel(reading)}</summary>
    <Descriptions size="small" column={1} items={[
      {key:'source',label:'资料来源',children:reading.url ? <a href={reading.url} target="_blank" rel="noreferrer">{reading.source}</a> : reading.source},
      ...reading.fields.map(field=>({key:field.key,label:field.label,children:<span className={styles.readingValue}>{field.value}</span>}))
    ]}/>
    {href && <Button href={href} target="_blank" rel={fromStudentLab?'opener':'noopener'}>查看资料库现行版本（新标签页）</Button>}
  </details>;
}

function TeacherReference({guidance}:{guidance?:string|null}) {
  if (!guidance) return null;
  return <details className={styles.notice}>
    <summary>样例参考解读（教师可见）</summary>
    <p>{guidance}</p>
    <p className={styles.caption}>参考解读基于内置样例。评阅时请核对学生实际使用的参数、证据和图层。</p>
  </details>;
}

function CheckList({ checks }: {checks:Check[]}) {
  if (!checks.length) return null;
  return <ul className={styles.checks} aria-label="自动检查结果">{checks.map(check=>
    <li key={check.key}><Tag color={check.ok?'success':check.required?'error':'warning'}>
      {check.ok?'通过':check.required?'待完成':'讲评参考'}
    </Tag>{check.label}</li>)}</ul>;
}

function ArchivedParameters({lab}:{lab:Lab}) {
  const parameters = lab.input.parameters || {};
  return <Descriptions size="small" column={1} title="存档参数说明" items={[
    {key:'source',label:'情景与源项',children:parameters.source ?? '—'},
    {key:'weather',label:'气象',children:parameters.weather ?? '—'},
    {key:'release',label:'释放',children:parameters.release ?? '—'}
  ]}/>;
}

function RunComparison({lab,result,previous,fields}:{
  lab:Lab,result:MapResult,previous:NonNullable<Lab['previousRun']>,fields:Field[]
}) {
  const runs = [previous,{parameters:lab.input.parameters,result}];
  const value = (number:number|null|undefined, unit:string) => number==null ? '—' : `${number} ${unit}`;
  const concentrationUnit = (run:MapResult) => run.unit || (run.river?'mg/L':'mg/m³');
  const thresholds = runs.map(({result:run})=>run.input.mapping?.level==null
    ? run.thresholds.join('、') || '—'
    : value(run.input.mapping.level,concentrationUnit(run)));
  const rows = fields.filter(({key})=>key!=='level' && lab.input.parameters[key]!==previous.parameters[key])
    .map(({key,label,unit})=>({key,label,cells:runs.map(run=>value(run.parameters[key],unit))}));
  rows.push({key:'level',label:'浓度阈值',cells:thresholds});
  rows.push(result.river
    ? {key:'distance',label:'理论峰位',cells:runs.map(({result:run})=>value(run.river?.centreDistance,'m'))}
    : {key:'bearing',label:'下风向',cells:runs.map(({result:run})=>run.bearing==null?'—':`${run.bearing}°`)});
  rows.push({key:'maximum',label:result.river?'图示河段峰值':'网格峰值',cells:runs.map(({result:run})=>
    run.maximum==null?'—':`${run.maximum.toPrecision(4)} ${concentrationUnit(run)}`)});
  return <>
    <table className={styles.runComparison}>
      <caption>两次计算对照</caption>
      <thead><tr><th scope="col">项目</th><th scope="col">上次不同参数</th><th scope="col">本次计算</th></tr></thead>
      <tbody>{rows.map(({key,label,cells})=><tr key={key}><th scope="row">{label}</th>
        <td>{cells[0]}</td><td>{cells[1]}</td></tr>)}</tbody>
    </table>
    {thresholds.every(level=>level!=='—') && thresholds[0]!==thresholds[1] && <p className={styles.caption}>
      两次浓度阈值不同。若要比较其他参数的影响，请统一阈值后再运行。
    </p>}
  </>;
}

function ResultMaps({ api,user,detail,onLandmark,onLayer }:Pick<Props,'api'|'user'> & {
  detail:Detail,onLandmark:(id:string)=>void,onLayer?:(id:string)=>void
}) {
  const {lab,config,landmarks} = detail;
  if (!lab?.result) return null;
  const {scenario,comparisons=[]} = config.config;
  const maps = [
    {key:'gas',label:lab.result.river?'本次河流计算':'本次高斯计算',result:lab.result,note:'',companion:lab.previousRun?.result},
    ...(lab.previousRun ? [{key:'previous',label:'上次不同参数',result:lab.previousRun.result,
      note:onLayer?'切回本次计算后可填写本次地标判读。':'',companion:lab.result}] : []),
    ...comparisons.map(item=>({key:item.id,label:`教师对照 · ${item.model}`,result:item.result,note:`${item.name} · 教师提供的本阶段对照结果`}))
  ];
  return <>
    {lab.previousRun && <RunComparison lab={lab} result={lab.result} previous={lab.previousRun} fields={detail.fields}/>}
    <Tabs defaultActiveKey="gas" onChange={onLayer} items={maps.map(item=>({
      key:item.key,label:item.label,children:<>
        {item.note && <p className={styles.caption}>{item.note}</p>}
        <DiffusionLabMap api={api} user={user} scenario={scenario} result={item.result} landmarks={landmarks} onLandmark={onLandmark}
          companion={'companion' in item?item.companion:undefined}/>
      </>
    }))}/>
  </>;
}

function StudentExperiment({api,user,detail,entries,onStage,onStatusChanged}:Pick<Props,'api'|'user'> & {
  detail:Detail,entries:Entry[],onStage:(id:string)=>void,onStatusChanged:()=>void
}) {
  const {config,fields,landmarks} = detail;
  const {scenario,objective,instruction,requirements,plan,caseVersion} = config.config;
  const puff = config.config.model==='本地高斯烟团';
  const river = config.config.model==='河流一维对流扩散';
  const choices = river?riverAnswers:answerOptions;
  const movementLabel = puff?'烟团移动方向':'烟羽扩散去向';
  const [lab,setLab] = useState(detail.lab);
  const [observations,setObservations] = useState<Observations>(()=>({...blank(),...detail.lab?.observations}));
  const [values,setValues] = useState<Values>(()=>Object.fromEntries(fields.map(field=>[field.key,
    detail.lab?.input.legacy ? field.value : detail.lab?.input.parameters?.[field.key] ?? field.value])));
  const [pointId,setPointId] = useState('');
  const mapAnswers = useRef<HTMLDivElement>(null);
  const [layer,setLayer] = useState('gas');
  const [busy,setBusy] = useState(false);
  const unconfirmedSubmission = useRef<Observations|null>(null);
  const [error,setError] = useState<{message:string,duringRun:boolean}|null>(null);
  const [notice,setNotice] = useState('');
  const [checked,setChecked] = useState(()=>Boolean(detail.lab?.observations?.mapViewed || detail.lab?.observations?.landmarks?.length ||
    detail.lab?.observations?.basis || detail.lab?.observations?.conclusion || detail.lab?.observations?.windTo!=null));
  const point = landmarks.find(item=>item.id===pointId);
  const locked = !!detail.closed || !config.published || lab?.status==='submitted' || lab?.status==='reviewed';
  const changed = !!lab?.result && fields.some(field=>values[field.key]!==lab.input.parameters[field.key]);
  const phaseResults = entries.flatMap(({id,phase,result})=>{
    if (!result) return [];
    const unit = result.unit||'mg/m³';
    const flow = result.riverCentre!=null?`理论峰位 ${result.riverCentre.toLocaleString('zh-CN',{maximumFractionDigits:1})} m`
      : `下风向 ${result.bearing}°`;
    const reach = result.riverCentre==null ? '' : result.riverInterval
      ? ` · 阈值河段 ${result.riverInterval.map(distance=>distance.toFixed(1)).join('–')} m` : ' · 图示段未达到阈值';
    return [{key:id,label:phaseNames[phase],children:`${result.model||'本地高斯烟羽'} · ${flow} · 阈值 ${result.threshold} ${unit} · 峰值 ${result.maximum.toPrecision(4)} ${unit}${reach}`}];
  });
  const finished = lab?.status==='submitted'||lab?.status==='reviewed';
  const nextStage = !detail.closed && entries.find(item=>item.published&&item.phase===followingPhase[config.phase]);
  const progress = finished ? 5 : checked ? 4 : lab?.result ? 3 : 1;
  const canReadMonitoring = apiAllowed(user,'teaching-diffusion.read','GET',`${base}/${config.id}/monitoring`);
  const canReadHistory = pageAllowed(user,'history') && canReadMonitoring;
  const canReadPlans = pageAllowed(user,'plans') && canReadMonitoring;
  const canReadCases = pageAllowed(user,'cases') && apiAllowed(user,'cases.read','GET','/ops/cases') &&
    apiAllowed(user,'teaching-diffusion.read','GET',`${base}/${config.id}/demo`);
  const { referencePoints=[],monitoring=[],monitoringBaselines=[],readings=[],resources=[],demoCase } = config.config;
  const labContext = {event:config.eventId,returnLab:config.eventId,experiment:config.id};
  const canReadRecords = pageAllowed(user,'records') && apiAllowed(user,'records.read','GET','/ops/records');
  const canReadResources = pageAllowed(user,'resources') && apiAllowed(user,'teaching-diffusion.read','GET',`${base}/${config.id}/resources`);
  const readingAnswer = observations.reading || emptyReading;
  const resourceAnswer = observations.resource || emptyResource;
  const pick = useCallback((id:string)=>setPointId(id),[]);
  const update = (patch:Partial<Observations>) => {setObservations(prev=>({...prev,...patch}));setChecked(false);};
  const save = async (action:'run'|'observations'|'submit') => {
    setBusy(true);setError(null);setNotice('');
    try {
      const path = `${base}/${config.id}`;
      let saved:Lab|undefined;
      if (action==='submit' && unconfirmedSubmission.current) {
        const current:Detail = await api(path);
        if (current.lab?.status==='submitted' || current.lab?.status==='reviewed') {
          if (unconfirmedSubmission.current!==observations) {
            setError({message:'服务器已有提交。请复制本页补充的内容，再刷新查看已提交版本。',duringRun:false});
            return;
          }
          saved=current.lab;
        } else if (current.lab?.version!==lab?.version) {
          setError({message:'服务器上的实验记录已更新。请复制本页填写的内容，再刷新核对后提交。',duringRun:false});
          return;
        }
        unconfirmedSubmission.current=null;
      }
      const body = action==='run'
        ? {version:lab?.version ?? 0, configVersion:config.version, model:config.config.model, parameters:Object.fromEntries(fields.filter(field=>field.editable).map(field=>[field.key,values[field.key]]))}
        : {version:lab?.version,observations};
      const next:Lab = saved ?? (await api(`${path}/${action}`,{method:action==='observations'?'PUT':'POST',body})).lab;
      unconfirmedSubmission.current=null;
      setLab(next);
      setObservations({...blank(),...next.observations});
      setChecked(action!=='run');
      if(action==='run'){setPointId('');setLayer('gas');}
      if (action==='run'||next.status!==lab?.status) onStatusChanged();
      setNotice(action==='run'?(river?'计算已保存。请在河道图中选择判读断面。':'计算已保存。请在地图中选择假设地标。')
        :action==='observations'?'草稿已保存，检查结果已更新。':'实验已提交，请在此页查看反馈。');
    } catch(err:any) {
      if (action==='submit' && (err.status==null || err.status===409 || err.status>=500)) {
        unconfirmedSubmission.current ??= observations;
        setError({message:'暂时无法确认是否已提交。请保留本页，恢复连接后再次点击「提交教师评阅」核对。',duringRun:false});
      } else setError({message:err.message,duringRun:action==='run'});
    }
    finally {setBusy(false);}
  };
  const mapReady = !!lab?.result && !changed;
  return <>
    <Steps size="small" current={progress} className={styles.steps}
      items={['案例阅读','参数确认','运行模型','地图判读','自动检查','提交'].map(title=>({title}))}/>
    {lab?.feedback && <Alert className={styles.notice} type={lab.status==='returned'?'warning':'info'} showIcon
      message={lab.status==='returned'?'教师已退回，请按反馈修改':`教师反馈${lab.score===null?'':` · ${lab.score} 分`}`} description={lab.feedback}/>}
    {locked && <Alert className={styles.notice} type="info" message={detail.closed||!config.published?'当前阶段已关闭，可查看已保存的记录。':statusNames[lab!.status]}/>}
    {lab?.input.legacy && <Alert className={styles.notice} type="info" message={locked?'这是历史提交，可查阅原有记录和反馈。':'这是旧版草稿，请重新运行模型进入地图判读。'}/>}
    <Card title="案例与任务" className={styles.card} extra={<Tag>{phaseNames[config.phase]} · 配置 v{config.version}</Tag>}>
      <Descriptions size="small" column={{xs:1,sm:2}} items={[
        {key:'case',label:'教学案例',children:scenario.name},{key:'pollutant',label:'案例污染物',children:scenario.pollutant},
        {key:'date',label:'案例发生时间',children:scenario.occurredAt},{key:'scale',label:'案例规模',children:scenario.scale}
      ]}/>
      <p className={styles.caption}>案例版本 {caseVersion}</p>
      <p><strong>学习目标</strong>　{objective}</p><p><strong>操作指引</strong>　{instruction}</p><p><strong>提交要求</strong>　{requirements}</p>
      <details><summary>查看案例阶段资料及来源</summary><ul>{plan.fields.map(field=><li key={field.key}>{field.label} · {field.value}（{field.source}）</li>)}</ul><p>{plan.basis}</p></details>
      <ClassroomWorksheet scenarioId={scenario.id} model={config.config.model}/>
      {demoCase && canReadCases && <Button className={styles.notice} target="_blank" rel="opener"
        href={classroomBasePath+roleHref('student',{module:'cases',demo:demoCase.id,event:config.eventId,experiment:config.id})}>
        观看相关案例 · {demoCase.name} v{demoCase.version}（新标签页）
      </Button>}
      {!!readings.length && <div className={styles.notice}>
        <h3>教师指定的阅读资料</h3>
        {readings.map(reading=><ReadingDetails key={reading.id} reading={reading} fromStudentLab
          href={reading.kind && canReadRecords && apiAllowed(user,'records.read','GET',`/ops/records/${reading.id}`)
            ? classroomBasePath+roleHref('student',{...labContext,module:'records',kind:reading.kind,record:reading.id}) : undefined}/>)}
      </div>}
    </Card>
    {lab?.input.legacy && locked ? <Card className={styles.card}><ArchivedParameters lab={lab}/></Card> : <Card title={`确认参数 · ${config.config.model || '本地高斯烟羽'}`} className={styles.card}>
      {puff&&<p className={styles.caption}>用虚构惰性示踪物练习瞬时释放。改变经过时间可观察烟团移动，扩散尺度由当前参数给定。</p>}
      <div className={styles.parameters}>{fields.map(field=><label key={field.key} className={styles.field}>
        <span>{field.label}（{field.unit}）</span>
        <InputNumber aria-label={field.label} value={values[field.key]} min={field.min} max={field.max} step={field.step}
          disabled={!field.editable||locked||busy}
          onChange={value=>{setValues(prev=>({...prev,[field.key]:value}));setChecked(false);setNotice('');}}/>
        <small>{field.editable?'可调整':'教师设定'} · {field.source}</small>
      </label>)}</div>
      <Space wrap><Button type="primary" loading={busy} disabled={locked||fields.some(field=>values[field.key]===null)} onClick={()=>save('run')}>
        {lab?.result?'重新运行模型':'运行模型'}
      </Button>{lab?.status && <Tag>{statusNames[lab.status]}</Tag>}</Space>
      {error?.duringRun && <Alert className={styles.notice} type="error" showIcon message={error.message}/>}
      {changed && <p className={styles.caption}>参数已修改。重新运行后，请依据新结果判读。</p>}
    </Card>}
    {mapReady && <Card title={river?'在河道示意图上判读断面':'在地图上判读假设地标'} className={styles.card}>
      <ResultMaps key={lab!.result!.id} api={api} user={user} detail={{...detail,lab}} onLandmark={pick} onLayer={setLayer}/>
      <div className={styles.readMap} ref={mapAnswers} tabIndex={-1}>
        <Checkbox checked={observations.mapViewed} disabled={locked||busy||layer!=='gas'} onChange={event=>update({mapViewed:event.target.checked})}>
          {river?'我已查看本次河道浓度地图':'我已查看本次高斯计算地图'}
        </Checkbox>
        <label className={styles.inlineField}><span>选择地标</span>
          <Select aria-label="选择地标" showSearch optionFilterProp="label" value={pointId||undefined}
            placeholder="点击地图地标，或从列表选择"
            onChange={pick} options={landmarks.map(item=>({value:item.id,label:item.properties.name}))}/>
        </label>
        {point && <label className={styles.inlineField}><span>{point.properties.name}的判读</span>
          <Select aria-label={`${point.properties.name}的判读`} disabled={locked||busy||layer!=='gas'} value={observations.landmarks.find(item=>item.id===point.id)?.state}
            placeholder="依据本次计算图层选择" options={choices}
            onChange={state=>update({landmarks:[...observations.landmarks.filter(item=>item.id!==point.id),{id:point.id,state}]})}/>
        </label>}
        {layer!=='gas' && <p className={styles.caption}>切回本次计算图层后填写判读。</p>}
        {observations.landmarks.length>0 && <ul className={styles.answers}>{observations.landmarks.map(answer=>{
          const item = landmarks.find(point=>point.id===answer.id);
          return item && <li key={answer.id}><Button type="link" onClick={()=>pick(item.id)}>{item.properties.name}</Button>{choices.find(option=>option.value===answer.state)?.label}</li>;
        })}</ul>}
      </div>
      {resources.length>0 && canReadResources && <Button className={styles.notice} target="_blank" rel="opener"
        href={classroomBasePath+roleHref('student',{...labContext,module:'resources'})}>查看本阶段应急资源（新标签页）</Button>}
    </Card>}
    {mapReady && resources.length>0 && <Card title="应急资源建议" className={styles.card}>
      <details>
        <summary>比较教师指定的资源</summary>
        <ResourceEvidenceTable resources={resources} centre={scenario} onLandmark={id=>{pick(id);mapAnswers.current?.focus();}}/>
      </details>
      <div className={styles.writeup}>
        <label className={styles.field}><span>建议使用的资源</span>
          <Select aria-label="建议使用的资源" value={resourceAnswer.id||undefined} disabled={locked||busy} allowClear
            options={resources.map(item=>({value:item.id,label:`${item.name} · ${item.available} ${item.unit}`}))}
            placeholder="从本阶段资源中选择" onChange={id=>update({resource:{...resourceAnswer,id:id||''}})}/>
        </label>
        <label className={styles.field}><span>资源建议说明（至少10字）</span>
          <Input.TextArea aria-label="资源建议说明" value={resourceAnswer.reason} readOnly={locked||busy} rows={3}
            maxLength={5000} placeholder="结合本次地图、资源位置与数量写出理由，并说明还需核查什么。"
            onChange={event=>update({resource:{...resourceAnswer,reason:event.target.value}})}/>
        </label>
      </div>
    </Card>}
    {phaseResults.length>1&&<Card title="对照同一案例各阶段的计算" className={styles.card}>
      <Descriptions size="small" column={1} items={phaseResults}/>
      <p className={styles.caption}>{river?'比较各阶段的峰位与阈值河段前，请核对阈值、经过时间和流速。':'比较图层前请核对模型、阈值和参数。网格峰值为模型计算值。'}</p>
    </Card>}
    {mapReady && (referencePoints.length>0 || monitoring.length>0) && <Card title="布点建议与监测数据分析" className={styles.card}>
      <ReferencePoints points={referencePoints}/>
      <Space wrap className={styles.notice}>
        {referencePoints.length>0 && canReadPlans && <Button target="_blank" rel="opener"
          href={classroomBasePath+roleHref('student',{...labContext,module:'plans',planTab:'points'})}>
          查看本阶段参考布点（新标签页）
        </Button>}
        {monitoring.length>0 && canReadHistory && <Button target="_blank" rel="opener"
          href={classroomBasePath+roleHref('student',{...labContext,module:'history'})}>
          查看本阶段历史监测（新标签页）
        </Button>}
      </Space>
      {monitoring.length>0 && <MonitoringAnswerForm points={landmarks} examples={monitoring} baselines={monitoringBaselines}
        phase={config.phase} version={config.version} answer={observations.monitoring} disabled={locked||busy}
        onChange={monitoring=>update({monitoring})}/>}
    </Card>}
    {(mapReady || locked && lab) && <Card title="实验结论与提交" className={styles.card}>
      <div className={styles.writeup}>
        {!river&&<label className={styles.field}><span>{movementLabel}（从正北顺时针，0–359°）</span>
          <InputNumber aria-label={movementLabel} disabled={locked||busy} value={observations.windTo}
            onChange={value=>update({windTo:value})} min={0} max={359} precision={0}/>
        </label>}
        <label className={styles.field}><span>参数来源、适用范围和局限</span>
          <Input.TextArea aria-label="参数来源、适用范围和局限" rows={3} maxLength={5000} value={observations.basis}
            readOnly={locked||busy} onChange={event=>update({basis:event.target.value})}/>
        </label>
        <label className={styles.field}><span>实验结论（至少20字）</span>
          <Input.TextArea aria-label="实验结论" rows={4} maxLength={5000} value={observations.conclusion}
            readOnly={locked||busy} onChange={event=>update({conclusion:event.target.value})}/>
        </label>
        {!!readings.length && <div>
          <label className={styles.field}><span>引用教学资料</span>
            <Select aria-label="引用教学资料" value={readingAnswer.id||undefined} disabled={locked||busy} allowClear
              options={readings.map(reading=>({value:reading.id,label:readingLabel(reading)}))}
              placeholder="选择一条本阶段资料" onChange={id=>update({reading:{...readingAnswer,id:id||''}})}/>
          </label>
          <label className={`${styles.field} ${styles.notice}`}><span>资料用途说明（至少10字）</span>
            <Input.TextArea aria-label="资料用途说明" value={readingAnswer.explanation} readOnly={locked||busy} rows={3}
              maxLength={5000} placeholder="说明这条资料怎样支持你的地标判读或监测建议。"
              onChange={event=>update({reading:{...readingAnswer,explanation:event.target.value}})}/>
          </label>
        </div>}
      </div>
      {(checked||locked) && <CheckList checks={lab?.checks||[]}/>}
      {!locked && <Space wrap>
        <Button disabled={busy} onClick={()=>save('observations')}>保存草稿并检查</Button>
        <Button type="primary" loading={busy} onClick={()=>save('submit')}>提交教师评阅</Button>
      </Space>}
      {error && !error.duringRun && <Alert className={styles.notice} type="error" showIcon message={error.message}/>}
      {finished && nextStage && <Button type="primary" onClick={()=>onStage(nextStage.id)}>进入{phaseNames[nextStage.phase]}</Button>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
    </Card>}
  </>;
}

function ReferencePoints({points}:{points:ReferencePoint[]}) {
  if (!points.length) return null;
  return <details className={styles.notice}>
    <summary>教师发布时的参考布点（{points.length}）</summary>
    <ul>{points.map(point=><li key={point.id}>
      <strong>{point.name}</strong> · {point.parameter}（{point.unit}） · 每 {point.frequencyMinutes} 分钟 · {point.method}
      <br/><span className={styles.caption}>经度 {point.lon}°，纬度 {point.lat}°</span>
    </li>)}</ul>
  </details>;
}

function MonitoringAnswerForm({points,examples,baselines,phase,version,answer=emptyEvidence,disabled,onChange}:{
  points:Landmark[],examples:ObservationEvidence[],baselines:MonitoringBaseline[],phase:Phase,version:number,
  answer?:MonitoringAnswer,disabled:boolean,onChange:(answer:MonitoringAnswer)=>void
}) {
  const record = examples.find(item=>item.id===answer.measurementId);
  const matches = matchingBaselines(record,baselines);
  const baseline = matches.find(item=>item.id===answer.baselineId);
  return <div className={styles.writeup}>
    <label className={styles.field}><span>拟布点地标</span>
      <Select aria-label="拟布点地标" value={answer.landmarkId||undefined} disabled={disabled} options={points.map(item=>({value:item.id,label:item.properties.name}))}
        onChange={landmarkId=>onChange({...answer,landmarkId})}/>
    </label>
    <label className={styles.field}><span>选用的监测记录</span>
      <Select aria-label="选用的监测记录" value={answer.measurementId||undefined} disabled={disabled} options={examples.map(item=>({value:item.id,label:evidenceLabel(item)}))}
        onChange={measurementId=>onChange({...answer,measurementId,baselineId:undefined})}/>
    </label>
    {baselines.length>0 && <label className={styles.field}><span>较早阶段的对照记录</span>
      <Select aria-label="较早阶段的对照记录" allowClear value={baseline?.id} disabled={disabled||!matches.length}
        placeholder={record?'选择本点位较早记录':'先选用一条本阶段记录'}
        notFoundContent="该点位没有同项目同单位的较早记录"
        options={matches.map(item=>({value:item.id,label:baselineLabel(item)}))}
        onChange={baselineId=>onChange({...answer,baselineId})}/>
      {record && !matches.length && <span className={styles.caption}>此记录无可配对的历史样例，可改选另一条本阶段记录。</span>}
    </label>}
    <label className={styles.field}><span>布点理由（至少10字）</span>
      <Input.TextArea aria-label="布点理由" rows={3} maxLength={5000} readOnly={disabled} value={answer.reason} onChange={e=>onChange({...answer,reason:e.target.value})}/>
    </label>
    <label className={styles.field}><span>监测数据解读（至少10字）</span>
      <Input.TextArea aria-label="监测数据解读" rows={3} maxLength={5000} readOnly={disabled} value={answer.analysis} onChange={e=>onChange({...answer,analysis:e.target.value})}/>
    </label>
    {record && <div>
      <MonitoringEvidenceTable records={baseline?[record,baseline]:[record]} phaseName={phaseNames[phase]} version={version}/>
      {baseline && <MonitoringDifference record={record} baseline={baseline}/>}
    </div>}
  </div>;
}

function ClassroomProgress({api,user,eventId,setup,refresh,onMembers}:{
  api:any,user:any,eventId:string,setup:Setup,refresh:()=>void,onMembers?:()=>void
}) {
  const [origin,setOrigin] = useState('');
  const [rosterOpen,setRosterOpen] = useState(false);
  const [rosterNotice,setRosterNotice] = useState('');
  useEffect(()=>setOrigin(window.location.origin),[]);
  const href = setup.id && setup.published && !setup.closed
    ? classroomBasePath + roleHref('student',{module:'student-diffusion',event:eventId,experiment:setup.id})
    : '';
  const share = href && origin ? new URL(href,origin).href : '';
  const loopback = origin && new URL(origin).hostname === '127.0.0.1';
  const progress = setup.progress;
  const total = progress && Object.values(progress).reduce((sum,count)=>sum+count,0);
  const canAddStudents = !setup.closed && apiAllowed(user,'events.read','GET',`/ops/events/${eventId}`)
    && apiAllowed(user,'events.write','POST',studentRosterPath(eventId));
  return <section className={styles.classroomProgress} aria-label="课堂进度">
    <header><h3>课堂进度</h3><Space wrap>
      {canAddStudents && <Button size="small" onClick={()=>{setRosterNotice('');setRosterOpen(true);}}>批量加入学生</Button>}
      <Button size="small" onClick={refresh}>刷新进度</Button>
    </Space></header>
    {rosterNotice && <p className={styles.caption} role="status">{rosterNotice}</p>}
    {progress && <Space wrap aria-label="学生人数与实验状态">
      <Tag color="cyan">已分配 {total} 人</Tag>
      <Tag>未开始 {progress.notStarted} 人</Tag>
      <Tag>进行中 {progress.draft} 人</Tag>
      <Tag>待评阅 {progress.submitted} 人</Tag>
      <Tag>已退回 {progress.returned} 人</Tag>
      <Tag color="green">已评分 {progress.reviewed} 人</Tag>
    </Space>}
    {total===0 && <p className={styles.caption}>请先把学生加入此事件。{onMembers && <Button type="link" size="small" onClick={onMembers}>分配学生</Button>}</p>}
    {share && <div className={styles.shareExperiment}>
      <Space wrap><Button size="small" href={href} target="_blank" rel="noopener">打开学生实验</Button>
        <Typography.Text copyable={{text:share,tooltips:['复制学生实验链接','已复制']}}>复制学生实验链接</Typography.Text>
      </Space>
      {loopback && <p className={styles.caption}>当前链接仅在这台电脑可用。机房上课时，请从机房地址进入教师端再复制链接。</p>}
    </div>}
    {rosterOpen && canAddStudents && <ClassroomStudentRoster api={api} eventId={eventId} close={()=>setRosterOpen(false)}
      completed={added=>{setRosterOpen(false);setRosterNotice(`已加入 ${added} 名学生。`);refresh();}}/>}
  </section>;
}

function TeacherReadings({api,eventId,kinds,sample,readings,onChange,libraryHref}:{
  api:any,eventId:string,kinds:Setup['readingKinds'],sample:Reading|null,readings:ReadingChoice[],
  onChange:(value:ReadingChoice[])=>void,libraryHref?:string
}) {
  const [kind,setKind] = useState('');
  const [query,setQuery] = useState('');
  const state = useLoad(api,kind?`${base}/reading-choices?${new URLSearchParams({eventId,kind,q:query})}`:null);
  const candidates = (state.data as ReadingChoice[] || []).filter(item=>!readings.some(selected=>selected.id===item.id && selected.version===item.version));
  const add = (item:ReadingChoice) => onChange([...readings.filter(current=>current.id!==item.id),item]);
  const canAdd = (id:string) => readings.length<4 || readings.some(item=>item.id===id);
  return <details className={styles.notice}>
    <summary>指定教学资料（可选）</summary>
    <p className={styles.caption}>最多四条。学生和评阅教师可查看开放时保存的原文和版本。</p>
    {readings.length>0 && <ul className={styles.readingList} aria-label="已选教学资料">{readings.map(item=><li key={item.id}>
      {item.category} · {readingLabel(item)} <Button size="small" aria-label={`移除 ${item.title}`} onClick={()=>onChange(readings.filter(reading=>reading.id!==item.id))}>移除</Button>
    </li>)}</ul>}
    <Space wrap>
      {sample && !readings.some(item=>item.id===sample.id && item.version===sample.version) &&
        <Button disabled={!canAdd(sample.id)} onClick={()=>add(sample)}>添加样例阅读资料</Button>}
      {libraryHref && <Button href={libraryHref} target="_blank" rel="noopener">查看教学数据库（新标签页）</Button>}
    </Space>
    {kinds.length>0 && <div className={`${styles.writeup} ${styles.notice}`}>
      <label className={styles.field}><span>教学资料分类</span>
        <Select aria-label="教学资料分类" value={kind||undefined} placeholder="选择资料分类"
          options={kinds.map(item=>({value:item.key,label:item.name}))} onChange={value=>{setKind(value);setQuery('');}}/>
      </label>
      {kind && <label className={styles.field}><span>检索教学资料</span>
        <Input.Search key={kind} aria-label="检索教学资料" enterButton="搜索" maxLength={100} allowClear
          placeholder="按标题或内容搜索" onSearch={value=>setQuery(value.trim())}/>
      </label>}
      {kind && <label className={styles.field}><span>添加教学资料</span>
        <Select aria-label="添加教学资料" value={undefined} loading={state.loading} placeholder="选择一条已发布资料"
          notFoundContent={state.loading?'正在检索…':'没有匹配的可选资料'}
          options={candidates.map(item=>({value:item.id,label:readingLabel(item),disabled:!canAdd(item.id)}))}
          onChange={id=>{const item=candidates.find(candidate=>candidate.id===id);if(item)add(item);}}/>
      </label>}
    </div>}
    {kind && state.error && <Alert type="error" showIcon message={state.error} action={<Button onClick={state.reload}>重试</Button>}/>}
  </details>;
}

function SetupForm({api,user,eventId,scenarioId,phase,setup,onSaved}:{
  api:any,user:any,eventId:string,scenarioId:string,phase:Phase,setup:Setup,onSaved:()=>void
}) {
  const [config,setConfig] = useState(setup.config);
  const [readings,setReadings] = useState<ReadingChoice[]>(setup.config.readings||[]);
  const currentResources = setup.resourceChoices || [];
  const retiredResources = (setup.config.resources||[]).filter(item=>!currentResources.some(candidate=>candidate.id===item.id));
  const resourceOptions = [...currentResources,...retiredResources];
  const selectedResourceIds = (config.resources||[]).map(item=>item.id);
  const [fields,setFields] = useState(setup.fields);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [presetId,setPresetId] = useState(setup.presets[0]?.id);
  const [copied,setCopied] = useState(false);
  const update = (patch:Partial<Setup['config']>) => setConfig(prev=>({...prev,...patch}));
  const copy = async () => {
    if (!presetId) return;
    setBusy(true);setError('');
    try {
      const params = new URLSearchParams({eventId,scenarioId,phase,copyFrom:presetId});
      const data:Setup = await api(`${base}/setup?${params}`);
      if (data.version !== setup.version) throw new Error('此阶段设置已更新，请刷新后重试。');
      setConfig(data.config);setReadings(data.config.readings||[]);setFields(data.fields);setCopied(true);
    } catch(err:any){setError(err.message);}
    finally{setBusy(false);}
  };
  const chooseModel = async (model:string) => {
    setBusy(true);setError('');
    try {
      const params = new URLSearchParams({eventId,scenarioId,phase,model});
      const data:Setup = await api(`${base}/setup?${params}`);
      if (data.version !== setup.version) throw new Error('此阶段设置已更新，请刷新后重试。');
      const {values,sources,editable} = data.config;
      setConfig(previous=>({...previous,model,values,sources,editable}));
      setFields(data.fields);
    } catch(err:any){setError(err.message);}
    finally{setBusy(false);}
  };
  const save = async (published:boolean) => {
    setBusy(true);setError('');
    try {
      await api(`${base}/config`,{method:'PUT',body:{
        eventId,scenarioId,phase,published,model:config.model,version:setup.version,title:config.title,objective:config.objective,
        instruction:config.instruction,requirements:config.requirements,rubric:config.rubric,
        values:config.values,sources:config.sources,editable:config.editable,required:config.required,comparisonIds:config.comparisonIds,
        demoCaseId:config.demoCaseId,demoCaseVersion:setup.demoCases.find(item=>item.id===config.demoCaseId)?.version,
        monitoringIds:config.monitoringIds,referencePointIds:config.referencePointIds,
        readings:readings.map(({id,version})=>({id,version})),
        resources:config.resources?.map(selection=>{
          const {id,version,recordVersion} = resourceOptions.find(item=>item.id===selection.id) || selection;
          return {id,version,recordVersion};
        })
      }});
      onSaved();
    } catch(err:any){setError(err.message);}
    finally{setBusy(false);}
  };
  return <>
    <Space wrap className={styles.notice}><Tag color={setup.published?'success':'default'}>{setup.published?'已开放':'未开放'}</Tag>
      {setup.version>0 && <Tag>配置 v{setup.version}</Tag>}</Space>
    {error && <Alert className={styles.notice} type="error" message={error} showIcon/>}
    {setup.closed && <Alert className={styles.notice} type="info" message="事件已结案，已有提交仍可评阅。"/>}
    <TeacherReference guidance={setup.teacherReference}/>
    <ClassroomWorksheet scenarioId={scenarioId} model={config.model}/>
    {!setup.closed && setup.presets.length>0 && <Space wrap className={styles.notice}>
      <Select aria-label="已有实验设置" value={presetId} onChange={setPresetId} disabled={busy}
        options={setup.presets.map(item=>({value:item.id,label:`${item.eventName} · ${item.title||phaseNames[phase]} · v${item.version}`}))}/>
      <Button disabled={busy||!presetId} onClick={copy}>沿用上次实验设置</Button>
    </Space>}
    {copied && <Alert className={styles.notice} type="info" showIcon message="设置已填入表单。请核对参数与来源，按需重新选择本事件的专业对照和监测数据，再开放给学生。"/>}
    <fieldset className={styles.form} disabled={busy||setup.closed}>
      <div className={styles.writeup}>
        {([['title','实验名称'],['objective','学习目标'],['instruction','操作指引'],['requirements','提交要求'],['rubric','评分重点']] as const).map(([key,label])=>
          <label className={styles.field} key={key}><span>{label}</span><Input aria-label={label} value={config[key]} maxLength={key==='title'?200:2000} onChange={event=>update({[key]:event.target.value})}/></label>)}
      </div>
      <h3>学生运行模型与参数</h3>
      <label className={styles.field}><span>学生运行模型</span>
        <select className={styles.modelSelect} value={config.model} disabled={busy||setup.closed} onChange={event=>chooseModel(event.target.value)}>
          {setup.modelOptions.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <p className={styles.caption}>{setup.modelOptions?.find(item=>item.id===config.model)?.scope}</p>
      <div className={styles.parameters}>{fields.map(field=><div key={field.key} className={styles.field}>
        <label>{field.label}（{field.unit}）<InputNumber aria-label={field.label} value={config.values[field.key]} min={field.min} max={field.max} step={field.step}
          onChange={value=>update({values:{...config.values,[field.key]:value}})}/></label>
        <Input aria-label={`${field.label}来源`} placeholder="填写来源" value={config.sources[field.key]} maxLength={300}
          onChange={event=>update({sources:{...config.sources,[field.key]:event.target.value}})}/>
        <Checkbox checked={config.editable.includes(field.key)}
          onChange={event=>update({editable:event.target.checked?[...config.editable,field.key]:config.editable.filter(key=>key!==field.key)})}>学生可修改</Checkbox>
      </div>)}</div>
      <h3>追加必做检查</h3>
      <Checkbox.Group options={setup.configurableChecks.filter(item=>phase!=='initial'||item.key!=='monitoringComparison')
        .map(item=>({value:item.key,label:item.label}))} value={config.required}
        onChange={value=>update({required:value as string[]})}/>
      <h3>专业模型对照（可选）</h3>
      <div className={styles.writeup}>{['AFTOX','SLAB'].map(model=>{
        const options = setup.candidates.filter(item=>item.model===model);
        const modelIds = new Set(options.map(item=>item.id));
        return <label className={styles.field} key={model}><span>{model} 对照结果</span>
          <Select aria-label={`${model} 对照结果`} allowClear showSearch optionFilterProp="label" value={config.comparisonIds.find(id=>modelIds.has(id))}
            placeholder="从同阶段的已保存计算中选择" options={fieldOptions(options)}
            onChange={id=>update({comparisonIds:[...config.comparisonIds.filter(candidate=>!modelIds.has(candidate)),...(id?[id]:[])]})}/>
        </label>;
      })}</div>
      {!setup.candidates.length && <p className={styles.caption}>可在「污染物扩散推演」选择此事件和阶段，运行专业模型并保存计算范围。</p>}
      <details className={styles.notice}>
        <summary>关联案例演示与监测练习（可选）</summary>
        <Space wrap className={styles.notice}>
          {pageAllowed(user,'plans') && apiAllowed(user,'monitoring.read','GET',`/ops/events/${eventId}/points`) &&
            <Button target="_blank" rel="noopener" href={classroomBasePath+roleHref('teacher',{
              module:'plans',planTab:'points',event:eventId,returnLab:eventId,labPhase:phase,labScenario:scenarioId
            })}>查看本事件布点方案（新标签页）</Button>}
          {pageAllowed(user,'history') && apiAllowed(user,'monitoring.read','GET',`/ops/events/${eventId}/measurements`) &&
            <Button target="_blank" rel="noopener" href={classroomBasePath+roleHref('teacher',{
              module:'history',event:eventId,returnLab:eventId,labPhase:phase,labScenario:scenarioId
            })}>查看本事件历史监测（新标签页）</Button>}
        </Space>
        <div className={styles.writeup}>
          <label className={styles.field}><span>相关演示案例</span>
            <Select aria-label="相关演示案例" allowClear showSearch optionFilterProp="label" value={config.demoCaseId}
              options={setup.demoCases.map(item=>({value:item.id,label:`${item.name} · v${item.version}`}))}
              onChange={demoCaseId=>update({demoCaseId})}/>
          </label>
          <label className={styles.field}><span>参考布点</span>
            <Select aria-label="参考布点" mode="multiple" showSearch optionFilterProp="label" value={config.referencePointIds}
              options={setup.referencePointChoices.map(item=>({value:item.id,label:`${item.name} · ${item.parameter}（${item.unit}）`}))}
              notFoundContent="本事件暂无可选的已审核点位"
              onChange={referencePointIds=>{if(referencePointIds.length<=6)update({referencePointIds});}}/>
          </label>
          <label className={styles.field}><span>本事件可供分析的数据</span>
            <Select aria-label="本事件可供分析的数据" mode="multiple" showSearch optionFilterProp="label" value={config.monitoringIds}
              options={setup.examples.map(item=>({value:item.id,label:evidenceLabel(item)}))}
              onChange={monitoringIds=>{if(monitoringIds.length<=6)update({monitoringIds});}}/>
          </label>
        </div>
        <p className={styles.caption}>可选最多六个已审核点位和六条质控通过的记录。实验保留发布时的点位、数据来源和记录版本。</p>
        {phase!=='initial' && <p className={styles.caption}>启用跨阶段对照前，先开放较早阶段并配置同点位、同项目、同单位且采样时间更早的记录。</p>}
      </details>
      {(setup.readingKinds.length>0 || setup.sampleReading || readings.length>0) && <TeacherReadings api={api} eventId={eventId}
        kinds={setup.readingKinds} sample={setup.sampleReading} readings={readings} onChange={setReadings}
        libraryHref={pageAllowed(user,'records') && apiAllowed(user,'records.read','GET','/ops/records')
          ? classroomBasePath+roleHref('teacher',{module:'records',event:eventId,returnLab:eventId,labPhase:phase,labScenario:scenarioId}) : undefined}/>}
      {resourceOptions.length>0 && <details className={styles.notice}>
        <summary>指定应急资源（可选）</summary>
        <p className={styles.caption}>最多四项。选择样例资源或已发布库存，实验保留开放时的版本及可用量。</p>
        <label className={styles.field}><span>本阶段应急资源</span>
          <Select aria-label="本阶段应急资源" mode="multiple" showSearch optionFilterProp="label" value={selectedResourceIds}
            options={resourceOptions.map(item=>({value:item.id,disabled:selectedResourceIds.length>=4&&!selectedResourceIds.includes(item.id),label:retiredResources.includes(item)
              ? `${item.name} · 已不可用，请移除` : `${item.name} · ${item.available} ${item.unit} · ${resourceVersionLabel(item)}`}))}
            onChange={ids=>{if(ids.length<=4)update({resources:resourceOptions.filter(item=>ids.includes(item.id))});}}/>
        </label>
      </details>}
    </fieldset>
    <Space wrap className={styles.notice}>
      <Button type="primary" loading={busy} disabled={setup.closed} onClick={()=>save(true)}>{setup.published?'更新开放设置':'开放给学生'}</Button>
      {setup.published && <Button danger disabled={busy} onClick={()=>save(false)}>关闭阶段</Button>}
    </Space>
  </>;
}

const reviewSections = [
  ['lab-review-calculation','计算与地图'], ['lab-review-evidence','学生证据'], ['lab-review-grade','评分反馈']
] as const;

function ReviewForm({api,user,detail,student,onSaved}:Pick<Props,'api'|'user'> & {detail:Detail,student:string,onSaved:()=>void}) {
  const lab = detail.lab!;
  const {config,landmarks} = detail;
  const {scenario,caseVersion,rubric,readings=[],resources=[],referencePoints=[],monitoring=[],monitoringBaselines=[],demoCase} = config.config;
  const answer = lab.observations.monitoring;
  const point = landmarks.find(item=>item.id===answer?.landmarkId);
  const record = monitoring.find(item=>item.id===answer?.measurementId);
  const baseline = matchingBaselines(record,monitoringBaselines).find(item=>item.id===answer?.baselineId);
  const reading = readings.find(item=>item.id===lab.observations.reading?.id);
  const resource = resources.find(item=>item.id===lab.observations.resource?.id);
  const river = Boolean(lab.result?.river);
  const choices = river?riverAnswers:answerOptions;
  const [feedback,setFeedback] = useState(lab.feedback ?? '');
  const [score,setScore] = useState<number|null>(lab.score);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [selected,setSelected] = useState('');
  const readOnly = lab.status!=='submitted';
  const save = async (returned:boolean) => {
    setBusy(true);setError('');
    try{await api(`${base}/${lab.id}/review`,{method:'POST',body:{version:lab.version,returned,feedback,score}});onSaved();}
    catch(err:any){setError(err.message);}
    finally{setBusy(false);}
  };
  return <div className={styles.review}>
    <Descriptions title="提交概况" size="small" column={{xs:1,sm:2}} items={[
      {key:'student',label:'学生',children:student},
      {key:'stage',label:'阶段',children:phaseNames[config.phase]},
      {key:'case',label:'教学案例',children:scenario.name},
      {key:'caseVersion',label:'案例版本',children:lab.input.legacy?'旧提交未记录':caseVersion},
      {key:'config',label:'实验配置',children:lab.configVersion==null?'旧提交未记录':`v${lab.configVersion}`},
      {key:'model',label:'计算模型',children:lab.result?.input?.model || '—'},
      {key:'modelVersion',label:'模型版本',children:lab.result?.source?.version || lab.result?.version || '—'},
      {key:'submitted',label:'提交时间',children:stamp(lab.submittedAt)}
    ]}/>
    <Tag className={styles.reviewStatus}>{statusNames[lab.status]}</Tag>
    <p><strong>评分重点</strong>　{rubric}</p>
    <TeacherReference guidance={detail.teacherReference}/>
    <nav className={styles.reviewNav} aria-label="评阅导航">
      {reviewSections.map(([id,label])=><a key={id} href={`#${id}`} onClick={event=>{
        event.preventDefault();
        const heading = document.getElementById(id);
        heading?.focus({preventScroll:true});
        heading?.scrollIntoView({block:'start'});
      }}>{label}</a>)}
    </nav>
    <section className={styles.reviewSection} aria-labelledby={reviewSections[0][0]}>
      <h3 id={reviewSections[0][0]} tabIndex={-1}>{reviewSections[0][1]}</h3>
      {lab.input.legacy ? <ArchivedParameters lab={lab}/> : <Descriptions title="本次参数" size="small" column={{xs:1,sm:2}}
        items={detail.fields.map(field=>({key:field.key,label:field.label,children:`${lab.input.parameters?.[field.key] ?? '—'} ${field.unit} · ${field.source}`}))}/>}
      {!lab.result && <Alert type="info" message="此历史提交保留原有作答及反馈。"/>}
      <ResultMaps api={api} user={user} detail={detail} onLandmark={setSelected}/>
      {!!lab.observations.landmarks?.length && <ul className={styles.answers} aria-label="学生地标判读">{lab.observations.landmarks.map(item=>{
        const finding = lab.checks.find(check=>check.key==='landmarkMatch')?.judgments?.find(judgment=>judgment.id===item.id);
        return <li key={item.id} className={item.id===selected?styles.selected:''}>
          {landmarks.find(point=>point.id===item.id)?.properties.name} · {choices.find(answer=>answer.value===item.state)?.label}
          {finding && <Tag color={finding.ok?'success':'warning'}>
            {finding.ok?'与图层一致':`图层判读：${choices.find(answer=>answer.value===finding.expected)?.label}`}
          </Tag>}
        </li>;
      })}</ul>}
    </section>
    <section className={styles.reviewSection} aria-labelledby={reviewSections[1][0]}>
      <h3 id={reviewSections[1][0]} tabIndex={-1}>{reviewSections[1][1]}</h3>
      <Descriptions title="实验结论与依据" size="small" column={1} items={[
        ...(!river?[
          {key:'wind',label:'填写的扩散去向',children:lab.observations?.windTo==null?'—':`${lab.observations.windTo}°`},
          {key:'modelWind',label:'模型下风向',children:lab.result?.bearing==null?'—':`${lab.result.bearing}°`}
        ]:[]),
        {key:'basis',label:'来源和局限',children:<span className={styles.readingValue}>{lab.observations.basis||'—'}</span>},
        {key:'conclusion',label:'实验结论',children:<span className={styles.readingValue}>{lab.observations.conclusion||'—'}</span>}
      ]}/>
      <CheckList checks={lab.checks||[]}/>
      {reading && <div className={styles.notice}>
        <h4>学生引用的教学资料</h4>
        <ReadingDetails reading={reading}/>
        <p className={styles.readingValue}>{lab.observations.reading?.explanation || '未填写资料用途。'}</p>
      </div>}
      {resource && <div className={styles.notice}>
        <h4>学生建议使用的应急资源</h4>
        <ResourceEvidenceTable resources={[resource]} centre={scenario}/>
        <p className={styles.readingValue}>{lab.observations.resource?.reason || '未填写资源建议说明。'}</p>
      </div>}
      {demoCase && <p>关联演示案例 · {demoCase.name} v{demoCase.version}</p>}
      <ReferencePoints points={referencePoints}/>
      {answer && <>
        <Descriptions title="学生布点建议与监测数据分析" size="small" column={1} items={[
          {key:'point',label:'拟布点地标',children:point?.properties.name||'—'},
          {key:'reason',label:'布点理由',children:<span className={styles.readingValue}>{answer.reason||'—'}</span>},
          {key:'analysis',label:'数据解读',children:<span className={styles.readingValue}>{answer.analysis||'—'}</span>}
        ]}/>
        {record && <MonitoringEvidenceTable records={baseline?[record,baseline]:[record]} phaseName={phaseNames[config.phase]} version={config.version}/>}
        {record && baseline && <MonitoringDifference record={record} baseline={baseline}/>}
      </>}
    </section>
    <section className={styles.reviewSection} aria-labelledby={reviewSections[2][0]}>
      <h3 id={reviewSections[2][0]} tabIndex={-1}>{reviewSections[2][1]}</h3>
      <div className={styles.writeup}>
        <label className={styles.field}><span>教师反馈</span><Input.TextArea aria-label="教师反馈" readOnly={readOnly||busy} rows={4}
          maxLength={5000} value={feedback} onChange={event=>setFeedback(event.target.value)}/></label>
        <label className={styles.field}><span>成绩（0–100）</span><InputNumber<number> aria-label="成绩" disabled={readOnly||busy} value={score} min={0} max={100} onChange={setScore}/></label>
      </div>
      {error && <Alert type="error" message={error} showIcon/>}
      {!readOnly && <Space wrap><Button disabled={!feedback.trim()||busy} onClick={()=>save(true)}>退回修改</Button>
        <Button type="primary" loading={busy} disabled={score===null||!feedback.trim()} onClick={()=>save(false)}>保存评分</Button></Space>}
    </section>
  </div>;
}

function TeacherExperiment({api,user,eventId,cases,defaultScenarioId,onChange,onChanged}:Pick<Props,'api'|'user'|'onChange'> & {
  eventId:string,cases:{id:string,name:string}[],defaultScenarioId?:string,onChanged:()=>void
}) {
  const {query} = useRouter();
  const startScenario = cases.find(item=>item.id===query.labScenario);
  const [scenarioId,setScenarioId] = useState(startScenario?.id || defaultScenarioId || cases[0]?.id || '');
  const [phase,setPhase] = useState<Phase>(query.labPhase==='middle'||query.labPhase==='late' ? query.labPhase : 'initial');
  const [selectedReview,setSelectedReview] = useState<ReviewEntry|null>(null);
  const reviewId = selectedReview?.id || '';
  const reviewPanel = useRef<HTMLElement>(null);
  const [reviewStatus,setReviewStatus] = useState<ReviewStatus>();
  const [reviewPhase,setReviewPhase] = useState<Phase>();
  const [name,setName] = useState('');
  const [exporting,setExporting] = useState(false);
  const filters = new URLSearchParams({eventId});
  if (reviewStatus) filters.set('status',reviewStatus);
  if (reviewPhase) filters.set('phase',reviewPhase);
  if (name) filters.set('student',name);
  const setup = useLoad(api,scenarioId?`${base}/setup?eventId=${eventId}&scenarioId=${scenarioId}&phase=${phase}`:null);
  const reviews = useLoad(api,`${base}/reviews?${filters}`);
  const review = useLoad(api,reviewId?`${base}/reviews/${reviewId}`:null);
  const reviewReady = Boolean(review.data);
  useEffect(()=>{
    const panel = reviewPanel.current;
    if (!reviewReady || !panel) return;
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  },[reviewId,reviewReady]);
  return <Tabs defaultActiveKey="setup" onChange={key=>{if(key==='reviews')reviews.reload();}} items={[
    {key:'setup',label:'发布与设置',children:<Card title="按案例与阶段开放实验">
      <Space wrap className={styles.notice}>
        <Select aria-label="教学案例" value={scenarioId} options={fieldOptions(cases)} onChange={setScenarioId}/>
        <Select aria-label="事故阶段" value={phase} options={Object.entries(phaseNames).map(([value,label])=>({value,label}))} onChange={setPhase}/>
      </Space>
      <Loaded state={setup}>{(data:Setup)=>{
        const openTool = (target:string) => onChange(target,{event:eventId,returnLab:eventId,labPhase:phase,labScenario:scenarioId});
        return <>
          <ClassroomProgress api={api} user={user} eventId={eventId} setup={data} refresh={setup.reload}
            onMembers={pageAllowed(user,'event-flow')?()=>openTool('event-flow'):undefined}/>
          <SetupForm key={`${scenarioId}:${phase}:${data.version}`} api={api} user={user} eventId={eventId} scenarioId={scenarioId} phase={phase}
            setup={data} onSaved={()=>{setup.reload();onChanged();}}/>
        </>;
      }}</Loaded>
    </Card>},
    {key:'reviews',label:'学生提交与评阅',children:<>
      <Card className={styles.card} title="学生提交">
        <Space wrap className={styles.notice}>
          <Select aria-label="评阅状态" allowClear value={reviewStatus} placeholder="全部状态"
            options={reviewStatuses.map(value=>({value,label:statusNames[value]}))}
            onChange={value=>{setReviewStatus(value);setSelectedReview(null);}}/>
          <Select aria-label="筛选事故阶段" allowClear value={reviewPhase} placeholder="全部阶段"
            options={Object.entries(phaseNames).map(([value,label])=>({value,label}))}
            onChange={value=>{setReviewPhase(value);setSelectedReview(null);}}/>
          <Input.Search aria-label="筛选学生" allowClear maxLength={100} placeholder="输入姓名或账号"
            onSearch={value=>{setName(value.trim());setSelectedReview(null);}}/>
          <Button onClick={reviews.reload}>刷新提交</Button>
          <Button loading={exporting} onClick={async()=>{
            setExporting(true);
            try { await attempt(()=>download(api,`${base}/reviews/export?${filters}`,'扩散实验成绩与反馈.xlsx')); }
            finally { setExporting(false); }
          }}>导出成绩与反馈</Button>
        </Space>
        <Loaded state={reviews}>{(records:ReviewEntry[])=>
          records.length ? <div className={styles.submissions}>{records.map(record=><button key={record.id} type="button"
            aria-pressed={record.id===reviewId} onClick={()=>setSelectedReview(record)}>
            <strong>{record.student}{record.username!==record.student&&`（${record.username}）`}</strong>
            <span>{phaseNames[record.phase]} · {record.title}{record.score!==null&&` · ${record.score} 分`}</span>
            <Tag color={record.status==='submitted'?'processing':'default'}>{statusNames[record.status]}</Tag>
          </button>)}</div> : <Empty description={name||reviewPhase||reviewStatus?'当前筛选条件下暂无提交':'暂无学生提交'}/>}</Loaded>
      </Card>
      {selectedReview && <section ref={reviewPanel} tabIndex={-1} aria-label="查看与评阅"><Card title="查看与评阅">
        <Loaded state={review}>{(data:Detail)=><ReviewForm key={`${data.lab!.id}:${data.lab!.version}`} api={api} user={user}
          detail={data} student={selectedReview.student} onSaved={()=>{review.reload();reviews.reload();}}/>}</Loaded>
      </Card></section>}
    </>}
  ]}/>;
}

export default function StudentDiffusionLab({api,user,e,experimentId,revision,onChange}:Props) {
  const teacher = user.role!=='student';
  const eventId = e?.id || '';
  const available = useLoad(api,`${base}/available${eventId?`?eventId=${eventId}`:''}`,revision);
  const events:EventChoice[] = available.data?.events||[];
  const configs:Entry[] = available.data?.configs||[];
  const lessonPacks:LessonPack[] = available.data?.lessonPacks||[];
  const selectedConfig = configs.find(item=>item.id===experimentId);
  const configId = selectedConfig?.id;
  const detail = useLoad(api,!teacher&&configId?`${base}/${configId}`:null);
  const [sampleDialog,setSampleDialog] = useState<Record<string,unknown>|null>(null);
  const go = (event:string,experiment='') => onChange('student-diffusion',{event,experiment});
  return <div className={styles.workspace}>
    <header className={styles.header}><div>
      <Typography.Title level={2}>{teacher?'扩散实验设置与评阅':'学生污染物扩散实验'}</Typography.Title>
      <p>{teacher?'按事件开放实验阶段，查看学生提交。':'选择已加入的事件，运行模型并提交地图判读。'}</p>
    </div><Button onClick={()=>onChange('subsystem',{subsystem:'spatial'})}>返回一张图教学</Button></header>
    <Card className={styles.card} title="选择事件">
      <Space wrap>
        <Select className={styles.eventSelect} aria-label="选择事件" placeholder={teacher?'选择负责的事件':'选择已加入的事件'} allowClear showSearch optionFilterProp="label"
          loading={available.loading} value={eventId||undefined} options={fieldOptions(events)}
          onChange={value=>go(value||'')}/>
        {!teacher && eventId && configs.length>0 && <Select className={styles.eventSelect} aria-label="选择已开放实验" showSearch optionFilterProp="label"
          placeholder="选择实验阶段" value={configId||undefined} options={configs.map(item=>({value:item.id,
            label:`${item.title} · ${item.status?statusNames[item.status]:phaseNames[item.phase]}${item.published?'':'（已关闭）'}`}))}
          onChange={value=>go(eventId,value)}/>}
        {teacher && pageAllowed(user,'event-flow') && <Button onClick={()=>onChange('event-flow',eventId?{event:eventId}:undefined)}>事件与成员管理</Button>}
        {teacher && lessonPacks.length>0 && <Button onClick={()=>setSampleDialog({
          title:'创建扩散教学样例',
          description:'样例自带三个阶段的任务和监测资料。加入学生后，可分享已开放的实验。',
          fields:[
            f('scenarioId','内置样例','select',lessonPacks.map(item=>({label:item.title,value:item.scenarioId}))),
            f('name','示例事件名称'),
            f('openStages','开放阶段','select',[
              {label:'仅开放事故初期',value:'initial'},
              {label:'开放初、中、后期',value:'all'}
            ])
          ],
          initial:{scenarioId:lessonPacks[0].scenarioId,name:lessonPacks[0].title,openStages:'initial'},
          save:async(input:{name:string,scenarioId:string,openStages:'initial'|'all'})=>{
            const created = await api(`${base}/lesson-pack`,{method:'POST',body:input});
            onChange('student-diffusion',{event:created.id,labScenario:input.scenarioId});
          }
        })}>创建教学样例</Button>}
      </Space>
      {available.data && !events.length && <p className={styles.caption}>{teacher?'请先创建教学事件并分配学生。':'暂未加入教学事件。请联系教师分配。'}</p>}
      {!teacher && available.data && eventId && !configs.length && <p className={styles.caption}>教师尚未开放此事件的扩散实验。</p>}
    </Card>
    {available.error && <Alert className={styles.notice} type="error" showIcon message={available.error} action={<Button size="small" onClick={()=>go('')}>返回事件列表</Button>}/>}
    {!teacher && available.data && experimentId && !configId && <Alert className={styles.notice} type="warning" message="此实验当前不可访问，请选择已开放的阶段。"/>}
    {teacher && eventId && available.data && <TeacherExperiment key={eventId} api={api} user={user} eventId={eventId}
      cases={available.data.cases} defaultScenarioId={configs[0]?.scenarioId} onChange={onChange} onChanged={available.reload}/>}
    {!teacher && configId && <Loaded state={detail}>{(data:Detail)=><StudentExperiment key={configId} api={api} user={user} detail={data}
      entries={configs.filter(item=>item.scenarioId===selectedConfig?.scenarioId)}
      onStage={id=>go(eventId,id)} onStatusChanged={available.reload}/>}</Loaded>}
    <ActionDialog dialog={sampleDialog} close={()=>setSampleDialog(null)} completed={available.reload}/>
  </div>;
}
