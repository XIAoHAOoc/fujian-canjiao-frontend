import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { useRouter } from 'next/router';
import { Alert, Button, Card, Checkbox, Descriptions, Empty, Input, InputNumber, Modal, Select, Space, Tabs, Tag, Typography } from 'antd';
import { ActionDialog, attempt, download, f, Loaded, stamp, useLoad } from './common';
import { classroomBasePath } from './classroom-config';
import { isLabReturnSection, labReturnMessage, roleHref, type LabReturnSection } from './role-routes';
import { apiAllowed, pageAllowed } from './subsystems';
import DiffusionLabMap, { type Landmark, type MapResult, type Scenario } from './diffusion-lab-map';
import type { DiffusionMapCamera } from './diffusion-map-viewport';
import { ResourceEvidenceTable, resourceVersionLabel, type ResourceEvidence } from './lab-resource-reference';
import ClassroomStudentRoster, { studentRosterPath } from './classroom-student-roster';
import { MonitoringDifference, MonitoringEvidenceTable, baselineLabel, evidenceLabel, matchingBaselines,
  type MonitoringBaseline, type ObservationEvidence, type ReferencePoint } from './lab-monitoring-reference';
import styles from '../../styles/student-diffusion-lab.module.css';
import MonitoringExplorer,{type Entry as MonitoringEntry} from './monitoring-explorer';
import StudentSamplingOverlay,{type SampleCatalog,type SampleState,type SampleRequest,type SampleOverlay} from './student-sampling-overlay';
import StudentModelSampleComparison,{type ModelSampleComparison} from './student-model-sample-comparison';
import StudentSampleRunComparison from './student-sample-run-comparison';
import MonitoringReader from './monitoring-reader';
import StudentEvidenceReview from './student-evidence-review';
import StudentEvidenceBoard, { type EvidenceBoardRequest } from './student-evidence-board';
import type {SourceReference,SourceRequest,SourcePairReference,SourcePairRequest,PairStatus,NoteReturnRequest} from './student-exploration-source-link';
import DiffusionReplay, { type ReplayContext, type ReplayHistory } from './diffusion-replay';
import { ControlledWorkspace } from './diffusion-controlled-study';
import type {ConfirmedRun,PredictionHandoff} from './diffusion-investigation';
import StudentToolWorkbench, { type ToolId, type WorkbenchState, type ToolAvailability } from './student-tool-workbench';
import MonitoringPlacement,{type PlacementCatalog,type PlacementState} from './monitoring-placement';
import type {StrategyState,StrategyData} from './monitoring-strategy';
import StudentSamplingPlanComparison,{type SamplingPlanData,type SamplingPlanState} from './student-sampling-plan-comparison';
import ResourceComparison,{type ResourceComparisonState,type ResourceCatalog} from './resource-comparison';
import StudentResourceRunComparison,{type ResourceRunData,type ResourceRunState} from './student-resource-run-comparison';
import StudentPhaseReview from './student-phase-review';
import StudentExplorationRoute,{type ExplorationView,type RouteAction} from './student-exploration-route';
import StudentExperimentNavigation,{type NavigationState,type NavigationAction,useExperimentNavigationFocus,useExperimentNavOffset} from './student-experiment-navigation';
const navEngine=require('../../../local/student-exploration-navigation.cjs');
const linkEngine=require('../../../local/student-exploration-source-link.cjs');
const routeEngine=require('../../../local/student-exploration-route.cjs');
const placementEngine=require('../../../local/student-monitoring-placement.cjs');
const strategyEngine=require('../../../local/student-monitoring-strategy.cjs');
const planEngine=require('../../../local/student-sampling-plan-comparison.cjs');
const resourceRunEngine=require('../../../local/student-resource-run-comparison.cjs');
const resourceEngine=require('../../../local/student-resource-comparison.cjs');
const workbenchEngine=require('../../../local/student-tool-workbench.cjs');
const monitoringAnalysis=require('../../../local/monitoring-explorer.cjs');
const monitoringLocation=require('../../../local/monitoring-location.cjs');
const replayEngine=require('../../../local/diffusion-replay.cjs');
const evidenceBoardEngine=require('../../../local/student-evidence-board.cjs');
const investigationEngine=require('../../../local/diffusion-investigation.cjs');
const samplingEngine=require('../../../local/student-sampling-overlay.cjs');
const modelSampleEngine=require('../../../local/student-model-sample-comparison.cjs');

const base = '/ops/teaching/diffusion';
const phaseNames = {initial:'事故初期',middle:'事故中期',late:'事故后期'};
type Phase = keyof typeof phaseNames;
const followingPhase:Partial<Record<Phase,Phase>> = {initial:'middle',middle:'late'};
const statusNames = {draft:'草稿',submitted:'待评阅',returned:'已退回',reviewed:'已评分'};
type Status = keyof typeof statusNames;
const progressNames = {notStarted:'未开始',...statusNames,draft:'进行中'};
type ProgressStatus = keyof typeof progressNames;
const revisionTargets = {parameters:'模型参数',map:'地图判读',basis:'来源与局限',conclusion:'实验结论'};
type RevisionTarget = keyof typeof revisionTargets;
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
  studentId?:string,eventId?:string,configId?:string,scenarioId?:string,phase?:Phase,
  observations:Observations, checks:Check[], result:MapResult|null, configVersion:number|null, submittedAt:string|null,
  revisionTarget?:RevisionTarget|null,
  previousRun?:{parameters:Values,result:MapResult}|null
};
type Detail = {
  config:{id:string,eventId:string,version:number,phase:Phase,published:boolean,config:Settings},
  lab:Lab|null, fields:Field[], landmarks:Landmark[], closed?:boolean, teacherReference?:string|null
};
type Values = Record<string,number|null>;
type Entry = {id:string,eventId:string,title:string,phase:Phase,scenarioId:string,published:boolean,status:Status|null,revisionTarget?:RevisionTarget,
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
  progress:Record<ProgressStatus,number>, roster:{id:string,name:string,username:string,status:ProgressStatus}[]
};
type ReviewEntry = {id:string,status:ReviewStatus,student:string,username:string,phase:Phase,title:string,score:number|null};
type ExitGuard = (leave:()=>void)=>void;
type Props = {api:any,user:any,onChange:(target:string,params?:Record<string,string>)=>void,e?:{id:string},experimentId?:string,
  revision:number,onExitGuardChange:(guard:ExitGuard|null)=>void};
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

