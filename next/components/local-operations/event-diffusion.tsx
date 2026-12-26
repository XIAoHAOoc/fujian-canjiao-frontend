import {useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Button,Card,Descriptions,Drawer,Form,Input,InputNumber,Modal,Select,Space,Table,Tag} from 'antd';
import dynamic from 'next/dynamic';
import {apiAllowed} from './subsystems';
import {download,stamp,useLoad} from './common';
import analytical from '../../../local/analytical-catalog.json';
import {gasTeachingDefaults,slabTeachingDefaults,teachingMapping} from '../../../local/dispersion-teaching-defaults.cjs';
import {phasePlanFor} from '../../../local/diffusion-phase-defaults.cjs';
import {diffusionDisplay} from '../../../local/diffusion-display.cjs';
import s from '../../styles/event-diffusion.module.css';
const SlabLab=dynamic(()=>import('./slab-lab'));
const AftoxLab=dynamic(()=>import('./aftox-native-lab'));
const DiffusionMap=dynamic(()=>import('./satellite-map')); 
const phaseNames={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const expected={AFTOX:'aftox-native',SLAB:'slab','本地高斯烟羽':'gas'};
const phaseItems=Object.entries(phaseNames).map(([key,label])=>({key,label}));

function sameCaseLocation(left:any,right:any){
 return !!left&&!!right&&left.id===right.id&&left.pollutant===right.pollutant&&left.lon===right.lon&&left.lat===right.lat;
}

function phaseDistances(record:any){
 const rows=record?.source?.model==='aftox-native'?record.source.output?.summary?.thresholds:undefined;
 if(!rows?.length){
  const {level,levels}=record.input.mapping||{};
  if(levels?.length)return levels.join(' / ')+' ppmv';
  return level!=null?`${level} mg/m³`:'详见模型结果';
 }
 return rows.map(row=>`${row.requestedThreshold} ${row.unit==='ppm'?'ppm':'mg/m³'} · ${row.maximumDistance==null?'未报告距离':`${row.maximumDistance} m`}`).join('；');
}

export default function EventDiffusion(props:any){
 const {api,eventId,e,user,revision,teachingEvent}=props;
 const catalog=useLoad(api,'/ops/models/diffusion/catalog'),records=useLoad(api,`/ops/models${eventId?'?eventId='+eventId:''}`,revision);
 const [scenario,setScenario]=useState<any>(null),[parameters,setParameters]=useState<any>({}),[model,setModel]=useState('AFTOX'),[entered,setEntered]=useState(false),[phase,setPhase]=useState('initial'),[part,setPart]=useState('selection');
 const [result,setResult]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[modelId,setModelId]=useState<string>(),[mapping,setMapping]=useState<any>({basis:''}),[lab,setLab]=useState(false),[gas,setGas]=useState(false),[gasForm]=Form.useForm();
 const gasPreset=useMemo(()=>gasTeachingDefaults(scenario,phase),[scenario,phase]);
 useEffect(()=>{gasForm.resetFields();gasForm.setFieldsValue(gasPreset.input);},[gasForm,gasPreset]);
 const lock=useRef(false),scope=useRef(eventId);scope.current=eventId;
 const panelRef=useRef<HTMLElement>(null),toolbarRef=useRef<HTMLElement>(null);
 const phaseDrafts=useRef<Record<string,{parameters:any;model:string;part:string;modelId?:string;mapping:any;result:any;computed:any}>>({});
 const [computed,setComputed]=useState<any>(null);
 const [panelOpen,setPanelOpen]=useState(true),[historyOpen,setHistoryOpen]=useState(false),[notice,setNotice]=useState('');
 const [compareOpen,setCompareOpen]=useState(false);
 const caseItem=catalog.data?.items.find(item=>item.scenario.id===scenario?.id);
 const previousCase=!!caseItem&&!sameCaseLocation(caseItem.scenario,scenario);
 const phasePlans=previousCase?undefined:caseItem?.phases||phasePlanFor(scenario?.id);
 const currentPlan=phasePlans?.[phase];
 const solverPlan=currentPlan?.model===model?currentPlan:undefined;
 const slabPreset=useMemo(()=>model==='SLAB'&&solverPlan?.solverDefaults?.idspl!=null
  ?slabTeachingDefaults(scenario,solverPlan):null,[model,scenario,solverPlan]);
 const presetContext=JSON.stringify([user.id,eventId,teachingEvent?.id,scenario?.id,scenario?.lon,scenario?.lat,phase,model]);
 const activePresetContext=useRef(presetContext);activePresetContext.current=presetContext;
 const pendingPreset=useRef<{context:string;id:string}>();
 const [presetError,setPresetError]=useState<{context:string;message:string}>();
 const canWrite=!previousCase&&apiAllowed(user,'models.write')&&(!eventId||e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator')));
 const source=(records.data||[]).find(r=>r.id===modelId)||(computed?.id===modelId?computed:null),hasChanged=()=>{setResult(null);setError('');setNotice('');};
 const openSolver=()=>{setError('');setNotice('');model==='本地高斯烟羽'?setGas(true):setLab(true);};
 const adoptComputed=(r:any)=>{
  if(model==='AFTOX'&&r.summary?.kind!=='contours'){setNotice('本次计算已保存，但当前计算目标不是范围。请在AFTOX中选择“核定阈值的原生范围”后重新运行。');return;}
  setComputed({...r,createdAt:r.createdAt||new Date().toISOString()});setModelId(r.id);setResult(null);setLab(false);setPart('parameters');setError('');setNotice('模型计算已保存并自动选中。请核对下方阈值及采用依据，再生成范围。');records.reload();
 };
 const loadCase=(item:any)=>{const plans=item.phases||phasePlanFor(item.scenario.id);const initial=plans.initial;phaseDrafts.current={};setCompareOpen(false);setComputed(null);setScenario(structuredClone(item.scenario));setParameters(structuredClone(initial?.parameters||item.parameters));setModel(initial?.model&&initial.model!=='待选择'?initial.model:item.model);setMapping(teachingMapping(initial?.model&&initial.model!=='待选择'?initial.model:item.model,initial));setModelId(undefined);setEntered(false);setPhase('initial');setPart('selection');setResult(null);setError('');setNotice('');};
 useEffect(()=>{
  const items=catalog.data?.items;
  const item=items?.find(item=>item.scenario.id===teachingEvent?.id)||items?.[0];
  if(item)loadCase(item);
 },[catalog.data,eventId,teachingEvent?.id]);
 const runAction=async(fn:()=>Promise<any>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{return await fn();}catch(err:any){setError(err.message);}finally{lock.current=false;setBusy(false);}};
 const saveRange=(sourceId:string,values:any,parameterNotes:any)=>{
  const rangeMapping=model==='SLAB'?{
   weatherIndex:values.weatherIndex??0,planeIndex:values.planeIndex??0,windFrom:values.windFrom,
   levels:values.level2==null?[values.level]:[values.level,values.level2],unit:'ppmv',basis:values.basis,
  }:values;
  return api('/ops/models',{method:'POST',body:{
   name:`${scenario.name} · ${phaseNames[phase]} · 计算范围`.slice(0,200),model:'event-diffusion',...(eventId?{eventId}:{}),
   input:{scenario,parameters:parameterNotes,model,phase,mode:'calculation',modelId:sourceId,mapping:rangeMapping},
  }});
 };
 const showRange=(record:any)=>{
  setResult(record);setPart('results');setNotice('');records.reload();
  panelRef.current?.scrollTo({top:0});
 };
 const save=()=>runAction(async()=>{
  const saved=await saveRange(modelId,mapping,parameters);
  if(presetContext===activePresetContext.current)showRange(saved);
 });
 const runSlabPreset=()=>runAction(async()=>{
  if(!canWrite||!slabPreset)return;
  setPresetError(undefined);setNotice('');
  let sourceId=pendingPreset.current?.context===presetContext?pendingPreset.current.id:undefined;
  const presetMapping=teachingMapping('SLAB',solverPlan);
  try{
   if(!sourceId){
    const calculation=await api('/ops/models',{method:'POST',body:{
     name:slabPreset.name,model:'slab',input:slabPreset.input,...(eventId?{eventId}:{}),
    }});
    sourceId=calculation.id;
    pendingPreset.current={context:presetContext,id:calculation.id};
   }
   if(presetContext!==activePresetContext.current)return;
   const saved=await saveRange(sourceId,presetMapping,solverPlan.parameters);
   pendingPreset.current=undefined;
   if(presetContext!==activePresetContext.current)return;
   setComputed(null);setModelId(sourceId);setMapping(presetMapping);setParameters(solverPlan.parameters);
   showRange(saved);
  }catch(err:any){
   if(presetContext!==activePresetContext.current)return;
   if(sourceId)records.reload();
   setPresetError({context:presetContext,message:sourceId
    ?`SLAB 计算已保存，绘制范围失败。可直接重试绘图。${err.message}`
    :`SLAB 运行失败。${err.message}`});
  }
 });
 const reopen=(record:any)=>runAction(async()=>{
  const context=eventId,saved=await api(`/ops/models/${record.id}/diffusion`);if(context!==scope.current)return;
  if(!sameCaseLocation(saved.input.scenario,scenario))phaseDrafts.current={};
  else if(saved.input.phase!==phase)rememberPhase();
  setCompareOpen(false);setPanelOpen(true);setComputed(null);
  const p=saved.input,isReference=p.mode!=='calculation';setScenario(p.scenario);setParameters(p.parameters);setModel(p.model);setPhase(p.phase);setModelId(isReference?undefined:p.modelId);setMapping(!isReference&&p.mapping?{...p.mapping,...(p.mapping.levels?{level:p.mapping.levels[0],level2:p.mapping.levels[1]}:{})}:{basis:''});setEntered(true);setPart(isReference?'parameters':'results');setResult(isReference?null:saved);setNotice(isReference?'该历史记录是圆形示意资料，已停止上图。背景参数已载入，请运行模型并选择计算记录生成实际计算范围。':'');setHistoryOpen(false);
 });
 const rememberPhase=()=>{phaseDrafts.current[phase]={parameters,model,part,modelId,mapping,result,computed};};
 const choosePhase=(value:string)=>{
  if(value===phase||busy)return;
  rememberPhase();
  const plan=phasePlans?.[value],draft=phaseDrafts.current[value];
  const nextModel=draft?.model||(plan?.model&&plan.model!=='待选择'?plan.model:caseItem?.model||model);
  setNotice('');setError('');setPhase(value);
  setParameters(draft?.parameters??structuredClone(plan?.parameters||caseItem?.parameters||parameters));
  setModel(nextModel);
  setMapping(draft?.mapping??teachingMapping(nextModel,plan));
  setPart(draft?.part??'selection');setResult(draft?.result??null);
  setModelId(draft?.modelId);setComputed(draft?.computed??null);
 };
 const changeParameter=(key,value)=>{setParameters(p=>({...p,[key]:value}));setModelId(undefined);hasChanged();};
 const calculateGas=()=>runAction(async()=>{
  const v=await gasForm.validateFields(),context=eventId;const saved=await api('/ops/models',{method:'POST',body:{name:`${scenario.name} · ${phaseNames[phase]}高斯计算`.slice(0,200),model:'gas',input:{...v,lon:scenario.lon,lat:scenario.lat},...(eventId?{eventId}:{})}});
  if(context===scope.current){setComputed({...saved,createdAt:saved.createdAt||new Date().toISOString()});setModelId(saved.id);setNotice('高斯计算已保存并自动选中。请核对浓度阈值和采用依据，再生成范围。');setGas(false);setPart('parameters');records.reload();setResult(null);}
 });
 const display=useMemo(()=>diffusionDisplay(result),[result]);
 const mapResult=useMemo(()=>result?{...result,features:display.features,boundaryCount:result.features.length}:null,[result,display]);
 if(!scenario)return <div>{catalog.error?<Alert type="error" message={catalog.error}/>:<p>正在载入事故案例…</p>}</div>;
 const saved=(records.data||[]).filter(r=>r.modelType==='event-diffusion');
 const comparison=phaseItems.map(item=>({
  ...item,
  record:(item.key===phase?result:phaseDrafts.current[item.key]?.result)
   ||saved.find(r=>sameCaseLocation(r.input?.scenario,scenario)&&r.input.phase===item.key&&r.input.mode==='calculation'&&r.source),
 }));
 const reusedPhase=saved.find(r=>modelId&&r.input?.modelId===modelId&&sameCaseLocation(r.input.scenario,scenario)&&r.input.phase!==phase);
 const usable=r=>r.modelType===expected[model]&&(model!=='AFTOX'||r.summary?.kind==='contours');
 const options=(records.data||[]).filter(usable);
 if(computed&&computed.id===modelId&&!options.some(r=>r.id===computed.id))options.unshift(computed);
 const prerequisites=[...Object.entries({source:'风险源说明',weather:'气象说明',release:'泄漏说明'}).filter(([key])=>!parameters[key]?.trim()).map(([,label])=>label),...(model==='本地高斯烟羽'&&!(typeof mapping.level==='number'&&mapping.level>0)?['浓度阈值']:[]),...(model==='SLAB'&&(!(typeof mapping.level==='number'&&mapping.level>0)||mapping.level2!=null&&!(typeof mapping.level2==='number'&&mapping.level2>0))?['SLAB浓度阈值']:[]),...(model==='SLAB'&&!(typeof mapping.windFrom==='number'&&mapping.windFrom>=0&&mapping.windFrom<=360)?['风向来向']:[]),...(typeof mapping.basis!=='string'||mapping.basis.trim().length<10?['采用依据（至少10字）']:[])];
 const caseSource=caseItem?.source;
 const title='模型计算的浓度分布与影响范围';
 const mapSummary=entered&&result?{heading:`${phaseNames[phase]} · ${title}`,note:display.note,className:s.mapSummary}:undefined;
 const aftoxResult=result?.source?.model==='aftox-native'?result.source.output:undefined;
 const ParameterOptions=slabPreset?'details':'div';
 const planTag=currentPlan&&<Tag color={currentPlan.status==='original'?'green':currentPlan.status==='teaching'?'gold':'default'}>{currentPlan.status==='original'?'原案例资料':currentPlan.status==='teaching'?'教学假设':'待教师填写'}</Tag>;
 return <div className={s.workspace} data-event-diffusion="true">
  <div className={s.bigMap}><DiffusionMap {...props} diffusionMode diffusionResult={entered?mapResult:null} diffusionScenario={scenario} diffusionSummary={mapSummary} diffusionPanelRef={panelRef} diffusionToolbarRef={toolbarRef} diffusionPanelOpen={panelOpen}/></div>
  <div className={s.workflowTitle}>事故案例 → 模型参数 → 影响范围</div>
  <div className={s.intro}><b>污染物扩散推演</b><span>{eventId?`关联课堂事件：${e?.name||'加载中'}`:'个人练习：直接选择下方教学案例。需要将结果归入课堂事件时，再从上方选择。'}</span></div>
  <nav ref={toolbarRef} className={s.stages} aria-label="污染物扩散操作">
   {entered&&<Button disabled={busy} onClick={()=>{if(previousCase)loadCase(caseItem);else setEntered(false);setPanelOpen(true);}}>选择案例</Button>}
   <Button type="primary" disabled={busy} onClick={()=>{setEntered(true);setPanelOpen(true);}}>阶段推演</Button>
   <Button onClick={openSolver} disabled={!entered||!canWrite||busy}>{slabPreset?'高级参数':'模型调用'}</Button>
   <Button onClick={()=>setPanelOpen(v=>!v)}>{panelOpen?'收起参数面板':'展开参数面板'}</Button><Button onClick={()=>setHistoryOpen(true)}>推演记录（{saved.length}）</Button>
  </nav>
  {panelOpen&&<section ref={panelRef} className={s.panel} aria-label="事故模型与参数面板">
    {!entered?<>
     <h3>事故参数</h3><label>教学案例<Select aria-label="扩散事故案例" value={scenario.id} options={(catalog.data?.items||[]).map(i=>({value:i.scenario.id,label:i.scenario.name}))} onChange={id=>{const item=catalog.data.items.find(i=>i.scenario.id===id);if(item){if(props.onTeachingCaseChange)props.onTeachingCaseChange(id);else loadCase(item);}}}/></label>
     <Descriptions column={1} size="small" className={s.description} items={[
      {key:'name',label:'事件名称',children:scenario.name},{key:'pollutant',label:'污染物',children:scenario.pollutant},{key:'location',label:'事故点位',children:`${scenario.lon}, ${scenario.lat}`},{key:'time',label:'发生时间',children:scenario.occurredAt},{key:'scale',label:'规模',children:scenario.scale},
      ...(caseItem?.locationBasis&&!previousCase?[{key:'locationBasis',label:'点位依据',children:caseItem.locationBasis}]:[]),
      ...(currentPlan?.teachingThreshold!=null?[{key:'scenario',label:'实训情景',children:currentPlan.note}]:[])
     ]}/>
     {currentPlan?.teachingThreshold!=null&&<p>{caseSource}</p>}
     <Space wrap><Button type="primary" onClick={()=>setEntered(true)}>进入案例</Button></Space>
     <p>进入后按“模型选择 → 模型参数 → 模型结果”操作，影响范围直接叠加到大地图。</p>
    </>:<>
     {previousCase?<Alert type="info" showIcon message="当前查看的是旧版案例计算" action={<Button size="small" onClick={()=>loadCase(caseItem)}>载入新版案例</Button>}/>:<section className={s.phaseNavigation} aria-label="阶段推演">
      <div className={s.phaseHeading}><b>事故阶段</b><Button size="small" disabled={busy} onClick={()=>{setError('');setCompareOpen(true);}}>对照阶段结果</Button></div>
      <div role="group" aria-label="事故阶段" className={s.phaseSwitcher}>
       {phaseItems.map(({key,label})=><Button key={key} aria-pressed={phase===key} disabled={busy} onClick={()=>choosePhase(key)}>{label}</Button>)}
      </div>
     </section>}
     {!previousCase&&<Space wrap className={s.parts}>{[['selection','模型选择'],['parameters','模型参数'],['results','模型结果']].map(([id,label])=><Button type={part===id?'primary':'default'} key={id} disabled={busy} onClick={()=>setPart(id)}>{label}</Button>)}</Space>}
     <h3>{scenario.name} · {phaseNames[phase]}</h3>
     {currentPlan&&<div className={s.phasePlan} key={phase}>
      {slabPreset&&<div className={s.presetActions}>
       <div className={s.presetHeading}><b>阶段预设与数据来源</b>{planTag}</div>
       {canWrite&&!result&&<>
        <p>使用当前阶段的教学参数和绘图阈值，计算完成后直接在地图显示范围。</p>
        <Button type="primary" loading={busy} onClick={runSlabPreset}>
         {pendingPreset.current?.context===presetContext?'重试绘制范围':'用阶段预设运行 SLAB'}
        </Button>
        {presetError?.context===presetContext&&<Alert type="error" showIcon message={presetError.message}/>}
       </>}
      </div>}
      <details>
      <summary>{slabPreset?'查看各项参数与来源':<>阶段预设与数据来源{planTag}</>}</summary>
      <div className={s.phaseDetails}>
      <p className={s.phasePlanNote}>{currentPlan.note}</p>
      <div className={s.phaseFields}>{(currentPlan.fields||[]).map((item:any)=><div key={item.key} className={s.phaseField}><b>{item.label}</b><span>{item.value}</span><Tag color={item.source==='原案例资料'?'green':item.source==='待教师填写'?'default':'blue'}>{item.source}</Tag></div>)}</div>
      <p className={s.phaseBasis}><b>本阶段模型依据：</b>{currentPlan.basis}</p>
      </div>
      </details>
     </div>}
     {part==='selection'&&<>
      <label>大气模型<Select aria-label="事故大气扩散模型" disabled={busy} value={model} options={Object.keys(expected).map(value=>({value,label:value}))} onChange={value=>{setModel(value);setModelId(undefined);setMapping(teachingMapping(value,currentPlan));hasChanged();}}/></label>
      <Alert type="info" message="范围仅使用模型计算结果" description="根据源项、风向风速和浓度阈值绘制，不使用固定半径圆形示意。"/>
      {!slabPreset&&scenario.id!=='custom'&&<Button disabled={busy} onClick={()=>{const item=catalog.data.items.find(i=>i.scenario.id===scenario.id);const plan=phasePlans?.[phase]||item?.phases?.[phase];const nextModel=plan?.model||item.model;setParameters(structuredClone(plan?.parameters||item.parameters));setModel(nextModel);setMapping(teachingMapping(nextModel,plan));setModelId(undefined);hasChanged();}}>恢复本阶段默认参数（仍需运行模型）</Button>}
      {!slabPreset&&<p>核对物性、源项及气象参数后运行模型，再选择本阶段的计算记录。案例背景文字不会自动代替求解数值。</p>}
      <Button type={slabPreset?'default':'primary'} disabled={busy} onClick={()=>setPart('parameters')}>{slabPreset?'查看模型参数':'下一步：核对模型参数'}</Button>
     </>}
     {part==='parameters'&&!previousCase&&<ParameterOptions className={slabPreset?s.manualParameters:undefined}>
      {slabPreset&&<summary>手动调整参数或选用计算记录</summary>}
      <p>模型：<b>{model}</b> · 数值求解 / 已保存计算</p>
      <Alert showIcon type={modelId?'success':'info'} message={modelId?'第1步已完成：已选择模型计算记录':'第1步：先运行模型，或选择已保存的范围计算'} description="下方预填的是案例背景说明，不是可直接求解的完整数值参数。运行并保存后会自动选中计算；第2步核对阈值与依据，第3步生成范围。"/>
      {Object.entries({source:'风险源、物性与泄漏情景',weather:'环境 / 气象参数',release:'泄漏参数'}).map(([key,label])=><label key={key}>{label}<Input.TextArea aria-label={label} disabled={busy||!canWrite} rows={key==='source'?5:3} value={parameters[key]} maxLength={10000} onChange={ev=>changeParameter(key,ev.target.value)}/></label>)}
      <>
       <Space wrap><Button onClick={openSolver} disabled={!canWrite||busy}>{model==='本地高斯烟羽'?'填写数值参数并计算':'在本页填写模型参数并运行'}</Button><Button onClick={records.reload}>刷新计算列表</Button></Space>
       <label>本阶段计算记录<Select aria-label="事故模型计算记录" placeholder="选择已运行并保存的范围计算" allowClear loading={records.loading} value={modelId} options={options.map(r=>({value:r.id,label:`${r.name} · ${stamp(r.createdAt)}`}))} onChange={id=>{setModelId(id);hasChanged();}}/></label>
       {reusedPhase&&<Alert type="warning" showIcon message={`这条计算已用于${phaseNames[reusedPhase.input.phase]}，比较阶段差异时请用当前工况重新计算。`}/>}
       {source&&<details><summary>采用记录：{source.name} · 版本{source.version} · 查看实际求解输入</summary><pre className={s.inputSnapshot}>{JSON.stringify(source.input,null,2)}</pre><p>本段数值是实际求解输入。上方为案例背景与论证文字；采用计算前应核对两者差异。</p></details>}
       {model==='本地高斯烟羽'&&<label>影响范围阈值（mg/m³）<InputNumber aria-label="事故高斯阈值" min={.000000001} value={mapping.level} onChange={v=>{setMapping(m=>({...m,level:v}));hasChanged();}}/></label>}
       {model==='AFTOX'&&<p>列表只显示可绘制范围的计算，指定点和最大浓度记录不能替代范围。请在原程序中选择“核定阈值的原生范围”。阈值和浓度平均时间采用该条计算的输入，源点采用本事故坐标。</p>}
       {model==='SLAB'&&<div className={s.numeric}>
        {[['weatherIndex','气象组索引（从0开始）'],['planeIndex','固定高度索引（从0开始）'],['windFrom','风向来向（°）'],['level','阈值一（ppmv）'],['level2','阈值二（选填，ppmv）']].map(([key,label])=><label key={key}>{label}<InputNumber aria-label={'事故SLAB'+label} min={0} max={key==='windFrom'?360:key.includes('Index')?10:1e6} value={mapping[key]} onChange={v=>{setMapping(m=>({...m,[key]:v}));hasChanged();}}/></label>)}
       </div>}
       <label>源点、阈值与本阶段采用依据<Input.TextArea aria-label="事故范围采用依据" value={mapping.basis} rows={3} maxLength={4000} onChange={ev=>{setMapping(m=>({...m,basis:ev.target.value}));hasChanged();}}/></label>
      </>
      <div className={slabPreset?s.manualGenerate:s.generateAction}>
      {modelId&&prerequisites.length>0&&<Alert type="info" message={'第2步还需填写：'+prerequisites.join('、')} />}
      {(!slabPreset||modelId)&&<Button type="primary" loading={busy} disabled={!canWrite||!!modelId&&prerequisites.length>0} onClick={modelId?save:openSolver}>
       {!modelId?`先运行 ${model} 模型`:prerequisites.length?'请先补齐阈值与采用依据':'生成并保存模型计算范围'}
      </Button>}
      </div>
     </ParameterOptions>}
     {part==='results'&&(result?<>
      <Tag color="cyan">模型计算范围</Tag><p>{display.note}</p>
      {aftoxResult?.summary?.kind==='contours'&&<Descriptions size="small" column={1} title="AFTOX 实际求解摘要">
        {aftoxResult.input.poolArea!=null&&<Descriptions.Item label="有效液池面积">{aftoxResult.input.poolArea} m²</Descriptions.Item>}
        {aftoxResult.summary.evaporationRateKgMinute!=null&&<Descriptions.Item label="报告蒸发速率">{aftoxResult.summary.evaporationRateKgMinute} kg/min</Descriptions.Item>}
        {aftoxResult.summary.thresholds.map((row,index)=><Descriptions.Item key={index} label={`${row.requestedThreshold} ${row.unit==='ppm'?'ppm':'mg/m³'}`}>
          {row.maximumDistance==null?'原程序未给出距离':`最远 ${row.maximumDistance} m`}
        </Descriptions.Item>)}
      </Descriptions>}
      <p className={s.note}>{result.scope}</p><Space wrap><Button disabled={!display.features.length} onClick={()=>runAction(()=>download(api,`/ops/models/${result.id}/diffusion?format=kml`,scenario.name+'影响范围.kml'))}>导出范围KML</Button><Button onClick={()=>runAction(()=>download(api,`/ops/models/${result.id}/export.docx`,scenario.name+'推演记录.docx'))}>导出推演Word</Button></Space>
      {result.source&&<details><summary>核对本次实际求解参数与来源</summary><p>来源编号：{result.source.id} · 版本{result.source.version}</p><pre className={s.inputSnapshot}>{JSON.stringify(result.source.output.input,null,2)}</pre><p>案例背景文字不自动代填求解器。图形来自以上数值，核对其与本阶段工况及资料的对应关系。</p></details>}
     </>:<Alert type="info" message="尚未生成本阶段范围" description={slabPreset?'可使用上方的阶段预设直接运行。':'返回模型参数，核对条件并生成。每个阶段单独记录模型参数与结果。'}/>)}
    </>}
    {notice&&<Alert type="warning" showIcon message={notice}/>} {error&&<Alert type="error" showIcon message={error}/>} {!canWrite&&<Alert type="info" message="当前范围只读，可查看已保存推演。"/>}
   </section>}
  <Modal className={s.modal} title="三阶段结果对照" open={compareOpen} onCancel={()=>setCompareOpen(false)} footer={null} width={760}>
   <p>各阶段按独立工况计算。比较范围前，请核对模型、阈值和浓度平均时间是否一致。</p>
   {error&&<Alert type="error" showIcon message={error}/>}
   {records.error&&<Alert type="error" showIcon message={records.error}/>}
   <Table rowKey="key" size="small" pagination={false} loading={records.loading} dataSource={comparison} scroll={{x:520}} columns={[
    {title:'阶段',dataIndex:'label'},
    {title:'模型',render:(_,row)=>row.record?.input.model||'—'},
    {title:'阈值与最远距离',render:(_,row)=>row.record?phaseDistances(row.record):'尚未生成范围'},
    {title:'地图',render:(_,row)=>row.record?<Button size="small" disabled={busy} onClick={()=>reopen(row.record)}>查看{row.label}范围</Button>:<Button size="small" disabled={busy} onClick={()=>{choosePhase(row.key);setCompareOpen(false);}}>进入{row.label}</Button>},
   ]}/>
  </Modal>
  <Drawer title="已保存的事故阶段与影响范围" open={historyOpen} onClose={()=>setHistoryOpen(false)} width={980} rootClassName={s.historyDrawer}><Card className={s.saved}><Table<any> rowKey="id" dataSource={saved} scroll={{x:750}} columns={[{title:'案例 / 阶段',render:(_,r)=>`${r.input.scenario.name} · ${phaseNames[r.input.phase]}`},{title:'模型',render:(_,r)=>r.input.model},{title:'来源',render:(_,r)=>r.input.mode==='reference'?'旧示意资料 · 停止上图':'模型实际计算'},{title:'保存时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Button disabled={busy} onClick={()=>reopen(r)}>{r.input.mode==='reference'?'核对资料并重新计算':'重开计算范围'}</Button>}]}/>{records.error&&<Alert type="error" message={records.error}/>}</Card></Drawer>
  <Modal className={s.modal} title={`${model} · ${phaseNames[phase]}参数与求解`} open={lab} width={1120} footer={<Button onClick={()=>{setLab(false);records.reload();}}>返回案例参数与影响范围</Button>} onCancel={()=>{setLab(false);records.reload();}} destroyOnClose>
   <Alert type="info" showIcon message="请填写完整数值参数并运行保存" description={model==='AFTOX'?'用于事故范围时，计算目标请选择“核定阈值的原生范围”。已预填案例默认值及标注的教学补充值，可直接修改后运行。':'已预填完整默认参数。核对物性、源项与气象后运行保存；完成后自动返回并选中本次计算。'}/>
   {notice&&<Alert type="warning" showIcon message={notice}/>}
   {lab&&(model==='本地高斯烟羽'?<Button onClick={()=>{setLab(false);setGas(true);}}>填写高斯参数</Button>:model==='SLAB'?<SlabLab {...props} teachingScenario={scenario} teachingPhase={solverPlan} onComputed={adoptComputed}/>:<AftoxLab {...props} teachingScenario={scenario} teachingPhase={solverPlan} onComputed={adoptComputed}/>)}
  </Modal>
  <Modal className={s.modal} title="高斯数值参数 → 计算 → 返回案例绘制范围" open={gas} onCancel={()=>!busy&&setGas(false)} width={780} confirmLoading={busy} onOk={calculateGas} okText="计算并采用此记录" destroyOnClose>
   <p>源点固定采用当前事故坐标 {scenario.lon}, {scenario.lat}。{gasPreset.description}</p>
   <Button onClick={()=>{gasForm.resetFields();gasForm.setFieldsValue(gasPreset.input);}}>恢复教学默认值</Button><Form name="case-gas-parameters" form={gasForm} layout="vertical" initialValues={gasPreset.input}><div className={s.numeric}>{analytical.find(d=>d.id==='gas').fields.filter(([key])=>!['lon','lat'].includes(String(key))).map(([key,label])=><Form.Item key={String(key)} name={String(key)} label={String(label)} rules={[{required:!['background','decayRate'].includes(String(key))}]}><InputNumber aria-label={String(label)} style={{width:'100%'}}/></Form.Item>)}</div></Form>{error&&<Alert type="error" message={error}/>}</Modal>
 </div>;
}