function ReadingDetails({reading,href,fromStudentLab=false,action}:{
  reading:Reading,href?:string,fromStudentLab?:boolean,action?:ReactNode
}) {
  return <details className={styles.reading}>
    <summary>{readingLabel(reading)}</summary>
    <Descriptions size="small" column={1} items={[
      {key:'source',label:'资料来源',children:reading.url ? <a href={reading.url} target="_blank" rel="noreferrer">{reading.source}</a> : reading.source},
      ...reading.fields.map(field=>({key:field.key,label:field.label,children:<span className={styles.readingValue}>{field.value}</span>}))
    ]}/>
    {(href || action) && <Space wrap>
      {action}
      {href && <Button href={href} target="_blank" rel={fromStudentLab?'opener':'noopener'}>查看资料库现行版本（新标签页）</Button>}
    </Space>}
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

const checkFields:Partial<Record<string,string>> = {
  map:'map', landmarks:'map', conclusion:'conclusion', basis:'basis', wind:'wind',
  monitoring:'monitoring', monitoringComparison:'monitoring', reading:'reading', resource:'resource'
};

function CheckList({ checks,onLocate }: {checks:Check[],onLocate?:(field:string)=>void}) {
  if (!checks.length) return null;
  return <ul className={styles.checks} aria-label="自动检查结果">{checks.map(check=>{
    const field = checkFields[check.key];
    return <li key={check.key}><Tag color={check.ok?'success':check.required?'error':'warning'}>
      {check.ok?'通过':check.required?'待完成':'讲评参考'}
    </Tag>{check.label}
      {!check.ok && check.required && field && onLocate &&
        <Button type="link" size="small" aria-label={`去补填：${check.label}`} onClick={()=>onLocate(field)}>去补填</Button>}
    </li>;
  })}</ul>;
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
  const interpretation=monitoringAnalysis.compareRuns(previous,{parameters:lab.input.parameters,result},fields);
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
    {interpretation&&<div className={styles.pendingParameters} aria-label="模型结果变化判读">
      <strong>模型结果变化判读</strong>
      <p className={styles.caption}>{interpretation.controlled
        ? `两次计算只修改了「${interpretation.changed[0].label}」，模型、单位和阈值一致，适合开展单变量对照。`
        : interpretation.changed.length===0?'没有记录到参数差异，不能据此归因。'
        : `共修改 ${interpretation.changed.length} 项参数；${interpretation.sameModel&&interpretation.sameUnit&&interpretation.sameThreshold?'多项条件变化时不宜归因于单一参数。':'模型、浓度单位或阈值口径存在差异/缺失，请分别判读。'}`}</p>
      {interpretation.difference!==null&&<p>图示计算峰值变化（本次 − 上次）：<strong>{interpretation.difference>0?'+':''}{interpretation.difference} {interpretation.unit}</strong>。</p>}
      <small>这是已运行模型的结果对照，不是实测数据或实际污染范围判断；仍需说明模型假设与计算覆盖范围。</small>
    </div>}
    {thresholds.every(level=>level!=='—') && thresholds[0]!==thresholds[1] && <p className={styles.caption}>
      两次浓度阈值不同。若要比较其他参数的影响，请统一阈值后再运行。
    </p>}
  </>;
}

function ResultMaps({ api,user,detail,onLandmark,onLayer,selectedId,activeLayer,afterMap,onProfileLandmark,frameRef,camera,sampling,samplingPanel }:Pick<Props,'api'|'user'> & {
  detail:Detail,onLandmark:(id:string)=>void,onLayer?:(id:string)=>void,selectedId:string,activeLayer?:string,afterMap?:ReactNode,
  onProfileLandmark?:(id:string)=>void,frameRef?:Ref<HTMLDivElement>,camera?:DiffusionMapCamera,
  sampling?:SampleOverlay,samplingPanel?:ReactNode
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
    <Tabs defaultActiveKey="gas" activeKey={activeLayer} onChange={onLayer} items={maps.map(item=>({
      key:item.key,label:item.label,children:<>
        {item.note && <p className={styles.caption}>{item.note}</p>}
        <DiffusionLabMap api={api} user={user} scenario={scenario} result={item.result} landmarks={landmarks} onLandmark={onLandmark}
          companion={'companion' in item?item.companion:undefined} selectedId={selectedId}
          compareProfile={item.key==='gas'} afterMap={item.key===activeLayer?afterMap:undefined} onProfileLandmark={onProfileLandmark}
          camera={item.key==='gas'||item.key==='previous'?camera:undefined} cameraActive={item.key===activeLayer}
          frameRef={item.key===activeLayer?frameRef:undefined}
          sampling={item.key==='gas'?sampling:undefined} samplingPanel={item.key==='gas'?samplingPanel:undefined}/>
      </>
    }))}/>
  </>;
}

type PhaseResult = NonNullable<Entry['result']>;
type StageFocus = 'navigation'|'map'|'feedback';

function PhaseComparison({entries,currentId,lab,busy,onStage}:{
  entries:Entry[],currentId:string,lab:Lab|null,busy:boolean,onStage:(id:string,focus:StageFocus)=>void
}) {
  const result = lab?.result;
  const level = lab?.input.parameters?.level ?? result?.input?.mapping?.level;
  const stages = entries.flatMap(entry=>{
    const summary = entry.id===currentId && result?.maximum!=null && level!=null ? {
      bearing:result.bearing ?? null, riverCentre:result.river?.centreDistance ?? null,
      riverInterval:result.river?.interval ?? null, maximum:result.maximum, threshold:level,
      model:result.input?.model ?? null, unit:result.unit
    } : entry.result;
    return summary ? [{...entry,result:summary}] : [];
  });
  if (stages.length<2) return null;

  const isRiver = (run:PhaseResult) => run.riverCentre!=null;
  const unit = (run:PhaseResult) => run.unit || (isRiver(run)?'mg/L':'mg/m³');
  const model = (run:PhaseResult) => run.model || '未记录';
  const threshold = (run:PhaseResult) => `${run.threshold} ${unit(run)}`;
  const distance = (value:number) => `${value.toLocaleString('zh-CN',{maximumFractionDigits:1})} m`;
  const rows:{label:string,cell:(run:PhaseResult)=>string}[] = [
    {label:'模型',cell:model},
    {label:'浓度阈值',cell:threshold}
  ];
  if (stages.some(({result:run})=>!isRiver(run))) {
    rows.push({label:'下风向',cell:run=>run.bearing==null?'—':`${run.bearing}°`});
  }
  if (stages.some(({result:run})=>isRiver(run))) {
    rows.push({label:'理论峰位',cell:run=>run.riverCentre==null?'—':distance(run.riverCentre)});
    rows.push({label:'阈值河段',cell:run=>!isRiver(run)?'—':run.riverInterval
      ? `${distance(run.riverInterval[0])} 至 ${distance(run.riverInterval[1])}` : '图示段未达到阈值'});
  }
  rows.push({label:stages.every(({result:run})=>isRiver(run))?'图示河段峰值':'图示计算峰值',
    cell:run=>`${run.maximum.toPrecision(4)} ${unit(run)}`});
  const unlikeModels = new Set(stages.map(({result:run})=>model(run))).size>1;
  const unlikeThresholds = new Set(stages.map(({result:run})=>threshold(run))).size>1;
  return <Card className={styles.card}>
    <table className={`${styles.runComparison} ${styles.phaseComparison}`}>
      <caption>对照同一案例各阶段的计算</caption>
      <thead><tr><th scope="col">项目</th>{stages.map(({id,phase})=><th key={id} scope="col" aria-current={id===currentId?'page':undefined}>
        {id===currentId ? <>{phaseNames[phase]}<small>当前阶段</small></> : <Button type="link" disabled={busy}
          aria-label={`打开${phaseNames[phase]}地图`} onClick={()=>onStage(id,'map')}>{phaseNames[phase]}</Button>}
      </th>)}</tr></thead>
      <tbody>{rows.map(({label,cell})=><tr key={label}><th scope="row">{label}</th>
        {stages.map(({id,result:run})=><td key={id} className={id===currentId?styles.phaseCurrent:undefined}>{cell(run)}</td>)}</tr>)}</tbody>
    </table>
    {unlikeModels && <p className={styles.caption}>各阶段采用的模型不同。比较前请核对模型的适用条件和浓度单位。</p>}
    {unlikeThresholds && <p className={styles.caption}>各阶段采用的浓度阈值不同。比较范围时，请同时说明各图所用的阈值。</p>}
  </Card>;
}

type StudentExperimentContext = Pick<Props,'api'|'user'|'onExitGuardChange'> & {
  entries:Entry[],onStage:(id:string,focus?:StageFocus)=>void,takeStageFocus:(id:string)=>StageFocus|undefined,
  phaseList:{loading:boolean,error:string,reload:()=>void},eventClosed:boolean
};

function StudentExperiment({api,user,detail,entries,onStage,phaseList,eventClosed,onExitGuardChange,takeStageFocus}:StudentExperimentContext & {detail:Detail}) {
  const {config,fields,landmarks} = detail;
  const {query:{labSection}} = useRouter();
  const {scenario,objective,instruction,requirements,plan,caseVersion} = config.config;
  const puff = config.config.model==='本地高斯烟团';
  const river = config.config.model==='河流一维对流扩散';
  const choices = river?riverAnswers:answerOptions;
  const movementLabel = puff?'烟团移动方向':'烟羽扩散去向';
  const [lab,setLab] = useState(detail.lab);
  const workbenchScope=JSON.stringify([user.id,config.eventId,config.id,config.phase,config.version,scenario.id,config.config.model]);
  const boardScope=JSON.stringify([workbenchScope,lab?.id??null]);
  const sampleScope=JSON.stringify([boardScope,lab?.result?.id??null]);
  const [sampleState,setSampleState]=useState<SampleState>(()=>samplingEngine.fresh(sampleScope));
  const [domainScope,setDomainScope]=useState<string|null>(null);
  const [sampleRequest,setSampleRequest]=useState<SampleRequest|null>(null);
  const sampleSequence=useRef(0);
  const detailSequence=useRef(0);
  const [sourceRequest,setSourceRequest]=useState<SourceRequest|null>(null);
  const [notePair,setNotePair]=useState<SourcePairRequest|null>(null);
  const [noteReturnRequest,setNoteReturnRequest]=useState<NoteReturnRequest|null>(null);
  const [noteOrigin,setNoteOrigin]=useState<{scope:string;noteId:number}|null>(null);
  useEffect(()=>{setNoteOrigin(previous=>previous?.scope===boardScope?previous:null);setNotePair(previous=>previous?.scope===boardScope?previous:null);},[boardScope]);
  const [sampleFocus,setSampleFocus]=useState(0);
  const handledSampleFocus=useRef(0);
  const [navigation,setNavigation]=useState<NavigationState>(()=>navEngine.fresh(boardScope));
  const experimentRef=useRef<HTMLDivElement>(null),navRef=useRef<HTMLDivElement>(null);
  useEffect(()=>setNavigation(previous=>navEngine.current(previous,boardScope)),[boardScope]);
  const [toolState,setToolState]=useState<WorkbenchState>(()=>workbenchEngine.fresh(workbenchScope));
  const activeTool:ToolId|null=workbenchEngine.current(toolState,workbenchScope).active;
  const [monitoringAnalysisNeedsReview,setMonitoringAnalysisNeedsReview]=useState(false);
  const [monitoringReasonNeedsReview,setMonitoringReasonNeedsReview]=useState(false);
  const [resourceReasonNeedsReview,setResourceReasonNeedsReview]=useState(false);
  const [boardRequest,setBoardRequest]=useState<EvidenceBoardRequest|null>(null);
  const boardSequence=useRef(0);
  const runSequence=useRef(0);
  const [confirmedRun,setConfirmedRun]=useState<ConfirmedRun|null>(null);
  const replayContext:ReplayContext = useMemo(()=>({
    studentId:user.id,eventId:config.eventId,configId:config.id,configVersion:config.version,
    scenarioId:scenario.id,phase:config.phase,model:config.config.model,fieldKeys:fields.map(field=>field.key)
  }),[user.id,config.eventId,config.id,config.version,scenario.id,config.phase,config.config.model,fields]);
  const [replayHistory,setReplayHistory] = useState<ReplayHistory>(()=>replayEngine.capture(null,detail.lab,replayContext));
  const replayScope = replayEngine.identity(replayContext,lab);
  const placementScope=replayScope??boardScope;
  const [placementState,setPlacementState]=useState<PlacementState>(()=>placementEngine.fresh(placementScope));
  const [strategyState,setStrategyState]=useState<StrategyState>(()=>strategyEngine.fresh(placementScope));
  const [planState,setPlanState]=useState<SamplingPlanState>(()=>planEngine.fresh(placementScope));
  const [resourceRunState,setResourceRunState]=useState<ResourceRunState>(()=>resourceRunEngine.fresh(placementScope));
  const [resourceState,setResourceState]=useState<ResourceComparisonState>(()=>resourceEngine.fresh(placementScope));
  // The owner/config/version gate also applies at render time, before effects.
  const replayFrames = replayScope && replayHistory.scope===replayScope && replayHistory.frames.at(-1)?.id===lab?.result?.id ? replayHistory.frames : [];
  useEffect(()=>setReplayHistory(previous=>replayEngine.capture(previous,lab,replayContext)),[lab,replayContext]);
  const [observations,setObservations] = useState<Observations>(()=>({...blank(),...detail.lab?.observations}));
  const savedObservations = useRef(observations);
  const [values,setValues] = useState<Values>(()=>Object.fromEntries(fields.map(field=>[field.key,
    detail.lab?.input.legacy ? field.value : detail.lab?.input.parameters?.[field.key] ?? field.value])));
  const [pointId,setPointId] = useState('');
  const [readingNeedsReview,setReadingNeedsReview] = useState(false);
  const [phaseRefreshRequested,setPhaseRefreshRequested] = useState(false);
  const mapAnswers = useRef<HTMLDivElement>(null);
  const phaseNavigation = useRef<HTMLElement>(null);
  const [layer,setLayer] = useState('gas');
  const mapCamera = useRef<DiffusionMapCamera['current']>(null);
  const [evidencePointId,setEvidencePointId] = useState('');
  const restoreMapFocus = useRef(false);
  const fieldPrefix = useId();
  const [busy,setBusy] = useState(false);
  const [runRequestId,setRunRequestId] = useState<string|null>(null);
  const unconfirmedSubmission = useRef<Observations|null>(null);
  const [error,setError] = useState<{message:string,duringRun:boolean}|null>(null);
  const [notice,setNotice] = useState('');
  const [exitAction,setExitAction] = useState<{leave:()=>void}|null>(null);
  const [exitSaveFailed,setExitSaveFailed] = useState(false);
  const [checked,setChecked] = useState(()=>Boolean(detail.lab?.observations?.mapViewed || detail.lab?.observations?.landmarks?.length ||
    detail.lab?.observations?.basis || detail.lab?.observations?.conclusion || detail.lab?.observations?.windTo!=null));
  const [visibleChecks,setVisibleChecks] = useState<Check[]|undefined>(()=>checked?detail.lab?.checks:undefined);
  const point = landmarks.find(item=>item.id===pointId);
  const answer = observations.landmarks.find(item=>item.id===pointId);
  const currentEntry = entries.find(item=>item.id===config.id);
  const stageClosed = eventClosed || !!detail.closed || !(currentEntry?.published ?? config.published);
  const locked = stageClosed || lab?.status==='submitted' || lab?.status==='reviewed';
  const changedFields = lab?.result ? fields.filter(field=>values[field.key]!==lab.input.parameters[field.key]) : [];
  const changed = changedFields.length>0;
  const parametersDirty = lab?.result && !lab.input.legacy ? changed : fields.some(field=>values[field.key]!==field.value);
  const observationsDirty = observations!==savedObservations.current &&
    JSON.stringify(observations)!==JSON.stringify(savedObservations.current);
  const dirty = observationsDirty || !locked && (parametersDirty || !!runRequestId);
  const writingDisabled = locked || busy || !!runRequestId;
  useEffect(()=>{
    if (!dirty) return;
    onExitGuardChange(leave=>{
      setExitSaveFailed(false);
      setExitAction(current=>current ?? {leave});
    });
    const warn = (event:BeforeUnloadEvent) => {event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return ()=>{
      onExitGuardChange(null);
      window.removeEventListener('beforeunload',warn);
    };
  },[dirty,onExitGuardChange]);
  useEffect(()=>{
    const focus = takeStageFocus(config.id);
    if (!focus) return;
    const section = focus==='map'?'map-section':focus==='feedback'?'feedback':null;
    const sectionTarget = section && document.getElementById(`${fieldPrefix}-${section}`);
    const target = sectionTarget || phaseNavigation.current;
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:sectionTarget?'start':'nearest'});
  },[config.id,fieldPrefix,takeStageFocus]);
  const focusReferenceSection = useCallback((section:LabReturnSection) => {
    const target = document.getElementById(`${fieldPrefix}-${section}`) ?? document.getElementById(`${fieldPrefix}-case`);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'start'});
  },[fieldPrefix]);
  useEffect(()=>{
    if (isLabReturnSection(labSection)) focusReferenceSection(labSection);
  },[labSection,focusReferenceSection]);
  useEffect(()=>{
    const restoreFocus = ({origin,data}:MessageEvent) => {
      if (origin===window.location.origin && data?.type===labReturnMessage && data.event===config.eventId &&
          data.experiment===config.id && isLabReturnSection(data.section)) focusReferenceSection(data.section);
    };
    window.addEventListener('message',restoreFocus);
    return ()=>window.removeEventListener('message',restoreFocus);
  },[config.eventId,config.id,focusReferenceSection]);
  const finished = lab?.status==='submitted'||lab?.status==='reviewed';
  const nextStage = !eventClosed && !detail.closed && entries.find(item=>item.published&&item.phase===followingPhase[config.phase]);
  const canReadMonitoring = apiAllowed(user,'teaching-diffusion.read','GET',`${base}/${config.id}/monitoring`);
  const canReadHistory = pageAllowed(user,'history') && canReadMonitoring;
  const canReadPlans = pageAllowed(user,'plans') && canReadMonitoring;
  const canReadCases = pageAllowed(user,'cases') && apiAllowed(user,'cases.read','GET','/ops/cases') &&
    apiAllowed(user,'teaching-diffusion.read','GET',`${base}/${config.id}/demo`);
  const { referencePoints=[],monitoring=[],monitoringBaselines=[],readings=[],resources=[],demoCase } = config.config;
  const sampleCatalog:SampleCatalog=useMemo(()=>samplingEngine.catalog(monitoring),[monitoring]);
  const currentSample:SampleState=samplingEngine.current(sampleState,sampleScope,sampleCatalog);
  useEffect(()=>setSampleState(prev=>samplingEngine.current(prev,sampleScope,sampleCatalog)),[sampleScope,sampleCatalog]);
  const tools:ToolAvailability[]=useMemo(()=>workbenchEngine.availability({recordCount:monitoring.length,frameCount:replayFrames.length,hasLab:!!lab}),[monitoring.length,replayFrames.length,!!lab]);
  const labContext = {event:config.eventId,returnLab:config.eventId,experiment:config.id};
  const canReadRecords = pageAllowed(user,'records') && apiAllowed(user,'records.read','GET','/ops/records');
  const canReadResources = pageAllowed(user,'resources') && apiAllowed(user,'teaching-diffusion.read','GET',`${base}/${config.id}/resources`);
  const readingAnswer = observations.reading || emptyReading;
  const resourceAnswer = observations.resource || emptyResource;
  const monitoringAnswer = observations.monitoring || emptyEvidence;
  const pick = useCallback((id:string)=>setPointId(id),[]);
  const focusMap = useCallback(()=>{
    mapAnswers.current?.focus({preventScroll:true});
    mapAnswers.current?.scrollIntoView({block:'nearest'});
  },[]);
  const pickFromMap = useCallback((id:string)=>{pick(id);focusMap();},[pick,focusMap]);
  useEffect(()=>{
    if (layer!=='gas' || !restoreMapFocus.current) return;
    // Wait for the reactivated tab to remove its hidden class before moving focus.
    const frame = requestAnimationFrame(()=>{
      restoreMapFocus.current=false;
      focusMap();
    });
    return ()=>cancelAnimationFrame(frame);
  },[layer,focusMap]);
  const goToCurrentMap = () => {
    if (layer==='gas') focusMap();
    else {
      restoreMapFocus.current=true;
      setLayer('gas');
    }
  };
  const fieldId = (name:string) => `${fieldPrefix}-${name}`;
  const focusField = (name:string, block:ScrollLogicalPosition='center') => {
    const target = document.getElementById(fieldId(name));
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block});
  };
  const cancelNavigation=()=>{setNavigation(previous=>navEngine.cancel(previous,boardScope));setSampleRequest(null);setSourceRequest(null);setNotePair(null);setNoteReturnRequest(null);};
  const openTool = (id:ToolId,scroll=true) => {
    if(!tools.some(tool=>tool.id===id&&tool.ready))return;
    cancelNavigation();
    setToolState(previous=>workbenchEngine.activate(previous,workbenchScope,id,tools));
    if(scroll)focusField('tool-workbench','start');
  };
  const locateCheckField = (field:string) => {
    if (field==='map') goToCurrentMap();
    else focusField(field);
  };
  const changeParameter = (key:string,value:number|null) => {
    setValues(previous=>({...previous,[key]:value}));
    setChecked(false);
    setNotice('');
  };
  const update = (patch:Partial<Observations>) => {setObservations(prev=>({...prev,...patch}));setChecked(false);setNotice('');};
  const save = async (action:'run'|'observations'|'submit') => {
    if (action!=='run' && runRequestId) return false;
    setBusy(true);setError(null);setNotice('');
    try {
      const path = `${base}/${config.id}`;
      let saved:Lab|undefined;
      if (action==='submit' && unconfirmedSubmission.current) {
        const current:Detail = await api(path);
        if (current.lab?.status==='submitted' || current.lab?.status==='reviewed') {
          if (unconfirmedSubmission.current!==observations) {
            setError({message:'服务器已有提交。请复制本页补充的内容，再刷新查看已提交版本。',duringRun:false});
            return false;
          }
          saved=current.lab;
        } else if (current.lab?.version!==lab?.version) {
          setError({message:'服务器上的实验记录已更新。请复制本页填写的内容，再刷新核对后提交。',duringRun:false});
          return false;
        }
        unconfirmedSubmission.current=null;
      }
      // getRandomValues is also available on the classroom's private HTTP address.
      const requestId = action==='run' ? runRequestId ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
        byte=>byte.toString(16).padStart(2,'0')).join('') : undefined;
      if (requestId) setRunRequestId(requestId);
      const body = action==='run'
        ? {version:lab?.version ?? 0, configVersion:config.version, model:config.config.model,
          runRequestId:requestId,
          parameters:Object.fromEntries(fields.filter(field=>field.editable).map(field=>[field.key,values[field.key]])),
          ...(observationsDirty && {observations})}
        : {version:lab?.version,observations};
      const next:Lab = saved ?? (await api(`${path}/${action}`,{method:action==='observations'?'PUT':'POST',body})).lab;
      if (action==='run') {
        setRunRequestId(null);
        const scope=replayEngine.identity(replayContext,next);
        if(scope&&next.result?.id)setConfirmedRun({scope,sequence:++runSequence.current,id:next.result.id});
      }
      unconfirmedSubmission.current=null;
      setLab(next);
      setReplayHistory(previous=>replayEngine.capture(previous,next,replayContext));
      savedObservations.current = {...blank(),...next.observations};
      setObservations(savedObservations.current);
      setChecked(action!=='run');
      setVisibleChecks(action==='run'?undefined:next.checks);
      if(action==='run') setLayer('gas');
      if (action==='run'||next.status!==lab?.status) phaseList.reload();
      setNotice(action==='run'?(changed?'新计算和草稿已保存。请重新判读本次地图，并核对已有结论。'
        :river?'计算已保存。请在河道图中选择判读断面。':'计算已保存。请在地图中选择假设地标。')
        :action==='observations'?'草稿已保存，检查结果已更新。':'实验已提交，请在此页查看反馈。');
      return true;
    } catch(err:any) {
      if (action==='run' && (err.status==null || err.status>=500)) {
        setError({message:'暂时无法确认计算是否已保存。恢复连接后，点击「重试本次计算」取回结果。',duringRun:true});
      } else if (action==='run') {
        setRunRequestId(null);
        setError({message:err.status===409?(changed?'实验记录或阶段状态已更新。请先还原参数，复制本页未保存的笔记，再刷新核对。'
          :'实验记录或阶段状态已更新。请先复制本页未保存的笔记，再刷新核对。'):err.message,duringRun:true});
      } else if (action==='submit' && (err.status==null || err.status===409 || err.status>=500)) {
        unconfirmedSubmission.current ??= observations;
        setError({message:'暂时无法确认是否已提交。请保留本页，恢复连接后再次点击「提交教师评阅」核对。',duringRun:false});
      } else if (action==='submit' && err.status===400 && Array.isArray(err.data?.checks)) {
        setVisibleChecks(err.data.checks);
        setChecked(true);
        setNotice(err.message);
      } else setError({message:err.message,duringRun:false});
    }
    finally {setBusy(false);}
    return false;
  };
  const mapReady = !!lab?.result && !changed;
  const placementFrame=mapReady?replayFrames.at(-1):undefined;
  const sampleAvailable=!!placementFrame&&sampleCatalog.positions.length>0;
  const sampleComparison:ModelSampleComparison|null=useMemo(()=>sampleAvailable&&currentSample.enabled?
    modelSampleEngine.compare(placementFrame,sampleCatalog,landmarks):null,[sampleAvailable,currentSample.enabled,placementFrame,sampleCatalog,landmarks]);
  const domainVisible=!!sampleComparison?.domain&&domainScope===sampleScope;
  const setDomainVisible=(enabled:boolean)=>setDomainScope(enabled&&sampleComparison?.domain?sampleScope:null);
  useEffect(()=>{setDomainScope(prev=>prev===sampleScope&&sampleAvailable&&currentSample.enabled&&sampleComparison?.domain?prev:null);},
    [sampleScope,sampleAvailable,currentSample.enabled,sampleComparison?.domain]);
  const closeSample=()=>{
    setDomainScope(null);
    setSampleState(prev=>samplingEngine.setOpen(prev,sampleScope,sampleCatalog,false));
    document.getElementById(fieldId('map-section'))?.focus({preventScroll:true});
  };
  const toggleSample=()=>{if(sampleAvailable){
    if(currentSample.enabled)closeSample();
    else setSampleState(prev=>samplingEngine.setOpen(prev,sampleScope,sampleCatalog,true));
  }};
  const selectSamplePosition=(id:string)=>setSampleState(prev=>samplingEngine.selectPosition(prev,sampleScope,sampleCatalog,id));
  useEffect(()=>{
    if(sampleFocus<=handledSampleFocus.current||layer!=='gas'||!sampleAvailable||!currentSample.enabled)return;
    const frame=requestAnimationFrame(()=>{
      const target=document.getElementById(`${fieldPrefix}-sample-overlay`);
      if(!target)return;
      handledSampleFocus.current=sampleFocus;
      target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[sampleFocus,layer,sampleAvailable,currentSample.enabled,fieldPrefix]);
  const onSampleMarker=(id:string)=>{selectSamplePosition(id);setSampleFocus(n=>n+1);};
  const openSampleEvidence=()=>{
    if(!sampleAvailable||layer!=='gas')return;
    const request:SampleRequest|null=samplingEngine.request(currentSample,sampleScope,sampleCatalog,++sampleSequence.current);
    if(!request)return;
    openTool('monitoring',false);setEvidencePointId('');setSampleRequest(request);
    startNavigation('monitoring',request.sequence);
  };
  const canLocateSample=(entry:MonitoringEntry)=>sampleAvailable&&!!samplingEngine.resolve(sampleCatalog,samplingEngine.reference(entry));
  const locateSample=(entry:MonitoringEntry)=>{
    if(!canLocateSample(entry))return;
    setSampleState(prev=>samplingEngine.locate(prev,sampleScope,sampleCatalog,samplingEngine.reference(entry)));
    setLayer('gas');setSampleFocus(n=>n+1);
  };
  useEffect(()=>{setSampleRequest(prev=>prev&&(prev.scope!==sampleScope||!sampleAvailable)?null:prev);},[sampleScope,sampleAvailable]);
  const placementCatalog:PlacementCatalog|null=useMemo(()=>placementFrame?placementEngine.catalog({
    scenario,frame:placementFrame,landmarks,records:monitoring,baselines:monitoringBaselines,referencePoints
  }):null,[placementFrame,scenario,landmarks,monitoring,monitoringBaselines,referencePoints]);
  const strategyData:StrategyData|null=useMemo(()=>placementCatalog?strategyEngine.series(replayFrames,placementCatalog,
    placementEngine.view(placementState,placementScope,placementCatalog)):null,[replayFrames,placementCatalog,placementState,placementScope]);
  useEffect(()=>setStrategyState(previous=>strategyEngine.reconcile(previous,placementScope,strategyData)),[placementScope,strategyData]);
  const planActive=planEngine.hasDraft(planState,placementScope);
  const planRuns=useMemo(()=>planActive&&placementFrame?planEngine.runs(replayFrames,placementFrame.id):null,
    [planActive,placementFrame,replayFrames]);
  const planData:SamplingPlanData|null=useMemo(()=>planRuns&&placementCatalog?planEngine.catalog(planRuns,placementCatalog,
    placementEngine.view(placementState,placementScope,placementCatalog)):null,[planRuns,placementCatalog,placementState,placementScope]);
  useEffect(()=>setPlanState(previous=>planEngine.reconcile(previous,placementScope,planData)),[placementScope,planData]);
  const resourceCatalog:ResourceCatalog|null=useMemo(()=>placementFrame?resourceEngine.catalog({scenario,frame:placementFrame,
    resources,landmarks,placementCatalog,targetIds:[monitoringAnswer.landmarkId,...placementEngine.view(placementState,placementScope,placementCatalog)
      .flatMap((row:{point:{id:string}|null})=>row.point?[row.point.id]:[])]}):null,
    [placementFrame,scenario,resources,landmarks,placementCatalog,placementState,placementScope,monitoringAnswer.landmarkId]);
  useEffect(()=>setResourceState(previous=>resourceEngine.reconcile(previous,placementScope,resourceCatalog)),[placementScope,resourceCatalog]);
  const resourceRunActive=resourceRunEngine.hasDraft(resourceRunState,placementScope);
  const resourceRunData:ResourceRunData|null=useMemo(()=>resourceRunActive&&placementFrame&&resourceCatalog?
    resourceRunEngine.catalog(replayFrames,placementFrame.id,resourceCatalog):null,
    [resourceRunActive,placementFrame,resourceCatalog,replayFrames]);
  useEffect(()=>setResourceRunState(previous=>resourceRunEngine.reconcile(previous,placementScope,resourceRunData)),[placementScope,resourceRunData]);
  const resourceComparisonAvailable=!!resourceCatalog&&(resources.length>0||resourceEngine.hasDraft(resourceState,placementScope));
  const openResourceComparison=()=>{
    if(!resourceComparisonAvailable)return;
    setResourceState(previous=>resourceEngine.setOpen(previous,placementScope,true));
    focusField('resource-comparison','start');
  };
  const changeResourceAnswer=(next:ResourceAnswer)=>{
    if(next.reason!==resourceAnswer.reason)setResourceReasonNeedsReview(false);
    else if(next.id!==resourceAnswer.id)setResourceReasonNeedsReview(Boolean(resourceAnswer.reason.trim()));
    update({resource:next});
  };
  const adoptResource=(key:'A'|'B',token:string)=>{
    const selected:ResourceEvidence|null=resourceEngine.resolve(resourceState,placementScope,resourceCatalog,key,token,
      mapReady&&!writingDisabled&&resources.length>0);
    if(!selected||!resources.some(item=>item.id===selected.id))return;
    if(resourceAnswer.id!==selected.id)changeResourceAnswer({...resourceAnswer,id:selected.id});
    focusField('resource');
  };
  const placementAvailable=!!placementCatalog&&(placementCatalog.items.length>0||placementEngine.current(placementState,placementScope).items.length>0||strategyEngine.current(strategyState,placementScope).entries.length>0||planActive);
  const openPlacement=()=>{
    if(!placementAvailable)return;
    setPlacementState(previous=>placementEngine.setOpen(previous,placementScope,true));
    focusField('placement','start');
  };
  const routeInput=useMemo(()=>({frames:replayFrames,currentId:lab?.result?.id,mapReady,hasLab:!!lab,tools,
    sampleAvailable,sampleCatalog,sampleState:currentSample,sampleScope,placementScope,placementCatalog,placementState,
    placementAvailable,planData,planState,resourceCatalog,resourceState,resourceAvailable:resourceComparisonAvailable}),
    [replayFrames,lab?.result?.id,mapReady,!!lab,tools,sampleAvailable,sampleCatalog,currentSample,sampleScope,placementScope,placementCatalog,
      placementState,placementAvailable,planData,planState,resourceCatalog,resourceState,resourceComparisonAvailable]);
  const routeView:ExplorationView=useMemo(()=>routeEngine.build(routeInput),[routeInput]);
  const navPage:NavigationState=navEngine.current(navigation,boardScope);
  const recent=navEngine.recent(navigation,boardScope,routeView);
  useEffect(()=>{setSampleRequest(previous=>previous&&navPage.request?.sampleSequence!==previous.sequence?null:previous);},[navPage.request]);
  useEffect(()=>{
    setSourceRequest(previous=>previous&&(previous.scope!==boardScope||navPage.request?.detailSequence!==previous.sequence)?null:previous);
    setNoteReturnRequest(previous=>previous&&(previous.scope!==boardScope||navPage.request?.detailSequence!==previous.sequence)?null:previous);
  },[navPage.request,boardScope]);
  useExperimentNavigationFocus({state:navigation,scope:boardScope,view:routeView,fieldPrefix,onState:setNavigation});
  useExperimentNavOffset(experimentRef,navRef);
  const startNavigation=(id:NavigationAction,sequence:number|null=null,detail:number|null=null)=>setNavigation(previous=>navEngine.begin(previous,boardScope,routeView,id,sequence,detail));
  const openNoteSource=(noteId:number,reference:SourceReference)=>{
    const req:SourceRequest|null=linkEngine.request(boardScope,++detailSequence.current,reference);
    if(!req||!Number.isSafeInteger(noteId)||noteId<1||!routeEngine.resolveAction(routeView,req.target))return false;
    const source=req.target==='monitoring'?linkEngine.resolveMonitoring(boardScope,req,monitoringAnalysis.buildSeries(monitoring,monitoringBaselines).series):
      linkEngine.resolveReplay(boardScope,req,replayFrames);
    if(!source)return false;
    return dispatchNoteSource(noteId,req);
  };
  const describeNotePair=(refs:SourcePairReference):PairStatus=>{
    const status:PairStatus=linkEngine.pairStatus(boardScope,refs,monitoringAnalysis.buildSeries(monitoring,monitoringBaselines).series,replayFrames,scenario);
    return status.code==='ready'&&status.target&&!routeEngine.resolveAction(routeView,status.target)?{...status,code:'tool-unavailable'}:status;
  };
  const openNotePair=(noteId:number,refs:SourcePairReference)=>{
    if(!Number.isSafeInteger(noteId)||noteId<1||describeNotePair(refs).code!=='ready')return false;
    const req:SourcePairRequest|null=linkEngine.requestPair(boardScope,++detailSequence.current,refs);
    return req?dispatchNoteSource(noteId,req):false;
  };
  const dispatchNoteSource=(noteId:number,req:SourceRequest)=>{
    openTool(req.target,false);
    if(req.mode==='pair')setNotePair(req);
    if(req.target==='monitoring')setEvidencePointId('');
    setNoteOrigin({scope:boardScope,noteId});
    setSourceRequest(req);startNavigation(req.target,null,req.sequence);
    return true;
  };
  const returnToNote=()=>{
    if(noteOrigin?.scope!==boardScope||!routeEngine.resolveAction(routeView,'board'))return;
    const req:NoteReturnRequest|null=linkEngine.returnRequest(boardScope,++detailSequence.current,noteOrigin.noteId);
    if(!req)return;
    openTool('board',false);setNoteOrigin(null);setNoteReturnRequest(req);startNavigation('board',null,req.sequence);
  };
  const canReturnNote=noteOrigin?.scope===boardScope&&activeTool!=='board'&&!!routeEngine.resolveAction(routeView,'board');
  const activeNotePair=notePair?.scope===boardScope&&notePair.target===activeTool?notePair:null;
  const activeSourceRequest=sourceRequest?.scope===boardScope&&navPage.request?.detailSequence===sourceRequest?.sequence&&activeTool===sourceRequest?.target?sourceRequest:null;
  const activeNoteReturn=noteReturnRequest?.scope===boardScope&&navPage.request?.detailSequence===noteReturnRequest?.sequence&&activeTool==='board'?noteReturnRequest:null;
  const handleDetailRequest=(id:'monitoring'|'replay'|'board',sequence:number,located:boolean)=>{
    setNavigation(previous=>navEngine.finishDetail(previous,boardScope,id,sequence,located,routeView));
  };
  const handleSampleRequest=useCallback((sequence:number,located:boolean)=>{
    setSampleRequest(prev=>prev?.sequence===sequence?null:prev);
    setNavigation(prev=>navEngine.finishSample(prev,boardScope,sequence,located,routeView));
  },[boardScope,routeView]);
  const returnToRoute=()=>{cancelNavigation();startNavigation('route');};
  const preparePredictionNote=(payload:PredictionHandoff)=>{
    if(!replayScope||!routeEngine.resolveAction(routeView,'board'))return false;
    const handoff:PredictionHandoff|null=investigationEngine.validateHandoff(replayScope,payload,replayFrames,fields);
    if(!handoff)return false;
    setBoardRequest({scope:boardScope,sequence:++boardSequence.current,refs:handoff.refs,prediction:handoff.prediction,predictionSource:{scope:handoff.scope,plannedValue:handoff.plannedValue}});
    openTool('board',false);
    return true;
  };
  const organizeRoutePair=()=>{
    const refs=routeEngine.handoff(routeInput);
    if(!refs)return;
    setBoardRequest({scope:boardScope,sequence:++boardSequence.current,refs});
    openTool('board',false);
  };
  const onRouteAction=(id:RouteAction|'route')=>{
    if(id==='route'){returnToRoute();return;}
    if(!routeEngine.resolveAction(routeView,id))return;
    setNotePair(null);
    if(id!=='monitoring')setSampleRequest(null);
    switch(id){
      case 'parameters':startNavigation(id);return;
      case 'map':setLayer('gas');startNavigation(id);return;
      case 'sample':
        setSampleState(previous=>samplingEngine.setOpen(previous,sampleScope,sampleCatalog,true));
        setLayer('gas');startNavigation(id);return;
      case 'monitoring':{
        const request:SampleRequest|null=routeEngine.monitoringRequest(routeInput,++sampleSequence.current);
        openTool('monitoring',false);setEvidencePointId('');setSampleRequest(request);startNavigation(id,request?.sequence??null);return;
      }
      case 'placement':
      case 'plan':
        setPlacementState(previous=>placementEngine.setOpen(previous,placementScope,true));
        if(id==='plan')setPlanState(previous=>planEngine.setOpen(previous,placementScope,planData,true));
        startNavigation(id);return;
      case 'resource':
      case 'resource-run':
        setResourceState(previous=>resourceEngine.setOpen(previous,placementScope,true));
        if(id==='resource-run')setResourceRunState(previous=>resourceRunEngine.setOpen(previous,placementScope,resourceRunData,true));
        startNavigation(id);return;
      case 'pair':organizeRoutePair();return;
      case 'replay':case 'controlled':case 'reader':case 'recap':case 'board':
        openTool(id,false);startNavigation(id);return;
    }
  };
  const changeMonitoringAnswer=(next:MonitoringAnswer)=>{
    if(next.reason!==monitoringAnswer.reason)setMonitoringReasonNeedsReview(false);
    else if(next.landmarkId!==monitoringAnswer.landmarkId)setMonitoringReasonNeedsReview(Boolean(monitoringAnswer.reason.trim()));
    if(next.analysis!==monitoringAnswer.analysis)setMonitoringAnalysisNeedsReview(false);
    else if(next.measurementId!==monitoringAnswer.measurementId||next.baselineId!==monitoringAnswer.baselineId)
      setMonitoringAnalysisNeedsReview(Boolean(monitoringAnswer.analysis.trim()));
    update({monitoring:next});
  };
  const chooseTableRecord=(item:ObservationEvidence)=>{
    if(!mapReady||writingDisabled)return;
    changeMonitoringAnswer({...monitoringAnswer,measurementId:item.id,baselineId:undefined});
    focusField(matchingBaselines(item,monitoringBaselines).length?'monitoring-baseline':'monitoring-analysis');
  };
  const applyToolSelection=(measurementId:string,baselineId?:string,recordVersion?:number,preferBaseline=false)=>{
    if(!mapReady||writingDisabled)return;
    const selection=workbenchEngine.resolveSelection(monitoring,monitoringBaselines,measurementId,baselineId,recordVersion);
    if(!selection)return;
    changeMonitoringAnswer({...monitoringAnswer,measurementId:selection.measurementId,baselineId:selection.baselineId});
    focusField(preferBaseline&&matchingBaselines(selection.record,monitoringBaselines).length?'monitoring-baseline':'monitoring-analysis');
  };
  const canSaveBeforeExit = !locked && mapReady && !parametersDirty && observationsDirty && !runRequestId && !unconfirmedSubmission.current;
  const completeExit = () => {
    setExitAction(null);
    exitAction?.leave();
  };
  const writeupReady = mapReady || (locked && !!lab);
  const chooseReading = (id:string) => {
    if (id===readingAnswer.id) return;
    setReadingNeedsReview(Boolean(readingAnswer.explanation.trim()));
    update({reading:{...readingAnswer,id}});
  };
  const returned = lab?.status==='returned';
  const revisionTarget = lab?.revisionTarget ?? (writeupReady?'conclusion':'parameters');
  const revisionReady = revisionTarget==='parameters' || mapReady;
  const hasChecks = writeupReady && (!!visibleChecks?.length || locked);
  const runReady = !locked && !busy && fields.every(field=>values[field.key]!==null);
  const failedCheck = checked ? visibleChecks?.find(check=>check.required && !check.ok) : undefined;
  const failedField = failedCheck && checkFields[failedCheck.key];
  const getNextAction = () => {
    if (runRequestId) return {step:2,label:'前往重试本次计算',open:()=>focusField('run','start')};
    if (!mapReady) {
      if (fields.some(field=>values[field.key]===null)) return {step:1,label:'前往确认参数',open:()=>focusField('parameters','start')};
      return {step:2,label:'前往运行模型',open:()=>focusField('run','start')};
    }
    if (!observations.mapViewed || !observations.landmarks.length) return {step:3,label:'前往地图判读',open:goToCurrentMap};
    if (!checked) return {step:4,label:'前往保存草稿并检查',open:()=>focusField('check','start')};
    if (failedCheck && failedField) return {step:4,label:`去补填：${failedCheck.label}`,open:()=>locateCheckField(failedField)};
    if (failedCheck) return {step:4,label:'查看检查结果',open:()=>focusField('checks','start')};
    if (returned && !dirty && !notice) return {step:revisionTarget==='parameters'?1:revisionTarget==='map'?3:4,
      label:`前往${revisionTargets[revisionTarget]}`,open:()=>locateCheckField(revisionTarget)};
    return {step:5,label:'前往提交',open:()=>focusField('submit','start')};
  };
  const nextAction = !locked && (lab || dirty) ? getNextAction() : null;
  const progress = finished ? 5 : nextAction?.step ?? 1;
  const steps = [
    ['案例阅读','case'], ['参数确认','parameters'], ['运行模型',runReady && 'run'],
    ['地图判读',mapReady && 'map-section'], ['自动检查',hasChecks ? 'checks' : writeupReady && !writingDisabled && 'check'],
    ['提交',writeupReady && (locked ? 'submitted' : !writingDisabled && 'submit')]
  ] as const;
  const canJudge = !writingDisabled && layer==='gas';
  const proposedPoint = landmarks.find(item=>item.id===monitoringAnswer.landmarkId);
  const recordsAtPoint = (landmark:Landmark) => monitoring.filter(item=>
    monitoringLocation.matchingLandmark(monitoringAnalysis.normalize(item,'current'),landmarks)?.id===landmark.id);
  const pointRecordCount = point ? recordsAtPoint(point).length : 0;
  const evidencePoint = landmarks.find(item=>item.id===evidencePointId);
  const openPointEvidence = (id:string) => {
    setSampleRequest(null);
    setEvidencePointId(id);
    const table = document.getElementById(fieldId('monitoring-records')) as HTMLDetailsElement|null;
    if (table) table.open=true;
    openTool('monitoring');
  };
  const showMonitoringForm = (id:string) => {
    if(!mapReady||writingDisabled||!monitoring.length||!landmarks.some(item=>item.id===id))return;
    if (monitoringAnswer.landmarkId!==id) changeMonitoringAnswer({...monitoringAnswer,landmarkId:id});
    focusField('monitoring');
  };
  const addPlacementPoint=(id:string)=>{
    if(!placementCatalog?.items.some(item=>item.id===id))return;
    setPlacementState(previous=>placementEngine.add(previous,placementScope,placementCatalog,id));
    focusField('placement','start');
  };
  const adoptPlacementPoint=(id:string)=>{
    const selected:Landmark|null=placementEngine.resolve(placementState,placementScope,placementCatalog,id,
      mapReady&&!writingDisabled&&monitoring.length>0);
    if(selected)showMonitoringForm(selected.id);
  };
  const mapControls = <div className={styles.readMap} ref={mapAnswers} tabIndex={-1} role="group" aria-label={river?'断面判读':'地标判读'}>
    <div className={styles.mapAnswerFields}>
      <label className={styles.inlineField}><span>{river?'选择断面或参照点':'选择地标'}</span>
        <Select aria-label="选择地标" showSearch optionFilterProp="label" value={pointId||undefined}
          placeholder="点击图上的标记，或从列表选择"
          onChange={pick} options={landmarks.map(item=>({value:item.id,label:item.properties.name}))}/>
      </label>
      {point && <label className={styles.inlineField}><span>{point.properties.name}的判读</span>
        <Select aria-label={`${point.properties.name}的判读`} disabled={!canJudge} value={answer?.state}
          placeholder="依据本次计算图层选择" options={choices}
          onChange={state=>update({landmarks:[...observations.landmarks.filter(item=>item.id!==point.id),{id:point.id,state}]})}/>
      </label>}
      {answer && canJudge && <Button type="link" onClick={()=>update({landmarks:observations.landmarks.filter(item=>item.id!==pointId)})}>清除当前判读</Button>}
    </div>
    {point && <p className={styles.caption} role="status">{point.properties.kind}
      {point.properties.riverDistance!==undefined&&` · 沿河 ${point.properties.riverDistance} m`}
      {point.properties.description&&` · ${point.properties.description}`}</p>}
    <Checkbox checked={observations.mapViewed} disabled={!canJudge} onChange={event=>update({mapViewed:event.target.checked})}>
      {river?'我已查看本次河道浓度地图':'我已查看本次高斯计算地图'}
    </Checkbox>
    {layer!=='gas' && <Button size="small" onClick={goToCurrentMap}>回到本次计算</Button>}
    {point && monitoring.length>0 && <div>
      {pointRecordCount>0 ? <Button size="small" onClick={()=>openPointEvidence(point.id)}>
        查看此点监测记录（{pointRecordCount}）
      </Button> : <span className={styles.caption}>本阶段没有原始坐标与此参照匹配的监测记录。</span>}
    </div>}
    {point && canJudge && monitoring.length>0 && <Button size="small" onClick={()=>showMonitoringForm(point.id)}>
      {proposedPoint?.id===point.id?'查看此点的布点建议':proposedPoint?'改用此点作为拟布点':'用此点填写布点建议'}
    </Button>}
    {point&&layer==='gas'&&placementCatalog?.items.some(item=>item.id===point.id)&&<Button size="small" onClick={()=>addPlacementPoint(point.id)}>
      加入自主布点备选
    </Button>}
    {observations.landmarks.length>0 && <ul className={styles.answers}>{observations.landmarks.map(answer=>{
      const item = landmarks.find(point=>point.id===answer.id);
      return item && <li key={answer.id} className={answer.id===pointId?styles.selected:''}>
        <Button type="link" onClick={()=>pick(item.id)}>{item.properties.name}</Button>{choices.find(option=>option.value===answer.state)?.label}
      </li>;
    })}</ul>}
  </div>;
  return <div ref={experimentRef} className={styles.studentExperiment}>
    <Modal title="实验有未保存的修改" open={!!exitAction} maskClosable={false} closable={!busy} keyboard={!busy}
      onCancel={()=>{if (!busy) setExitAction(null);}}
      footer={<Space wrap>
        <Button disabled={busy} onClick={()=>setExitAction(null)}>继续填写</Button>
        <Button danger disabled={busy} onClick={completeExit}>放弃修改并离开</Button>
        {canSaveBeforeExit && <Button type="primary" loading={busy} disabled={busy} aria-label="保存草稿并离开" onClick={async()=>{
          setExitSaveFailed(false);
          if (await save('observations')) completeExit();
          else setExitSaveFailed(true);
        }}>保存草稿并离开</Button>}
      </Space>}>
      <p>{stageClosed ? '本阶段已关闭。可留在本页复制尚未保存的内容。'
        : runRequestId ? '计算结果等待核对。可留在本页重试并取回草稿。'
        : parametersDirty ? '参数修改需运行模型才能保存。你可以继续填写并自行运行模型。'
        : unconfirmedSubmission.current ? '提交结果等待核对。你可以继续填写并在原页核对提交。'
        : '保存草稿后，可以在待办中继续本阶段。'}</p>
      {exitSaveFailed && <Alert type="error" showIcon message={error?.message || '草稿保存失败，请重试或继续填写。'}/>}
    </Modal>
    <StudentExperimentNavigation steps={steps} progress={progress} view={routeView} recent={recent} notice={navPage.notice} navRef={navRef}
      onStep={field=>{cancelNavigation();focusField(field,'start');}} onAction={onRouteAction} onReturnNote={canReturnNote?returnToNote:undefined}/>
    <nav ref={phaseNavigation} className={`${styles.phaseNavigation} ${styles.stepTarget}`}
      tabIndex={-1} aria-label="同一案例的实验阶段">
      {(Object.entries(phaseNames) as [Phase,string][]).map(([phase,name])=>{
        const entry = entries.find(item=>item.phase===phase);
        const current = config.phase===phase;
        const status = current ? lab?.status : entry?.status;
        const closed = current ? stageClosed : eventClosed || !!detail.closed || !entry?.published;
        const label = status ? statusNames[status] : closed ? '暂不可进入' : '未开始';
        const canOpen = !current && entry && (!closed || status);
        return <div key={phase} aria-current={current?'page':undefined} className={styles.phaseItem}>
          {canOpen ? <Button type="link" disabled={busy} onClick={()=>onStage(entry.id)}>{name}</Button> : <strong>{name}</strong>}
          <span>{current?'当前 · ':''}{closed && status ? `已关闭 · ${label}` : label}</span>
        </div>;
      })}
    </nav>
    <Space wrap className={styles.phaseRefresh}>
      <Button size="small" onClick={()=>{
        const id=workbenchEngine.recommended(toolState,workbenchScope,tools) as ToolId|null;
        if(id)openTool(id);
      }}>进入专业实训工具台</Button>
      {!eventClosed && !detail.closed && <>
      <Button size="small" aria-disabled={phaseList.loading || busy}
        onClick={()=>{
          if (phaseList.loading || busy) return;
          setPhaseRefreshRequested(true);
          phaseList.reload();
        }}>刷新开放阶段</Button>
      {(phaseRefreshRequested || phaseList.error) && <span className={styles.caption} role="status">
        {phaseList.loading?'正在查询开放阶段…':phaseList.error?'未能查询开放阶段，请重试。':'开放阶段已更新。'}
      </span>}
      </>}
    </Space>
    <StudentExplorationRoute key={boardScope} id={fieldId('exploration-route')} view={routeView} recent={recent} onAction={onRouteAction}/>
    {lab?.feedback && <section id={fieldId('feedback')} tabIndex={-1} aria-label="教师反馈" className={styles.stepTarget}>
      <Alert className={styles.notice} type={returned?'warning':'info'} showIcon
      message={returned?'教师已退回，请按反馈修改':lab.status==='submitted'?'上次退回反馈':`教师反馈${lab.score===null?'':` · ${lab.score} 分`}`}
      description={<>
        <div className={styles.readingValue}>{lab.feedback}</div>
        {returned && lab.revisionTarget && <p>修改位置　{revisionTargets[lab.revisionTarget]}</p>}
        {returned && !locked && !revisionReady && <p>确认参数并运行模型后，可继续查看此处。</p>}
        {returned && !locked && revisionReady && <Button size="small" disabled={busy}
          onClick={()=>locateCheckField(revisionTarget)}>去修改{revisionTargets[revisionTarget]}</Button>}
      </>}/>
    </section>}
    {nextAction && <section className={styles.nextAction} aria-label="下一步">
      <div><strong>下一步</strong>
        {dirty ? <p>有未保存的内容</p> : lab && <p>当前进度已保存</p>}
      </div>
      <Button disabled={busy} onClick={nextAction.open}>{nextAction.label}</Button>
    </section>}
    {locked && <Alert className={styles.notice} type="info" message={stageClosed?'当前阶段已关闭，可查看已保存的记录。':statusNames[lab!.status]}/>}
    {lab?.input.legacy && <Alert className={styles.notice} type="info" message={locked?'这是历史提交，可查阅原有记录和反馈。':'这是旧版草稿，请重新运行模型进入地图判读。'}/>}
    <Card title="案例与任务" role="region" aria-label="案例与任务" id={fieldId('case')} tabIndex={-1}
      className={`${styles.card} ${styles.stepTarget}`} extra={<Tag>{phaseNames[config.phase]} · 配置 v{config.version}</Tag>}>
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
        {!locked && !writeupReady && <p className={styles.caption}>可先阅读资料，运行模型后再选用并填写引用说明。</p>}
        {readings.map(reading=><ReadingDetails key={reading.id} reading={reading} fromStudentLab
          action={writeupReady && !locked && <Button size="small" disabled={writingDisabled} onClick={()=>{
            chooseReading(reading.id);
            focusField('reading-explanation');
          }}>{readingAnswer.id===reading.id?'查看此资料的引用说明':'引用此资料'}</Button>}
          href={reading.kind && canReadRecords && apiAllowed(user,'records.read','GET',`/ops/records/${reading.id}`)
            ? classroomBasePath+roleHref('student',{...labContext,module:'records',kind:reading.kind,record:reading.id}) : undefined}/>)}
      </div>}
    </Card>
    <Card extra={<Button size="small" onClick={returnToRoute}>返回探索路线</Button>} title={lab?.input.legacy && locked?undefined:`确认参数 · ${config.config.model || '本地高斯烟羽'}`}
      role="region" aria-label="确认参数" id={fieldId('parameters')} tabIndex={-1} className={`${styles.card} ${styles.stepTarget}`}>
      {lab?.input.legacy && locked ? <ArchivedParameters lab={lab}/> : <>
        {puff&&<p className={styles.caption}>用虚构惰性示踪物练习瞬时释放。改变经过时间可观察烟团移动，扩散尺度由当前参数给定。</p>}
        <div className={styles.parameters}>{fields.map(field=><label key={field.key} className={styles.field}>
          <span>{field.label}（{field.unit}）</span>
          <InputNumber id={fieldId(`parameter-${field.key}`)} aria-label={field.label}
            value={values[field.key]} min={field.min} max={field.max} step={field.step}
            className={styles.stepTarget}
            disabled={!field.editable||writingDisabled}
            onChange={value=>changeParameter(field.key,value)}/>
          <small>{field.editable?'可调整':'教师设定'} · {field.source}</small>
        </label>)}</div>
        {changed && lab && !lab.input.legacy && <div className={styles.pendingParameters}>
          <p className={styles.caption} role="status">已修改 {changedFields.length} 项参数。
            {changedFields.length>1 && '做单变量对照时，请只保留要研究的一项修改。'}
          </p>
          <table className={`${styles.runComparison} ${styles.pendingParameterTable}`}>
            <caption>运行前核对参数改动</caption>
            <thead><tr><th scope="col">参数</th><th scope="col">当前结果用值</th><th scope="col">待运行值</th><th scope="col">操作</th></tr></thead>
            <tbody>{changedFields.map(field=>{
              const previous = lab.input.parameters[field.key];
              const pending = values[field.key];
              return <tr key={field.key}><th scope="row">{field.label}（{field.unit}）</th>
                <td>{previous??'—'}</td><td>{pending??'待填写'}</td>
                <td>{field.editable && previous!=null && <Button type="link" size="small" disabled={writingDisabled}
                  aria-label={`恢复${field.label}`} onClick={()=>{
                    changeParameter(field.key,previous);
                    setError(null);
                    focusField(`parameter-${field.key}`);
                  }}>恢复</Button>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
        <Space wrap><Button id={fieldId('run')} aria-labelledby={fieldId('run-label')} className={styles.stepTarget}
          type="primary" loading={busy} disabled={!runReady} onClick={()=>save('run')}>
          <span id={fieldId('run-label')}>{runRequestId && !busy?'重试本次计算':lab?.result?'重新运行模型':'运行模型'}</span>
        </Button>{changed && lab && !lab.input.legacy && <Button disabled={writingDisabled} onClick={()=>{
          setValues(lab.input.parameters);
          setError(null);
          focusField('parameters','start');
        }}>恢复当前结果的参数</Button>}{lab?.status && <Tag>{statusNames[lab.status]}</Tag>}</Space>
        {replayFrames.length>0&&<div className={styles.notice}><Button size="small" onClick={()=>openTool('controlled')}>进入控制变量实验与预测核对</Button></div>}
        {error?.duringRun && <Alert className={styles.notice} type="error" showIcon message={error.message}/>}
        {changed && <p className={styles.caption}>重新运行会保存已填写的笔记和引用。请依据新地图重做判读，再核对结论。</p>}
      </>}
    </Card>
    {mapReady && <Card extra={<Button size="small" onClick={returnToRoute}>返回探索路线</Button>} title={river?'在河道示意图上判读断面':'在地图上判读假设地标'}
      role="region" aria-label="地图判读" id={fieldId('map-section')} tabIndex={-1} className={`${styles.card} ${styles.stepTarget}`}>
      <ResultMaps key={lab!.result!.id} api={api} user={user} detail={{...detail,lab}} onLandmark={pickFromMap}
        onLayer={setLayer} activeLayer={layer} selectedId={pointId} afterMap={mapControls} onProfileLandmark={pick} camera={mapCamera}
        sampling={sampleAvailable?{enabled:currentSample.enabled,positions:sampleCatalog.positions,selectedId:currentSample.position,onToggle:toggleSample,onMarker:onSampleMarker,
          domain:sampleComparison?.domain??undefined,showDomain:domainVisible}:undefined}
        samplingPanel={sampleAvailable&&currentSample.enabled?<StudentSamplingOverlay id={fieldId('sample-overlay')} catalog={sampleCatalog}
          scope={sampleScope} state={currentSample} phaseName={phaseNames[config.phase]} version={config.version} onPosition={selectSamplePosition}
          onRecord={ref=>setSampleState(prev=>samplingEngine.selectRecord(prev,sampleScope,sampleCatalog,ref))}
          onExplore={openSampleEvidence} onClose={closeSample} onReturn={returnToRoute}
          onOrganize={routeEngine.resolveAction(routeView,'pair')?organizeRoutePair:undefined}
          comparison={sampleComparison?<><StudentModelSampleComparison key={sampleScope} data={sampleComparison} selected={currentSample.record}
            domainVisible={domainVisible} onDomain={setDomainVisible} onLocate={locateSample}/>
            <StudentSampleRunComparison key={sampleScope+'-runs'} frames={replayFrames} currentId={lab!.result!.id} catalog={sampleCatalog}
              selected={currentSample.record} scenario={scenario} landmarks={landmarks} fields={fields} locked={locked}/></>:undefined}/>:undefined}/>
      {placementFrame&&placementCatalog&&placementAvailable&&<MonitoringPlacement
        id={fieldId('placement')} onReturn={returnToRoute} key={placementScope} scope={placementScope} state={placementState} catalog={placementCatalog}
        scenario={scenario} frame={placementFrame} records={monitoring} baselines={monitoringBaselines}
        phaseName={phaseNames[config.phase]} version={config.version} selectedId={pointId} formalId={monitoringAnswer.landmarkId}
        onSelect={pick} onState={setPlacementState} onLocate={id=>{pick(id);goToCurrentMap();}}
        onEvidence={monitoring.length?openPointEvidence:undefined}
        strategyData={strategyData} strategyState={strategyState} onStrategyState={setStrategyState} canRunStrategy={!writingDisabled}
        planComparison={<StudentSamplingPlanComparison id={fieldId('sampling-plan')} onReturn={returnToRoute} scope={placementScope} state={planState} data={planData} onState={setPlanState}
          fields={fields} onLocate={id=>{pick(id);goToCurrentMap();}}/>}
        onAdopt={mapReady&&!writingDisabled&&monitoring.length>0?adoptPlacementPoint:undefined}/>}
      {resourceComparisonAvailable&&<Button className={styles.notice} onClick={openResourceComparison}>比较应急资源组合</Button>}
      {resources.length>0 && canReadResources && <Button className={styles.notice} target="_blank" rel="opener"
        href={classroomBasePath+roleHref('student',{...labContext,module:'resources'})}>查看本阶段应急资源（新标签页）</Button>}
    </Card>}
    {mapReady && (resources.length>0||resourceComparisonAvailable) && <Card title="应急资源建议" className={styles.card}>
      {resources.length>0&&<details>
        <summary>比较教师指定的资源</summary>
        <ResourceEvidenceTable resources={resources} centre={scenario} onLandmark={pickFromMap}/>
      </details>}
      {resourceComparisonAvailable&&placementFrame&&resourceCatalog&&<ResourceComparison key={placementScope}
        id={fieldId('resource-comparison')} onReturn={returnToRoute} scope={placementScope} state={resourceState} catalog={resourceCatalog}
        scenario={scenario} frame={placementFrame} records={monitoring} baselines={monitoringBaselines} formalId={resourceAnswer.id}
        onState={setResourceState} onLocate={id=>{pick(id);goToCurrentMap();}}
        onEvidence={monitoring.length?openPointEvidence:undefined}
        runComparison={<StudentResourceRunComparison id={fieldId('resource-run')} onReturn={returnToRoute} scope={placementScope} state={resourceRunState} data={resourceRunData} catalog={resourceCatalog}
          resourceState={resourceState} scenario={scenario} fields={fields} onState={setResourceRunState}
          onPick={token=>setResourceState(previous=>resourceEngine.selectResource(previous,placementScope,resourceCatalog,token))}/>}
        onAdopt={!writingDisabled&&resources.length>0?adoptResource:undefined}/>}
      {resources.length>0&&<div className={`${styles.writeup} ${styles.stepTarget}`} id={fieldId('resource')} tabIndex={-1} role="group" aria-label="资源建议">
        <label className={styles.field}><span>建议使用的资源</span>
          <Select aria-label="建议使用的资源" value={resourceAnswer.id||undefined} disabled={writingDisabled} allowClear
            options={resources.map(item=>({value:item.id,label:`${item.name} · ${item.available} ${item.unit}`}))}
            placeholder="从本阶段资源中选择" onChange={id=>changeResourceAnswer({...resourceAnswer,id:id||''})}/>
        </label>
        {!writingDisabled&&resourceReasonNeedsReview&&<p className={styles.caption} role="status" id={fieldId('resource-reason-review')}>建议资源已改变。原说明保留，请结合所选资源重新核对。</p>}
        <label className={styles.field}><span>资源建议说明（至少10字）</span>
          <Input.TextArea aria-label="资源建议说明" aria-describedby={!writingDisabled&&resourceReasonNeedsReview?fieldId('resource-reason-review'):undefined} value={resourceAnswer.reason} readOnly={writingDisabled} rows={3}
            maxLength={5000} placeholder="结合本次地图、资源位置与数量写出理由，并说明还需核查什么。"
            onChange={event=>changeResourceAnswer({...resourceAnswer,reason:event.target.value})}/>
        </label>
      </div>}
    </Card>}
    <PhaseComparison entries={entries} currentId={config.id} lab={lab} busy={busy} onStage={onStage}/>
    <StudentPhaseReview key={JSON.stringify([user.id,config.eventId,scenario.id])} api={api} user={user}
      context={{studentId:user.id,eventId:config.eventId,scenarioId:scenario.id}} entries={entries} currentId={config.id}
      currentDetail={{...detail,lab}} phaseList={phaseList} busy={busy} dirty={!!dirty}
      onStage={id=>onStage(id,'map')}/>
    <StudentToolWorkbench key={workbenchScope} id={fieldId('tool-workbench')} scope={workbenchScope} state={toolState} tools={tools}
      onSelect={id=>openTool(id,false)} onReturn={returnToRoute} onClose={()=>{cancelNavigation();setToolState(previous=>workbenchEngine.close(previous,workbenchScope));}}
      panels={{
        monitoring:<div>
          {evidencePoint&&<Space wrap className={styles.notice}><Tag>已筛选：{evidencePoint.properties.name}</Tag>
            {mapReady&&<Button size="small" onClick={()=>{pick(evidencePoint.id);goToCurrentMap();}}>返回地图查看此点</Button>}
            <Button size="small" onClick={()=>setEvidencePointId('')}>显示本阶段全部记录</Button>
          </Space>}
          <MonitoringExplorer key={JSON.stringify([workbenchScope,evidencePoint?.id??'all'])}
            records={evidencePoint?recordsAtPoint(evidencePoint):monitoring} baselines={monitoringBaselines} landmarks={landmarks}
            onLocateLandmark={mapReady?id=>{pick(id);goToCurrentMap();}:undefined}
            phaseName={phaseNames[config.phase]} version={config.version} referenceRecords={monitoring}
            sampleNavigation={{scope:sampleScope,request:activeTool==='monitoring'&&sampleAvailable&&sampleRequest?.scope===sampleScope?sampleRequest:null,onHandled:handleSampleRequest,canLocate:canLocateSample,onLocate:locateSample}}
            sourceNavigation={{scope:boardScope,request:activeSourceRequest?.target==='monitoring'?activeSourceRequest:null,onHandled:(sequence,located)=>handleDetailRequest('monitoring',sequence,located)}}
          pairNavigation={{scope:boardScope,request:activeNotePair?.target==='monitoring'?activeNotePair:null,onDetach:cancelNavigation}}
            onReturnNote={canReturnNote?returnToNote:undefined}
            onUse={mapReady&&!writingDisabled?(measurementId,baselineId)=>applyToolSelection(measurementId,baselineId):undefined}/>
        </div>,
        reader:<MonitoringReader embedded records={monitoring} baselines={monitoringBaselines} points={referencePoints}
          phaseName={phaseNames[config.phase]} version={config.version}
          onUse={mapReady&&!writingDisabled?(measurementId,recordVersion)=>applyToolSelection(measurementId,undefined,recordVersion,true):undefined}/>,
        replay:<DiffusionReplay key={replayScope??'empty'} embedded active={activeTool==='replay'}
          frames={replayFrames} scenario={scenario} landmarks={landmarks} fields={fields}
          pending={changed} canTime={!locked&&fields.some(field=>field.key===replayEngine.timeKey(config.config.model)&&field.editable)}
          sourceNavigation={{scope:boardScope,request:activeSourceRequest?.target==='replay'?activeSourceRequest:null,onHandled:(sequence,located)=>handleDetailRequest('replay',sequence,located)}}
          pairNavigation={{scope:boardScope,request:activeNotePair?.target==='replay'?activeNotePair:null,onDetach:cancelNavigation}}
          onReturnNote={canReturnNote?returnToNote:undefined}
          records={monitoring} baselines={monitoringBaselines} phaseName={phaseNames[config.phase]} version={config.version}
          onLocateLandmark={mapReady?id=>{pick(id);goToCurrentMap();}:undefined}/>,
        controlled:<ControlledWorkspace key={replayScope??'empty'} active={activeTool==='controlled'}
          frames={replayFrames} scenario={scenario} landmarks={landmarks} fields={fields}
          draft={values} readOnly={locked} busy={writingDisabled} onLocate={key=>focusField(`parameter-${key}`)}
          investigationScope={replayScope??undefined} confirmedRun={confirmedRun} onRunLocate={()=>focusField('run','start')}
          onPrepareNote={routeEngine.resolveAction(routeView,'board')?preparePredictionNote:undefined}
          records={monitoring} baselines={monitoringBaselines} phaseName={phaseNames[config.phase]} version={config.version}
          onLocateLandmark={mapReady?id=>{pick(id);goToCurrentMap();}:undefined}
          onOrganize={lab?(baseline,candidate)=>{
            const refs=evidenceBoardEngine.refsForCalculations(baseline,candidate);
            if(refs){
              setBoardRequest({scope:boardScope,sequence:++boardSequence.current,refs});
              openTool('board',false);
            }
          }:undefined}/>,
        recap:<StudentEvidenceReview key={boardScope} embedded
          api={api} scenario={scenario} phaseName={phaseNames[config.phase]} version={config.version} caseVersion={caseVersion} plan={plan}
          records={monitoring} baselines={monitoringBaselines} frames={replayFrames} landmarks={landmarks} pending={changed}
          demo={demoCase} demoPath={demoCase&&canReadCases?`${base}/${encodeURIComponent(config.id)}/demo?${new URLSearchParams({eventId:config.eventId})}`:null}
          demoLink={demoCase&&canReadCases?classroomBasePath+roleHref('student',{module:'cases',demo:demoCase.id,event:config.eventId,experiment:config.id}):null}
          onOrganize={lab?(record,frame)=>{
            const refs=evidenceBoardEngine.refsForPair(record,frame);
            if(refs){
              setBoardRequest({scope:boardScope,sequence:++boardSequence.current,refs});
              openTool('board',false);
            }
          }:undefined}/>,
        board:<StudentEvidenceBoard key={boardScope} embedded scope={boardScope} request={boardRequest} predictionScope={replayScope} phaseName={phaseNames[config.phase]}
          version={config.version} caseVersion={caseVersion} plan={plan} fields={fields} readings={readings}
          records={monitoring} baselines={monitoringBaselines} frames={replayFrames} pending={changed} locked={locked}
          onOpenSource={openNoteSource} onOpenPair={openNotePair} describePair={describeNotePair}
          returnNavigation={{scope:boardScope,request:activeNoteReturn,onHandled:(sequence,located)=>handleDetailRequest('board',sequence,located)}}
          onLocate={writeupReady&&!writingDisabled?target=>focusField(target):undefined}/>
      }}/>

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
      {monitoring.length>0 && <div id={fieldId('monitoring')} className={styles.stepTarget} tabIndex={-1}
        role="group" aria-label="布点建议与监测数据分析">
        <MonitoringAnswerForm points={landmarks} examples={monitoring} baselines={monitoringBaselines}
          phase={config.phase} version={config.version} answer={monitoringAnswer} disabled={writingDisabled}
          recordsId={fieldId('monitoring-records')} recordsToggleId={fieldId('monitoring-records-toggle')}
          analysisId={fieldId('monitoring-analysis')} baselineId={fieldId('monitoring-baseline')}
          analysisNeedsReview={monitoringAnalysisNeedsReview} reasonNeedsReview={monitoringReasonNeedsReview}
          reasonId={fieldId('monitoring-reason')} onSelectFromTable={chooseTableRecord}
          onOpenPlacement={placementAvailable?openPlacement:undefined}
          onOpenTool={id=>openTool(id)}
          filter={evidencePoint && {name:evidencePoint.properties.name,records:recordsAtPoint(evidencePoint),
            clear:()=>setEvidencePointId(''),locate:()=>{pick(evidencePoint.id);goToCurrentMap();}}}
          onChange={changeMonitoringAnswer} onLocate={proposedPoint?()=>{
            pick(proposedPoint.id);
            goToCurrentMap();
          }:undefined}/>
      </div>}
    </Card>}
    {writeupReady && <Card title="实验结论与提交" role="region" aria-label="实验结论与提交" id={fieldId('submitted')} tabIndex={-1}
      className={`${styles.card} ${styles.stepTarget}`}>
      <div className={styles.writeup}>
        {!river&&<label className={styles.field}><span>{movementLabel}（从正北顺时针，0–359°）</span>
          <InputNumber id={fieldId('wind')} aria-label={movementLabel} disabled={writingDisabled} value={observations.windTo}
            onChange={value=>update({windTo:value})} min={0} max={359} precision={0}/>
        </label>}
        <label className={styles.field}><span>参数来源、适用范围和局限</span>
          <Input.TextArea id={fieldId('basis')} aria-label="参数来源、适用范围和局限" rows={3} maxLength={5000} value={observations.basis}
            readOnly={writingDisabled} onChange={event=>update({basis:event.target.value})}/>
        </label>
        <label className={styles.field}><span>实验结论（至少20字）</span>
          <Input.TextArea id={fieldId('conclusion')} aria-label="实验结论" rows={4} maxLength={5000} value={observations.conclusion}
            readOnly={writingDisabled} onChange={event=>update({conclusion:event.target.value})}/>
        </label>
        {!!readings.length && <div id={fieldId('reading')} className={styles.stepTarget} tabIndex={-1} role="group" aria-label="教学资料引用">
          <label className={styles.field}><span>引用教学资料</span>
            <Select aria-label="引用教学资料" value={readingAnswer.id||undefined} disabled={writingDisabled} allowClear
              options={readings.map(reading=>({value:reading.id,label:readingLabel(reading)}))}
              placeholder="选择一条本阶段资料" onChange={id=>chooseReading(id||'')}/>
          </label>
          {!locked && readingNeedsReview && <p className={styles.caption} role="status" id={fieldId('reading-change')}>
            引用选择已变更，请核对原用途说明是否仍适用。
          </p>}
          <label className={`${styles.field} ${styles.notice}`}><span>资料用途说明（至少10字）</span>
            <Input.TextArea id={fieldId('reading-explanation')} className={styles.stepTarget} aria-label="资料用途说明"
              aria-describedby={!locked && readingNeedsReview?fieldId('reading-change'):undefined}
              value={readingAnswer.explanation} readOnly={writingDisabled} rows={3}
              maxLength={5000} placeholder="说明这条资料怎样支持你的地标判读或监测建议。"
              onChange={event=>{
                setReadingNeedsReview(false);
                update({reading:{...readingAnswer,explanation:event.target.value}});
              }}/>
          </label>
        </div>}
      </div>
      {hasChecks && <div id={fieldId('checks')} className={styles.stepTarget} tabIndex={-1} role="group" aria-label="检查小结">
        {!checked && !locked && <p className={styles.caption} role="status">填写内容已修改。下方是上次的检查结果，补填后请重新检查。</p>}
        <CheckList checks={visibleChecks??lab?.checks??[]} onLocate={writingDisabled?undefined:locateCheckField}/>
      </div>}
      {!locked && <Space wrap>
        <Button id={fieldId('check')} className={styles.stepTarget} disabled={writingDisabled} onClick={()=>save('observations')}>保存草稿并检查</Button>
        <Button id={fieldId('submit')} aria-labelledby={fieldId('submit-label')} className={styles.stepTarget}
          type="primary" loading={busy} disabled={writingDisabled} onClick={()=>save('submit')}>
          <span id={fieldId('submit-label')}>提交教师评阅</span>
        </Button>
      </Space>}
      {error && !error.duringRun && <Alert className={styles.notice} type="error" showIcon message={error.message}/>}
      {finished && nextStage && <Button type="primary" onClick={()=>onStage(nextStage.id)}>进入{phaseNames[nextStage.phase]}</Button>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
    </Card>}
  </div>;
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

function MonitoringAnswerForm({points,examples,baselines,phase,version,answer,disabled,onChange,onLocate,
  recordsId,recordsToggleId,analysisId,baselineId,analysisNeedsReview,reasonId,reasonNeedsReview,onOpenPlacement,onSelectFromTable,onOpenTool,filter}:{
  points:Landmark[],examples:ObservationEvidence[],baselines:MonitoringBaseline[],phase:Phase,version:number,
  answer:MonitoringAnswer,disabled:boolean,onChange:(answer:MonitoringAnswer)=>void,onLocate?:()=>void,
  recordsId:string,recordsToggleId:string,analysisId:string,baselineId:string,analysisNeedsReview:boolean,reasonId:string,reasonNeedsReview:boolean,onOpenPlacement?:()=>void,
  onSelectFromTable:(item:ObservationEvidence)=>void,onOpenTool:(id:'monitoring'|'reader')=>void,
  filter?:{name:string,records:ObservationEvidence[],clear:()=>void,locate:()=>void}
}) {
  const record = examples.find(item=>item.id===answer.measurementId);
  const matches = matchingBaselines(record,baselines);
  const baseline = matches.find(item=>item.id===answer.baselineId);
  const chooseRecord = (measurementId:string) => onChange({...answer,measurementId,baselineId:undefined});
  return <div className={styles.writeup}>
    <label className={styles.field}><span>拟布点地标</span>
      <Select aria-label="拟布点地标" value={answer.landmarkId||undefined} disabled={disabled} options={points.map(item=>({value:item.id,label:item.properties.name}))}
        onChange={landmarkId=>onChange({...answer,landmarkId})}/>
    </label>
    <Space wrap>{onLocate&&<Button size="small" onClick={onLocate}>在本次地图查看拟布点</Button>}
      {onOpenPlacement&&<Button size="small" onClick={onOpenPlacement}>返回自主布点比较</Button>}</Space>
    <details id={recordsId}>
      <summary id={recordsToggleId} className={styles.stepTarget}>{filter ? `${filter.name} · 本阶段监测记录`
        : disabled ? '查看本阶段监测记录' : '查看并选用本阶段监测记录'}</summary>
      <MonitoringEvidenceTable records={filter?.records ?? examples} phaseName={phaseNames[phase]} version={version}
        selection={disabled ? undefined : {id:answer.measurementId,choose:onSelectFromTable}}/>
    </details>
    {filter && <Space wrap className={styles.notice}><Tag>已筛选：{filter.name}</Tag>
      <Button size="small" onClick={filter.locate}>返回地图查看此点</Button>
      <Button size="small" onClick={filter.clear}>显示本阶段全部记录</Button>
    </Space>}
    <Space wrap>
      <Button size="small" onClick={()=>onOpenTool('monitoring')}>打开采样点位与时间图</Button>
      <Button size="small" onClick={()=>onOpenTool('reader')}>打开虚拟监测读数练习</Button>
    </Space>
    <label className={styles.field}><span>选用的监测记录</span>
      <Select aria-label="选用的监测记录" value={answer.measurementId||undefined} disabled={disabled} options={examples.map(item=>({value:item.id,label:evidenceLabel(item)}))}
        onChange={chooseRecord}/>
    </label>
    {baselines.length>0 && <div id={baselineId} tabIndex={-1} role="group" aria-label="选择较早记录" className={styles.stepTarget}>
      <label className={styles.field}><span>较早阶段的对照记录</span>
        <Select aria-label="较早阶段的对照记录" allowClear value={baseline?.id} disabled={disabled||!matches.length}
          placeholder={record?'选择本点位较早记录':'先选用一条本阶段记录'}
          notFoundContent="该点位没有同项目同单位的较早记录"
          options={matches.map(item=>({value:item.id,label:baselineLabel(item)}))}
          onChange={baselineId=>onChange({...answer,baselineId})}/>
        {record && !matches.length && <span className={styles.caption}>此记录无可配对的历史样例，可改选另一条本阶段记录。</span>}
      </label>
    </div>}
    {!disabled&&reasonNeedsReview&&<p className={styles.caption} role="status" id={reasonId+'-review'}>
      拟布点地标已变更，请核对原布点理由是否仍适用。已有理由与监测引用不会自动替换。
    </p>}
    <label className={styles.field}><span>布点理由（至少10字）</span>
      <Input.TextArea id={reasonId} aria-label="布点理由" aria-describedby={!disabled&&reasonNeedsReview?reasonId+'-review':undefined}
        rows={3} maxLength={5000} readOnly={disabled} value={answer.reason} onChange={e=>onChange({...answer,reason:e.target.value})}/>
    </label>
    {!disabled && analysisNeedsReview && <p className={styles.caption} role="status" id={`${analysisId}-review`}>
      选用的记录已变更，请核对原数据解读是否仍适用。
    </p>}
    <label className={styles.field}><span>监测数据解读（至少10字）</span>
      <Input.TextArea id={analysisId} className={styles.stepTarget} aria-label="监测数据解读" rows={3} maxLength={5000}
        aria-describedby={!disabled && analysisNeedsReview?`${analysisId}-review`:undefined}
        readOnly={disabled} value={answer.analysis} onChange={event=>onChange({...answer,analysis:event.target.value})}/>
    </label>
    {record && <div>
      <MonitoringEvidenceTable records={baseline?[record,baseline]:[record]} phaseName={phaseNames[phase]} version={version}/>
      {baseline && <MonitoringDifference record={record} baseline={baseline}/>}
    </div>}
  </div>;
}

function ClassroomProgress({api,user,eventId,setup,refresh,onMembers,onPending}:{
  api:any,user:any,eventId:string,setup:Setup,refresh:()=>void,onMembers?:()=>void,onPending?:()=>void
}) {
  const [origin,setOrigin] = useState('');
  const [rosterOpen,setRosterOpen] = useState(false);
  const [rosterStatus,setRosterStatus] = useState<ProgressStatus|'all'|null>(null);
  const [rosterSearch,setRosterSearch] = useState('');
  const rosterId = useId();
  const [rosterNotice,setRosterNotice] = useState('');
  useEffect(()=>setOrigin(window.location.origin),[]);
  const href = setup.id && setup.published && !setup.closed
    ? classroomBasePath + roleHref('student',{module:'student-diffusion',event:eventId,experiment:setup.id})
    : '';
  const share = href && origin ? new URL(href,origin).href : '';
  const loopback = origin && new URL(origin).hostname === '127.0.0.1';
  const progress = setup.progress;
  const total = Object.values(progress).reduce((sum,count)=>sum+count,0);
  const term = rosterSearch.trim().toLocaleLowerCase();
  const visible = (setup.roster ?? []).filter(entry=>(rosterStatus==='all' || entry.status===rosterStatus)
    && (!term || entry.name.toLocaleLowerCase().includes(term) || entry.username.toLocaleLowerCase().includes(term)));
  const showRoster = (status:ProgressStatus|'all') => {
    setRosterStatus(current=>current===status?null:status);
    setRosterSearch('');
  };
  const canAddStudents = !setup.closed && apiAllowed(user,'events.read','GET',`/ops/events/${eventId}`)
    && apiAllowed(user,'events.write','POST',studentRosterPath(eventId));
  return <section className={styles.classroomProgress} aria-label="课堂进度">
    <header><h3>课堂进度</h3><Space wrap>
      {canAddStudents && <Button size="small" onClick={()=>{setRosterNotice('');setRosterOpen(true);}}>批量加入学生</Button>}
      <Button size="small" onClick={refresh}>刷新进度</Button>
    </Space></header>
    {rosterNotice && <p className={styles.caption} role="status">{rosterNotice}</p>}
    <Space wrap aria-label="学生人数与实验状态">
      <Button size="small" type={rosterStatus==='all'?'primary':'default'} aria-expanded={rosterStatus==='all'}
        aria-controls={rosterId} onClick={()=>showRoster('all')}>已分配 {total} 人</Button>
      {(Object.keys(progressNames) as ProgressStatus[]).map(status=>status==='submitted' && onPending && progress.submitted>0
        ? <Button size="small" key={status} onClick={onPending}>待评阅 {progress.submitted} 人</Button>
        : <Button size="small" key={status} type={rosterStatus===status?'primary':'default'} aria-expanded={rosterStatus===status}
          aria-controls={rosterId} onClick={()=>showRoster(status)}>{progressNames[status]} {progress[status]} 人</Button>)}
    </Space>
    <section id={rosterId} className={rosterStatus ? styles.progressRoster : undefined} hidden={!rosterStatus} aria-label="学生课堂进度">
      {rosterStatus && <>
        <Space wrap><strong>{rosterStatus==='all'?'全部学生':progressNames[rosterStatus]}</strong>
          <Input size="small" allowClear aria-label="查找课堂学生" placeholder="输入姓名或账号" value={rosterSearch}
            onChange={event=>setRosterSearch(event.target.value)}/>
        </Space>
        <p className={styles.caption} role="status">{visible.length ? `显示 ${visible.length} 名学生` : '当前筛选下暂无学生。'}</p>
        {visible.length>0 && <ul className={styles.progressRosterList} tabIndex={0} aria-label="学生名单">{visible.map(entry=><li key={entry.id}>
          <span><strong>{entry.name}</strong>{entry.username!==entry.name&&<small>（{entry.username}）</small>}</span>
          <Tag color={entry.status==='submitted'?'processing':entry.status==='returned'?'warning':entry.status==='reviewed'?'success':undefined}>
            {progressNames[entry.status]}
          </Tag>
        </li>)}</ul>}
      </>}
    </section>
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

function SetupForm({api,user,eventId,scenarioId,phase,setup,onSaved,onDirtyChange,onBusyChange}:{
  api:any,user:any,eventId:string,scenarioId:string,phase:Phase,setup:Setup,onSaved:()=>void,
  onDirtyChange:(dirty:boolean)=>void,onBusyChange:(busy:boolean)=>void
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
  const savedSettings = useRef(JSON.stringify([setup.config,setup.config.readings||[]]));
  const dirty = savedSettings.current!==JSON.stringify([config,readings]);
  useEffect(()=>onDirtyChange(dirty),[dirty,onDirtyChange]);
  useEffect(()=>onBusyChange(busy),[busy,onBusyChange]);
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
      if (published) {
        savedSettings.current = JSON.stringify([config,readings]);
        onDirtyChange(false);
      }
      onSaved();
    } catch(err:any){setError(err.message);}
    finally{setBusy(false);}
  };
  return <>
    <Space wrap className={styles.notice}><Tag color={setup.published?'success':'default'}>{setup.published?'已开放':'未开放'}</Tag>
      {setup.version>0 && <Tag>配置 v{setup.version}</Tag>}
      {dirty && <Tag color="warning">有未保存的设置</Tag>}
      {!setup.published && !setup.closed && <Button type="primary" loading={busy} disabled={busy} onClick={()=>save(true)}>
        开放{phaseNames[phase]}
      </Button>}
    </Space>
    {!setup.published && !setup.closed && <p className={styles.caption}>开放后，已分配的学生可以进入本阶段。可先核对下方设置。</p>}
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

function ReviewForm({api,user,detail,student,onSaved,onDirtyChange,onBusyChange}:Pick<Props,'api'|'user'> & {
  detail:Detail,student:string,onSaved:(returned:boolean)=>void,onDirtyChange:(dirty:boolean)=>void,onBusyChange:(busy:boolean)=>void
}) {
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
  const [revisionTarget,setRevisionTarget] = useState<RevisionTarget>();
  const [score,setScore] = useState<number|null>(lab.score);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [selected,setSelected] = useState('');
  const [reviewLayer,setReviewLayer] = useState('gas');
  const reviewMap = useRef<HTMLDivElement>(null);
  const focusOnCurrentLayer = useRef(false);
  const focusMap = useCallback(()=>{
    reviewMap.current?.focus({preventScroll:true});
    reviewMap.current?.scrollIntoView({block:'start'});
  },[]);
  const locateEvidence = (id:string) => {
    setSelected(id);
    if (reviewLayer==='gas') focusMap();
    else {
      focusOnCurrentLayer.current = true;
      setReviewLayer('gas');
    }
  };
  useEffect(()=>{
    if (reviewLayer!=='gas' || !focusOnCurrentLayer.current) return;
    const frame = requestAnimationFrame(()=>{
      focusOnCurrentLayer.current = false;
      focusMap();
    });
    return ()=>cancelAnimationFrame(frame);
  },[reviewLayer,focusMap]);
  const readOnly = lab.status!=='submitted';
  const dirty = !readOnly && (feedback!==(lab.feedback ?? '') || score!==lab.score || revisionTarget!==undefined);
  useEffect(()=>onDirtyChange(dirty),[dirty,onDirtyChange]);
  const save = async (returned:boolean) => {
    if (busy) return;
    onBusyChange(true);
    setBusy(true);setError('');
    try{await api(`${base}/${lab.id}/review`,{method:'POST',
      body:{version:lab.version,returned,feedback,score,...(returned && {revisionTarget})}});onSaved(returned);}
    catch(err:any){setError(err.message);}
    finally{setBusy(false);onBusyChange(false);}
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
      <ResultMaps api={api} user={user} detail={detail} onLandmark={setSelected} selectedId={selected}
        activeLayer={reviewLayer} onLayer={setReviewLayer} frameRef={reviewMap}/>
      {!!lab.observations.landmarks?.length && <ul className={styles.answers} aria-label="学生地标判读">{lab.observations.landmarks.map(item=>{
        const finding = lab.checks.find(check=>check.key==='landmarkMatch')?.judgments?.find(judgment=>judgment.id===item.id);
        const landmark = landmarks.find(point=>point.id===item.id);
        return <li key={item.id} className={item.id===selected?styles.selected:''}>
          {lab.result && landmark ? <Button type="link" size="small" aria-label={`在提交地图定位${landmark.properties.name}`}
            onClick={()=>locateEvidence(item.id)}>{landmark.properties.name}</Button> : landmark?.properties.name}
          {' · '}{choices.find(answer=>answer.value===item.state)?.label}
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
          {key:'point',label:'拟布点地标',children:lab.result && point
            ? <Button type="link" size="small" aria-label={`在提交地图定位拟布点${point.properties.name}`}
              onClick={()=>locateEvidence(point.id)}>{point.properties.name}</Button>
            : point?.properties.name||'—'},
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
      {readOnly && lab.revisionTarget && <p>退回定位　{revisionTargets[lab.revisionTarget]}</p>}
      {!readOnly && <label className={styles.field}><span>退回时定位到（可选）</span>
        <Select aria-label="退回时定位到" allowClear value={revisionTarget} disabled={busy}
          placeholder="选择需要修改的位置"
          options={Object.entries(revisionTargets).map(([value,label])=>({value,label}))}
          onChange={setRevisionTarget}/>
      </label>}
      {error && <Alert type="error" message={error} showIcon/>}
      {busy && <p className={styles.caption} role="status">正在保存评阅，请稍候…</p>}
      {!readOnly && <Space wrap><Button disabled={!feedback.trim()||busy} onClick={()=>save(true)}>退回修改</Button>
        <Button type="primary" loading={busy} disabled={score===null||!feedback.trim()} onClick={()=>save(false)}>保存评分</Button></Space>}
    </section>
  </div>;
}

function TeacherExperiment({api,user,eventId,cases,configs,eventClosed,onChange,onChanged,onExitGuardChange}:
Pick<Props,'api'|'user'|'onChange'|'onExitGuardChange'> & {
  eventId:string,cases:{id:string,name:string}[],configs:Entry[],eventClosed:boolean,onChanged:()=>void
}) {
  const {query} = useRouter();
  const startScenario = cases.find(item=>item.id===query.labScenario);
  const [scenarioId,setScenarioId] = useState(startScenario?.id || configs[0]?.scenarioId || cases[0]?.id || '');
  const [phase,setPhase] = useState<Phase>(query.labPhase==='middle'||query.labPhase==='late' ? query.labPhase : 'initial');
  const [setupDirty,setSetupDirty] = useState(false);
  const [setupBusy,setSetupBusy] = useState(false);
  const [reviewDirty,setReviewDirty] = useState(false);
  const [reviewBusy,setReviewBusy] = useState(false);
  const [pendingNavigation,setPendingNavigation] = useState<{
    leave:()=>void,kind:'switch'|'exit'|'review',includeSetup?:boolean
  }|null>(null);
  const applySetupSelection = (selection:{scenarioId:string,phase:Phase}) => {
    setSetupDirty(false);
    setScenarioId(selection.scenarioId);
    setPhase(selection.phase);
  };
  const selectSetup = (selection:{scenarioId:string,phase:Phase}) => {
    if (setupBusy || selection.scenarioId===scenarioId && selection.phase===phase) return;
    if (setupDirty) setPendingNavigation({leave:()=>applySetupSelection(selection),kind:'switch'});
    else applySetupSelection(selection);
  };
  useEffect(()=>{
    if (!setupDirty && !reviewDirty && !reviewBusy) return;
    onExitGuardChange(leave=>{
      if (!reviewBusy) setPendingNavigation(current=>current ?? {
        leave,kind:reviewDirty?'review':'exit',includeSetup:reviewDirty&&setupDirty
      });
    });
    const warn = (event:BeforeUnloadEvent) => {event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return ()=>{
      onExitGuardChange(null);
      window.removeEventListener('beforeunload',warn);
    };
  },[onExitGuardChange,setupDirty,reviewDirty,reviewBusy]);
  const [selectedReview,setSelectedReview] = useState<ReviewEntry|null>(null);
  const [savedReview,setSavedReview] = useState<{id:string,message:string}|null>(null);
  const reviewId = selectedReview?.id || '';
  const reviewPanel = useRef<HTMLElement>(null);
  const reviewList = useRef<HTMLElement>(null);
  const focusReviewList = useRef(false);
  const [activeTab,setActiveTab] = useState('setup');
  const [reviewClassroom,setReviewClassroom] = useState<{id:string;label:string}>();
  const [reviewStatus,setReviewStatus] = useState<ReviewStatus>();
  const [reviewPhase,setReviewPhase] = useState<Phase>();
  const [searchText,setSearchText] = useState('');
  const [name,setName] = useState('');
  const [exporting,setExporting] = useState(false);
  const filters = new URLSearchParams({eventId});
  if (reviewStatus) filters.set('status',reviewStatus);
  if (reviewPhase) filters.set('phase',reviewPhase);
  if (reviewClassroom) filters.set('classroomConfigId',reviewClassroom.id);
  if (name) filters.set('student',name);
  const setup = useLoad(api,scenarioId?`${base}/setup?eventId=${eventId}&scenarioId=${scenarioId}&phase=${phase}`:null);
  const reviews = useLoad(api,`${base}/reviews?${filters}`,0,{keepPreviousData:false});
  const review = useLoad(api,reviewId?`${base}/reviews/${reviewId}`:null,0,{keepPreviousData:false});
  const pending = ((reviews.data || []) as ReviewEntry[]).filter(record=>record.status==='submitted');
  const nextPending = pending.find(record=>record.id!==reviewId);
  const selectReview = (entry:ReviewEntry|null) => {
    setReviewDirty(false);
    setSelectedReview(entry);
    setSavedReview(null);
  };
  const leaveReview = (leave:()=>void) => {
    if (reviewBusy) return;
    if (reviewDirty) setPendingNavigation({leave,kind:'review'});
    else leave();
  };
  const openClassroomPending = (id:string) => {
    setReviewClassroom({id,label:cases.find(item=>item.id===scenarioId)?.name || scenarioId});
    setReviewPhase(phase);
    setReviewStatus('submitted');
    setName('');
    setSearchText('');
    selectReview(null);
    focusReviewList.current = true;
    setActiveTab('reviews');
    reviews.reload();
  };
  useEffect(()=>{
    if (activeTab!=='reviews' || !focusReviewList.current) return;
    const frame = requestAnimationFrame(()=>{
      focusReviewList.current = false;
      reviewList.current?.focus();
    });
    return ()=>cancelAnimationFrame(frame);
  },[activeTab]);
  useEffect(()=>{
    const panel = reviewPanel.current;
    if (!panel) return;
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  },[reviewId]);
  return <>
    <Modal title={pendingNavigation?.kind==='review'?'有未保存的评阅修改':'有未保存的实验设置'}
      open={!!pendingNavigation} onCancel={()=>setPendingNavigation(null)}
      footer={<Space wrap>
        <Button onClick={()=>setPendingNavigation(null)}>继续编辑</Button>
        <Button danger disabled={setupBusy||reviewBusy} onClick={()=>{
          setPendingNavigation(null);
          pendingNavigation?.leave();
        }}>{pendingNavigation?.kind==='review'&&!pendingNavigation.includeSetup?'放弃评阅修改'
          :pendingNavigation?.kind==='switch'?'放弃修改并切换':'放弃修改并离开'}</Button>
      </Space>}>
      <p>{pendingNavigation?.kind==='review'?'请返回当前提交保存评分或退回意见，或放弃本次修改后继续。'
        :pendingNavigation?.kind==='switch'?'请返回当前设置保存修改，或放弃本次修改再切换案例或阶段。'
        :'请返回当前设置保存修改，或放弃本次修改再离开此页。'}</p>
      {pendingNavigation?.includeSetup && <p>发布与设置中也有未保存的修改，离开此页将一并放弃。</p>}
    </Modal>
    <Tabs activeKey={activeTab} onChange={key=>{
    leaveReview(()=>{
      setActiveTab(key);
      if (key==='reviews') reviews.reload();
      else {
        if (reviewDirty) selectReview(null);
        if (!setupDirty && !setupBusy) setup.reload();
      }
    });
  }} items={[
    {key:'setup',label:'发布与设置',children:<Card title="按案例与阶段开放实验">
      <Space wrap className={styles.notice}>
        <Select aria-label="教学案例" value={scenarioId} options={fieldOptions(cases)} disabled={setupBusy}
          onChange={value=>selectSetup({scenarioId:value,phase})}/>
      </Space>
      <nav className={styles.phaseNavigation} aria-label="教师阶段设置">
        {(Object.entries(phaseNames) as [Phase,string][]).map(([value,title])=>{
          const stage = configs.find(item=>item.scenarioId===scenarioId && item.phase===value);
          const label = eventClosed?'事件已结案':stage?.published?'已开放':stage?'待开放':'未配置';
          return <div key={value} className={styles.phaseItem} aria-current={value===phase?'page':undefined}>
            <Button type="link" disabled={setupBusy} onClick={()=>selectSetup({scenarioId,phase:value})}>{title}</Button>
            <span>{label}</span>
          </div>;
        })}
      </nav>
      <Loaded state={setup}>{(data:Setup)=>{
        const openTool = (target:string) => onChange(target,{event:eventId,returnLab:eventId,labPhase:phase,labScenario:scenarioId});
        const configId = data.id;
        return <>
          <ClassroomProgress key={`${eventId}:${scenarioId}:${phase}`} api={api} user={user} eventId={eventId} setup={data} refresh={setup.reload}
            onPending={configId && apiAllowed(user,'teaching-diffusion.read','GET',`${base}/reviews`)
              ? ()=>openClassroomPending(configId) : undefined}
            onMembers={pageAllowed(user,'event-flow')?()=>openTool('event-flow'):undefined}/>
          <SetupForm key={`${scenarioId}:${phase}:${data.version}`} api={api} user={user} eventId={eventId} scenarioId={scenarioId} phase={phase}
            onDirtyChange={setSetupDirty} onBusyChange={setSetupBusy}
            setup={data} onSaved={()=>{setup.reload();onChanged();}}/>
        </>;
      }}</Loaded>
    </Card>},
    {key:'reviews',label:'学生提交与评阅',children:<>
      <section aria-label="学生提交" ref={reviewList} tabIndex={-1}><Card className={styles.card} title="学生提交">
        {reviewClassroom && <Space wrap className={styles.notice}>
          <Tag color="cyan">本班 · {reviewClassroom.label}</Tag>
          <Button size="small" onClick={()=>leaveReview(()=>{setReviewClassroom(undefined);selectReview(null);})}>清除课堂范围</Button>
        </Space>}
        <Space wrap className={styles.notice}>
          <Button type={reviewStatus==='submitted'?'primary':'default'} aria-pressed={reviewStatus==='submitted'}
            onClick={()=>setReviewStatus(reviewStatus==='submitted'?undefined:'submitted')}>只看待评阅</Button>
          <Select aria-label="评阅状态" allowClear value={reviewStatus} placeholder="全部状态"
            options={reviewStatuses.map(value=>({value,label:statusNames[value]}))}
            onChange={value=>leaveReview(()=>{setReviewStatus(value);selectReview(null);})}/>
          <Select aria-label="筛选事故阶段" allowClear value={reviewPhase} placeholder="全部阶段"
            options={Object.entries(phaseNames).map(([value,label])=>({value,label}))}
            onChange={value=>leaveReview(()=>{setReviewPhase(value);setReviewClassroom(undefined);selectReview(null);})}/>
          <Input.Search aria-label="筛选学生" allowClear maxLength={100} placeholder="输入姓名或账号" value={searchText}
            onChange={event=>setSearchText(event.target.value)}
            onSearch={value=>leaveReview(()=>{setName(value.trim());selectReview(null);})}/>
          <Button onClick={reviews.reload}>刷新提交</Button>
          <Button loading={exporting} onClick={async()=>{
            setExporting(true);
            try { await attempt(()=>download(api,`${base}/reviews/export?${filters}`,'扩散实验成绩与反馈.xlsx')); }
            finally { setExporting(false); }
          }}>导出成绩与反馈</Button>
        </Space>
        <div aria-busy={reviews.loading}>
          {reviewStatus==='submitted' && reviews.data && !reviews.error && <p className={styles.caption} role="status">待评阅 {pending.length} 份</p>}
          <Loaded state={reviews}>{(records:ReviewEntry[])=>
            records.length ? <div className={styles.submissions}>{records.map(record=><button key={record.id} type="button"
              aria-pressed={record.id===reviewId} aria-disabled={reviewBusy} onClick={()=>{
                if (record.id!==reviewId) leaveReview(()=>selectReview(record));
              }}>
              <strong>{record.student}{record.username!==record.student&&`（${record.username}）`}</strong>
              <span>{phaseNames[record.phase]} · {record.title}{record.score!==null&&` · ${record.score} 分`}</span>
              <Tag color={record.status==='submitted'?'processing':'default'}>{statusNames[record.status]}</Tag>
            </button>)}</div> : <Empty description={name||reviewPhase||reviewStatus?'当前筛选条件下暂无提交':'暂无学生提交'}/>}</Loaded>
        </div>
      </Card></section>
      {selectedReview && <section ref={reviewPanel} tabIndex={-1} aria-label="查看与评阅"><Card
        title={`查看与评阅 · ${selectedReview.student} · ${phaseNames[selectedReview.phase]}`}>
        {review.loading && <p className={styles.caption} role="status">正在加载此提交…</p>}
        {!review.loading && <Loaded state={review}>{(data:Detail)=><ReviewForm key={`${data.lab!.id}:${data.lab!.version}`} api={api} user={user}
          detail={data} student={selectedReview.student} onDirtyChange={setReviewDirty} onBusyChange={setReviewBusy} onSaved={returned=>{
            setReviewDirty(false);
            setSavedReview({id:reviewId,message:returned?'已退回学生修改。':'评分已保存。'});
            review.reload();reviews.reload();
          }}/>}</Loaded>}
        {savedReview?.id===reviewId && <div className={styles.notice}>
          <p role="status">{savedReview.message}</p>
          {!reviews.error && !reviews.loading && reviews.data && (nextPending
            ? <Button type="primary" onClick={()=>leaveReview(()=>selectReview(nextPending))}>评阅下一份</Button>
            : (!reviewStatus || reviewStatus==='submitted') && <p>当前筛选下的待评阅提交已处理完毕。</p>)}
        </div>}
      </Card></section>}
    </>}
    ]}/>
  </>;
}

function OpenStudentExperiment({configId,...props}:StudentExperimentContext & {configId:string}) {
  const detail = useLoad(props.api,`${base}/${configId}`,0,{keepPreviousData:false});
  return <Loaded state={detail}>{(data:Detail)=><StudentExperiment {...props} detail={data}/>}</Loaded>;
}

function StudentExperimentQueue({entries,events,availability,onOpen}:{
  entries:Entry[],events:EventChoice[],availability:ReturnType<typeof useLoad>,onOpen:(eventId:string,entry:Entry)=>void
}) {
  const [refreshRequested,setRefreshRequested] = useState(false);
  const {data,error,loading,reload} = availability;
  const byEvent = new Map(events.map(event=>[event.id,event]));
  const rows = entries.flatMap(entry=>{
    const event = byEvent.get(entry.eventId);
    if (!event) return [];
    const closed = !entry.published || event.stage==='closed';
    const pending = !closed && entry.status!=='submitted' && entry.status!=='reviewed';
    return closed && !entry.status ? [] : [{entry,event,closed,pending}];
  });
  const pendingOrder = {returned:0,draft:1,new:2,submitted:3,reviewed:4};
  const pending = rows.filter(row=>row.pending)
    .sort((a,b)=>pendingOrder[a.entry.status ?? 'new']-pendingOrder[b.entry.status ?? 'new']);
  const history = rows.filter(row=>!row.pending);
  const actions = {returned:'修改后重交',draft:'继续草稿',new:'开始实验',submitted:'查看提交',reviewed:'查看成绩与反馈'};
  const list = (items:typeof rows,empty:string) => items.length ? <div className={`${styles.submissions} ${styles.studentQueue}`}>
    {items.map(({entry,event,closed})=><button key={entry.id} type="button" onClick={()=>onOpen(entry.eventId,entry)}>
      <strong>{event.name}</strong>
      <span>{phaseNames[entry.phase]} · {entry.title}</span>
      <span className={styles.queueAction}>
        <Tag color={!closed&&entry.status==='returned'?'warning':undefined}>
          {closed?'已关闭':entry.status?statusNames[entry.status]:'未开始'}
        </Tag>
        <span>{closed?'查看历史记录':actions[entry.status ?? 'new']}</span>
        {!closed && entry.status==='returned' && entry.revisionTarget && <span>修改位置 · {revisionTargets[entry.revisionTarget]}</span>}
      </span>
    </button>)}
  </div> : <Empty description={empty}/>;
  return <Card title="我的扩散实验" role="region" aria-label="我的扩散实验" className={styles.card}
    extra={<Button size="small" aria-disabled={loading} onClick={()=>{
      if (loading) return;
      setRefreshRequested(true);
      reload();
    }}>刷新实验列表</Button>}>
    <div className={styles.caption} role="status">
      {loading?'正在查询实验…':error
        ? (data?'刷新失败，当前显示上次加载的结果。请重试。':'无法加载实验列表，请重试。')
        : refreshRequested?'实验列表已更新。':null}
    </div>
    {data && <Tabs items={[
      {key:'pending',label:`待完成（${pending.length}）`,children:list(pending,
        events.length?'暂无待完成的实验':'暂未加入教学事件。请联系教师分配。')},
      {key:'history',label:`提交与历史（${history.length}）`,children:list(history,'暂无提交或历史记录')}
    ]}/>}
  </Card>;
}

export default function StudentDiffusionLab({api,user,e,experimentId,revision,onChange,onExitGuardChange}:Props) {
  const teacher = user.role!=='student';
  const eventId = e?.id || '';
  const available = useLoad(api,`${base}/available${eventId?`?eventId=${eventId}`:''}`,revision);
  const events:EventChoice[] = available.data?.events||[];
  const configs:Entry[] = available.data?.configs||[];
  const lessonPacks:LessonPack[] = available.data?.lessonPacks||[];
  const selectedConfig = configs.find(item=>item.id===experimentId);
  const configId = selectedConfig?.id;
  const [sampleDialog,setSampleDialog] = useState<Record<string,unknown>|null>(null);
  const requestedStage = useRef<{id:string,focus:StageFocus}|null>(null);
  const takeStageFocus = useCallback((id:string)=>{
    const target = requestedStage.current;
    requestedStage.current=null;
    return target?.id===id ? target.focus : undefined;
  },[]);
  const go = (event:string,experiment='') => onChange('student-diffusion',{event,experiment});
  return <div className={styles.workspace}>
    <header className={styles.header}><div>
      <Typography.Title level={2}>{teacher?'扩散实验设置与评阅':'学生污染物扩散实验'}</Typography.Title>
      <p>{teacher?'按事件开放实验阶段，查看学生提交。':'从待完成列表进入实验，或按事件筛选。'}</p>
    </div><Space wrap>
      {!teacher && !!configId && <Button onClick={()=>go('')}>返回我的扩散实验</Button>}
      <Button onClick={()=>onChange('map')}>返回环境应急一张图</Button>
    </Space></header>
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
      {teacher && available.data && !events.length && <p className={styles.caption}>请先创建教学事件并分配学生。</p>}
      {!teacher && available.data && events.some(event=>event.id===eventId) && !configs.length && <p className={styles.caption}>教师尚未开放此事件的扩散实验。</p>}
    </Card>
    {available.error && teacher && <Alert className={styles.notice} type="error" showIcon message={available.error} action={<Button size="small" onClick={()=>go('')}>返回事件列表</Button>}/>}
    {!teacher && available.data && experimentId && !configId && <Alert className={styles.notice} type="warning" message="此实验当前不可访问，请选择已开放的阶段。"/>}
    {!teacher && !configId && <StudentExperimentQueue key={eventId} entries={configs} events={events} availability={available}
      onOpen={(event,entry)=>{
        if (entry.status==='returned'||entry.status==='reviewed') requestedStage.current={id:entry.id,focus:'feedback'};
        go(event,entry.id);
      }}/>}
    {teacher && eventId && available.data && <TeacherExperiment key={eventId} api={api} user={user} eventId={eventId}
      cases={available.data.cases} configs={configs} eventClosed={events.find(event=>event.id===eventId)?.stage==='closed'}
      onChange={onChange} onChanged={available.reload} onExitGuardChange={onExitGuardChange}/>}
    {!teacher && configId && <OpenStudentExperiment key={JSON.stringify([user.id,configId])} configId={configId} api={api} user={user}
      entries={configs.filter(item=>item.scenarioId===selectedConfig?.scenarioId)}
      phaseList={available} eventClosed={events.find(event=>event.id===eventId)?.stage==='closed'}
      onStage={(id,focus='navigation')=>{requestedStage.current={id,focus};go(eventId,id);}} takeStageFocus={takeStageFocus}
      onExitGuardChange={onExitGuardChange}/>}
    <ActionDialog dialog={sampleDialog} close={()=>setSampleDialog(null)} completed={available.reload}/>
  </div>;
}
