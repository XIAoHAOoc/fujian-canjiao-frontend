import {useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Button,Card,Descriptions,Drawer,Form,Input,InputNumber,Modal,Select,Space,Table,Tag} from 'antd';
import dynamic from 'next/dynamic';
import {apiAllowed} from './subsystems';
import {download,stamp,useLoad} from './common';
import analytical from '../../../local/analytical-catalog.json';
import {gasTeachingDefaults,teachingMapping} from '../../../local/dispersion-teaching-defaults.cjs';
import {phasePlanFor} from '../../../local/diffusion-phase-defaults.cjs';
import {diffusionDisplay} from '../../../local/diffusion-display.cjs';
import s from '../../styles/event-diffusion.module.css';
const SlabLab=dynamic(()=>import('./slab-lab'));
const AftoxLab=dynamic(()=>import('./aftox-native-lab'));
const DiffusionMap=dynamic(()=>import('./satellite-map')); 
const phaseNames={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const expected={AFTOX:'aftox-native',SLAB:'slab','本地高斯烟羽':'gas'};

export default function EventDiffusion(props:any){
 const {api,eventId,e,user,revision,onChange}=props;
 const catalog=useLoad(api,'/ops/models/diffusion/catalog'),records=useLoad(api,`/ops/models${eventId?'?eventId='+eventId:''}`,revision);
 const [scenario,setScenario]=useState<any>(null),[parameters,setParameters]=useState<any>({}),[phasePlans,setPhasePlans]=useState<any>({}),[model,setModel]=useState('AFTOX'),[entered,setEntered]=useState(false),[phase,setPhase]=useState('initial'),[part,setPart]=useState('selection'),[mode,setMode]=useState('calculation');
 const [result,setResult]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[modelId,setModelId]=useState<string>(),[mapping,setMapping]=useState<any>({basis:''}),[lab,setLab]=useState(false),[gas,setGas]=useState(false),[custom,setCustom]=useState(false),[customForm]=Form.useForm(),[gasForm]=Form.useForm();
 const gasPreset=useMemo(()=>gasTeachingDefaults(scenario),[scenario?.id,scenario?.name,scenario?.lon,scenario?.lat]);
 useEffect(()=>{gasForm.resetFields();gasForm.setFieldsValue(gasPreset.input);},[gasForm,gasPreset]);
 const lock=useRef(false),scope=useRef(eventId);scope.current=eventId;
 const panelRef=useRef<HTMLElement>(null),toolbarRef=useRef<HTMLElement>(null);
 const [computed,setComputed]=useState<any>(null);
 const [panelOpen,setPanelOpen]=useState(true),[historyOpen,setHistoryOpen]=useState(false),[notice,setNotice]=useState('');
 const canWrite=apiAllowed(user,'models.write')&&(!eventId||e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator')));
 const source=(records.data||[]).find(r=>r.id===modelId)||(computed?.id===modelId?computed:null),hasChanged=()=>{setResult(null);setError('');setNotice('');};
 const openSolver=()=>{setError('');setNotice('');model==='本地高斯烟羽'?setGas(true):setLab(true);};
 const adoptComputed=(r:any)=>{
  if(model==='AFTOX'&&r.summary?.kind!=='contours'){setNotice('本次计算已保存，但当前计算目标不是范围。请在AFTOX中选择“核定阈值的原生范围”后重新运行。');return;}
  setComputed({...r,createdAt:r.createdAt||new Date().toISOString()});setModelId(r.id);setResult(null);setLab(false);setPart('parameters');setError('');setNotice('模型计算已保存并自动选中。请核对下方阈值及采用依据，再生成范围。');records.reload();
 };
 const loadCase=(item:any)=>{const plans=item.phases||phasePlanFor(item.scenario.id);const initial=plans.initial;setComputed(null);setScenario(structuredClone(item.scenario));setPhasePlans(structuredClone(plans));setParameters(structuredClone(initial?.parameters||item.parameters));setModel(initial?.model&&initial.model!=='待选择'?initial.model:item.model);setMode('calculation');setMapping(teachingMapping(initial?.model&&initial.model!=='待选择'?initial.model:item.model));setModelId(undefined);setEntered(false);setPhase('initial');setPart('selection');setResult(null);setError('');setNotice('');};
 useEffect(()=>{if(catalog.data?.items[0])loadCase(catalog.data.items[0]);},[catalog.data,eventId]);
 const runAction=async(fn:()=>Promise<any>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{return await fn();}catch(err:any){setError(err.message);}finally{lock.current=false;setBusy(false);}};
 const save=()=>runAction(async()=>{
  const context=eventId;
  const saved=await api('/ops/models',{method:'POST',body:{name:`${scenario.name} · ${phaseNames[phase]} · 计算范围`.slice(0,200),model:'event-diffusion',...(eventId?{eventId}:{}),input:{scenario,parameters,model,phase,mode:'calculation',modelId,mapping}}});
  if(context===scope.current){setResult(saved);setPart('results');setNotice('');records.reload();}
 });
 const reopen=(record:any)=>runAction(async()=>{
  const context=eventId,saved=await api(`/ops/models/${record.id}/diffusion`);if(context!==scope.current)return;
  const p=saved.input,isReference=p.mode!=='calculation';setScenario(p.scenario);setParameters(p.parameters);setModel(p.model);setMode('calculation');setPhase(p.phase);setModelId(isReference?undefined:p.modelId);setMapping(!isReference&&p.mapping?{...p.mapping,...(p.mapping.levels?{level:p.mapping.levels[0],level2:p.mapping.levels[1]}:{})}:{basis:''});setEntered(true);setPart(isReference?'parameters':'results');setResult(isReference?null:saved);setNotice(isReference?'该历史记录是圆形示意资料，已停止上图。背景参数已载入，请运行模型并选择计算记录生成实际计算范围。':'');setHistoryOpen(false);
 });
 const choosePhase=(value:string)=>{const plan=phasePlans?.[value]||phasePlanFor(scenario.id)?.[value];const nextModel=plan?.model&&plan.model!=='待选择'?plan.model:model;setNotice('');setPhase(value);setParameters(structuredClone(plan?.parameters||parameters));setModel(nextModel);setMapping(teachingMapping(nextModel));setPart('selection');setResult(null);setError('');setModelId(undefined);};
 const changeParameter=(key,value)=>{setParameters(p=>({...p,[key]:value}));setMode('calculation');setModelId(undefined);hasChanged();};
 const calculateGas=()=>runAction(async()=>{
  const v=await gasForm.validateFields(),context=eventId;const saved=await api('/ops/models',{method:'POST',body:{name:`${scenario.name} · ${phaseNames[phase]}高斯计算`.slice(0,200),model:'gas',input:{...v,lon:scenario.lon,lat:scenario.lat},...(eventId?{eventId}:{})}});
  if(context===scope.current){setComputed({...saved,createdAt:saved.createdAt||new Date().toISOString()});setModelId(saved.id);setMode('calculation');setNotice('高斯计算已保存并自动选中。请核对浓度阈值和采用依据，再生成范围。');setGas(false);setPart('parameters');records.reload();setResult(null);}
 });
 const display=useMemo(()=>diffusionDisplay(result),[result]);
 const mapResult=useMemo(()=>result?{...result,features:display.features,boundaryCount:result.features.length}:null,[result,display]);
 if(!scenario)return <div>{catalog.error?<Alert type="error" message={catalog.error}/>:<p>正在载入事故案例…</p>}</div>;
 const saved=(records.data||[]).filter(r=>r.modelType==='event-diffusion');
 const usable=r=>r.modelType===expected[model]&&(model!=='AFTOX'||r.summary?.kind==='contours');
 const options=(records.data||[]).filter(usable);
 if(computed&&computed.id===modelId&&!options.some(r=>r.id===computed.id))options.unshift(computed);
 const prerequisites=[...Object.entries({source:'风险源说明',weather:'气象说明',release:'泄漏说明'}).filter(([key])=>!parameters[key]?.trim()).map(([,label])=>label),...(model==='本地高斯烟羽'&&!(typeof mapping.level==='number'&&mapping.level>0)?['浓度阈值']:[]),...(model==='SLAB'&&(!(typeof mapping.level==='number'&&mapping.level>0)||mapping.level2!=null&&!(typeof mapping.level2==='number'&&mapping.level2>0))?['SLAB浓度阈值']:[]),...(model==='SLAB'&&!(typeof mapping.windFrom==='number'&&mapping.windFrom>=0&&mapping.windFrom<=360)?['风向来向']:[]),...(typeof mapping.basis!=='string'||mapping.basis.trim().length<10?['采用依据（至少10字）']:[])];
 const title='模型计算的浓度分布与影响范围';
 const currentPlan=phasePlans?.[phase]||phasePlanFor(scenario.id)?.[phase];
 return <div className={s.workspace} data-event-diffusion="true">
  <div className={s.bigMap}><DiffusionMap {...props} diffusionMode diffusionResult={mapResult} diffusionScenario={scenario} diffusionPanelRef={panelRef} diffusionToolbarRef={toolbarRef} diffusionPanelOpen={panelOpen}/></div>
  <div className={s.intro}><b>污染物扩散推演</b><span>{eventId?`当前事件：${e?.name||'加载中'}`:'个人情景演练：选择上方教师分配的事件后，可保存到对应事件。'}</span></div>
  <nav ref={toolbarRef} className={s.stages} aria-label="事故扩散阶段">
   <Button type={!entered?'primary':'default'} onClick={()=>{setEntered(false);setResult(null);}}>事故发生</Button>
   {Object.entries(phaseNames).map(([value,label])=><Button key={value} disabled={!entered} type={entered&&phase===value?'primary':'default'} onClick={()=>choosePhase(value)}>{label}</Button>)}
   <Button onClick={openSolver} disabled={!entered||!canWrite||busy}>模型调用</Button>
   <Button onClick={()=>onChange('diffusion-phases')}>分步实训与教师评阅</Button>
   <Button onClick={()=>onChange('student-diffusion',eventId?{event:eventId}:undefined)}>{user.role==='student'?'我的扩散实验':'学生实验设置'}</Button>
   <Button onClick={()=>setPanelOpen(v=>!v)}>{panelOpen?'收起参数面板':'展开参数面板'}</Button><Button onClick={()=>setHistoryOpen(true)}>推演记录（{saved.length}）</Button>
  </nav>
  {panelOpen&&<section ref={panelRef} className={s.panel} aria-label="事故模型与参数面板">
    {!entered?<>
     <h3>事故参数</h3><label>事故选择<Select aria-label="扩散事故案例" value={scenario.id} options={[...(catalog.data?.items||[]).map(i=>({value:i.scenario.id,label:i.scenario.name})),...(scenario.id==='custom'?[{value:'custom',label:scenario.name}]:[])]} onChange={id=>{const item=catalog.data.items.find(i=>i.scenario.id===id);if(item)loadCase(item);}}/></label>
     <Descriptions column={1} size="small" className={s.description} items={[
      {key:'name',label:'事件名称',children:scenario.name},{key:'pollutant',label:'污染物',children:scenario.pollutant},{key:'location',label:'事故点位',children:`${scenario.lon}, ${scenario.lat}`},{key:'time',label:'发生时间',children:scenario.occurredAt},{key:'scale',label:'规模',children:scenario.scale}
     ]}/>
     <Space wrap><Button onClick={()=>{customForm.setFieldsValue({...scenario,id:'custom'});setCustom(true);}} disabled={!canWrite}>新增 / 修改事故</Button><Button type="primary" onClick={()=>{setEntered(true);setPart('selection');setResult(null);}}>进入事件</Button></Space>
     <p>进入后按“模型选择 → 模型参数 → 模型结果”操作，影响范围直接叠加到大地图。</p>
    </>:<>
     <Space wrap className={s.parts}>{[['selection','模型选择'],['parameters','模型参数'],['results','模型结果']].map(([id,label])=><Button type={part===id?'primary':'default'} key={id} onClick={()=>setPart(id)}>{label}</Button>)}</Space>
     <h3>{scenario.name} · {phaseNames[phase]}</h3>
     {currentPlan&&<Card size="small" className={s.phasePlan} title={<Space size="small"><span>{currentPlan.name}参数预设</span><Tag color={currentPlan.status==='original'?'green':currentPlan.status==='teaching'?'gold':'default'}>{currentPlan.status==='original'?'原案例资料':currentPlan.status==='teaching'?'教学假设':'待教师填写'}</Tag></Space>}>
      <p className={s.phasePlanNote}>{currentPlan.note}</p>
      <div className={s.phaseFields}>{(currentPlan.fields||[]).map((item:any)=><div key={item.key} className={s.phaseField}><b>{item.label}</b><span>{item.value}</span><Tag color={item.source==='原案例资料'?'green':item.source==='待教师填写'?'default':'blue'}>{item.source}</Tag></div>)}</div>
      <p className={s.phaseBasis}><b>本阶段模型依据：</b>{currentPlan.basis}</p>
     </Card>}
     {part==='selection'&&<>
      <label>大气模型<Select aria-label="事故大气扩散模型" disabled={busy} value={model} options={Object.keys(expected).map(value=>({value,label:value}))} onChange={value=>{setModel(value);setModelId(undefined);setMode('calculation');setMapping(teachingMapping(value));hasChanged();}}/></label>
      <Alert type="info" message="范围仅使用模型计算结果" description="根据源项、风向风速和浓度阈值绘制，不使用固定半径圆形示意。"/>
      {scenario.id!=='custom'&&<Button onClick={()=>{const item=catalog.data.items.find(i=>i.scenario.id===scenario.id);const plan=phasePlans?.[phase]||item?.phases?.[phase];const nextModel=plan?.model||item.model;setParameters(structuredClone(plan?.parameters||item.parameters));setModel(nextModel);setMode('calculation');setMapping(teachingMapping(nextModel));setModelId(undefined);hasChanged();}}>恢复本阶段默认参数（仍需运行模型）</Button>}
      <p>核对物性、源项及气象参数后运行模型，再选择本阶段的计算记录。案例背景文字不会自动代替求解数值。</p>
      <Button type="primary" onClick={()=>setPart('parameters')}>下一步：核对模型参数</Button>
     </>}
     {part==='parameters'&&<>
      <p>模型：<b>{model}</b> · 数值求解 / 已保存计算</p>
      <Alert showIcon type={modelId?'success':'info'} message={modelId?'第1步已完成：已选择模型计算记录':'第1步：先运行模型，或选择已保存的范围计算'} description="下方预填的是案例背景说明，不是可直接求解的完整数值参数。运行并保存后会自动选中计算；第2步核对阈值与依据，第3步生成范围。"/>
      {Object.entries({source:'风险源、物性与泄漏情景',weather:'环境 / 气象参数',release:'泄漏参数'}).map(([key,label])=><label key={key}>{label}<Input.TextArea aria-label={label} disabled={busy||!canWrite} rows={key==='source'?5:3} value={parameters[key]} maxLength={10000} onChange={ev=>changeParameter(key,ev.target.value)}/></label>)}
      <>
       <Space wrap><Button onClick={openSolver} disabled={!canWrite||busy}>{model==='本地高斯烟羽'?'填写数值参数并计算':'在本页填写模型参数并运行'}</Button><Button onClick={records.reload}>刷新计算列表</Button></Space>
       <label>本阶段计算记录<Select aria-label="事故模型计算记录" placeholder="选择已运行并保存的范围计算" allowClear loading={records.loading} value={modelId} options={options.map(r=>({value:r.id,label:`${r.name} · ${stamp(r.createdAt)}`}))} onChange={id=>{setModelId(id);hasChanged();}}/></label>
       {source&&<details><summary>采用记录：{source.name} · 版本{source.version} · 查看实际求解输入</summary><pre className={s.inputSnapshot}>{JSON.stringify(source.input,null,2)}</pre><p>本段数值是实际求解输入。上方为案例背景与论证文字；采用计算前应核对两者差异。</p></details>}
       {model==='本地高斯烟羽'&&<label>影响范围阈值（mg/m³）<InputNumber aria-label="事故高斯阈值" min={.000000001} value={mapping.level} onChange={v=>{setMapping(m=>({...m,level:v}));hasChanged();}}/></label>}
       {model==='AFTOX'&&<p>列表只显示可绘制范围的计算，指定点和最大浓度记录不能替代范围。请在原程序中选择“核定阈值的原生范围”。阈值和浓度平均时间采用该条计算的输入，源点采用本事故坐标。</p>}
       {model==='SLAB'&&<div className={s.numeric}>
        {[['weatherIndex','气象组索引（从0开始）'],['planeIndex','固定高度索引（从0开始）'],['windFrom','风向来向（°）'],['level','阈值一（ppmv）'],['level2','阈值二（选填，ppmv）']].map(([key,label])=><label key={key}>{label}<InputNumber aria-label={'事故SLAB'+label} min={0} max={key==='windFrom'?360:key.includes('Index')?10:1e6} value={mapping[key]} onChange={v=>{setMapping(m=>({...m,[key]:v}));hasChanged();}}/></label>)}
       </div>}
       <label>源点、阈值与本阶段采用依据<Input.TextArea aria-label="事故范围采用依据" value={mapping.basis} rows={3} maxLength={4000} onChange={ev=>{setMapping(m=>({...m,basis:ev.target.value}));hasChanged();}}/></label>
      </>
      <div className={s.generateAction}>
      {modelId&&prerequisites.length>0&&<Alert type="info" message={'第2步还需填写：'+prerequisites.join('、')} />}
      <Button type="primary" loading={busy} disabled={!canWrite||!!modelId&&prerequisites.length>0} onClick={()=>{
       if(!modelId){openSolver();return;}
       if(model==='SLAB'){
        const {level,level2,...rest}=mapping;const values={...rest,unit:'ppmv',weatherIndex:rest.weatherIndex??0,planeIndex:rest.planeIndex??0,levels:[level,...level2!=null?[level2]:[]]};
        runAction(async()=>{const context=eventId;const r=await api('/ops/models',{method:'POST',body:{name:`${scenario.name} · ${phaseNames[phase]}计算范围`.slice(0,200),model:'event-diffusion',...(eventId?{eventId}:{}),input:{scenario,parameters,model,phase,mode,modelId,mapping:values}}});if(context===scope.current){setResult(r);setPart('results');records.reload();}});
       }else save();
      }}>{!modelId?`先运行 ${model} 模型`:prerequisites.length?'请先补齐阈值与采用依据':'生成并保存模型计算范围'}</Button>
      </div>
     </>}
     {part==='results'&&(result?<>
      <Tag color="cyan">模型计算范围</Tag><p>{display.note}</p>
      <p className={s.note}>{result.scope}</p><Space wrap><Button disabled={!display.features.length} onClick={()=>runAction(()=>download(api,`/ops/models/${result.id}/diffusion?format=kml`,scenario.name+'影响范围.kml'))}>导出范围KML</Button><Button onClick={()=>runAction(()=>download(api,`/ops/models/${result.id}/export.docx`,scenario.name+'推演记录.docx'))}>导出推演Word</Button></Space>
      {result.source&&<details><summary>核对本次实际求解参数与来源</summary><p>来源编号：{result.source.id} · 版本{result.source.version}</p><pre className={s.inputSnapshot}>{JSON.stringify(result.source.output.input,null,2)}</pre><p>案例背景文字不自动代填求解器。图形来自以上数值，核对其与本阶段工况及资料的对应关系。</p></details>}
     </>:<Alert type="info" message="尚未生成本阶段范围" description="返回模型参数，核对条件并生成。修改参数或切换阶段后，旧范围不自动作为新结果。"/>)}
    </>}
    {notice&&<Alert type="warning" showIcon message={notice}/>} {error&&<Alert type="error" showIcon message={error}/>} {!canWrite&&<Alert type="info" message="当前范围只读，可查看已保存推演。"/>}
   </section>}
  {result&&<aside className={s.mapSummary} aria-label="扩散图层说明"><b>{title}</b><p>{display.note}</p></aside>}
  <Drawer title="已保存的事故阶段与影响范围" open={historyOpen} onClose={()=>setHistoryOpen(false)} width={980} rootClassName={s.historyDrawer}><Card className={s.saved}><Table<any> rowKey="id" dataSource={saved} scroll={{x:750}} columns={[{title:'案例 / 阶段',render:(_,r)=>`${r.input.scenario.name} · ${phaseNames[r.input.phase]}`},{title:'模型',render:(_,r)=>r.input.model},{title:'来源',render:(_,r)=>r.input.mode==='reference'?'旧示意资料 · 停止上图':'模型实际计算'},{title:'保存时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Button disabled={busy} onClick={()=>reopen(r)}>{r.input.mode==='reference'?'核对资料并重新计算':'重开计算范围'}</Button>}]}/>{records.error&&<Alert type="error" message={records.error}/>}</Card></Drawer>
  <Modal className={s.modal} title={`${model} · ${phaseNames[phase]}参数与求解`} open={lab} width={1120} footer={<Button onClick={()=>{setLab(false);records.reload();}}>返回案例参数与影响范围</Button>} onCancel={()=>{setLab(false);records.reload();}} destroyOnClose>
   <Alert type="info" showIcon message="请填写完整数值参数并运行保存" description={model==='AFTOX'?'用于事故范围时，计算目标请选择“核定阈值的原生范围”。已预填案例默认值及标注的教学补充值，可直接修改后运行。':'已预填完整默认参数。核对物性、源项与气象后运行保存；完成后自动返回并选中本次计算。'}/>
   {notice&&<Alert type="warning" showIcon message={notice}/>}
   {lab&&(model==='本地高斯烟羽'?<Button onClick={()=>{setLab(false);setGas(true);}}>填写高斯参数</Button>:model==='SLAB'?<SlabLab {...props} teachingScenario={scenario} teachingPhase={currentPlan} onComputed={adoptComputed}/>:<AftoxLab {...props} teachingScenario={scenario} teachingPhase={currentPlan} onComputed={adoptComputed}/>)}
  </Modal>
  <Modal className={s.modal} title="高斯数值参数 → 计算 → 返回案例绘制范围" open={gas} onCancel={()=>!busy&&setGas(false)} width={780} confirmLoading={busy} onOk={calculateGas} okText="计算并采用此记录" destroyOnClose>
   <p>源点固定采用当前事故坐标 {scenario.lon}, {scenario.lat}。{gasPreset.description}</p>
   <Button onClick={()=>{gasForm.resetFields();gasForm.setFieldsValue(gasPreset.input);}}>恢复教学默认值</Button><Form name="case-gas-parameters" form={gasForm} layout="vertical" initialValues={gasPreset.input}><div className={s.numeric}>{analytical.find(d=>d.id==='gas').fields.filter(([key])=>!['lon','lat'].includes(String(key))).map(([key,label])=><Form.Item key={String(key)} name={String(key)} label={String(label)} rules={[{required:!['background','decayRate'].includes(String(key))}]}><InputNumber aria-label={String(label)} style={{width:'100%'}}/></Form.Item>)}</div></Form>{error&&<Alert type="error" message={error}/>}</Modal>
  <Modal className={s.modal} title="新增 / 修改事故案例" open={custom} onCancel={()=>setCustom(false)} okText="采用事故资料" onOk={async()=>{try{const v=await customForm.validateFields();const pending=phasePlanFor('custom');setScenario({...v,id:'custom'});setPhasePlans(pending);setPhase('initial');setModel('AFTOX');setMode('calculation');setParameters(structuredClone(pending.initial.parameters));setModelId(undefined);setResult(null);setCustom(false);}catch{}}}>
   <Form name="case-scenario-parameters" form={customForm} layout="vertical">{[['name','事件名称'],['pollutant','污染物'],['occurredAt','发生时间'],['scale','事故规模']].map(([key,label])=><Form.Item key={key} name={key} label={label} rules={[{required:true,whitespace:true}]}><Input maxLength={key==='scale'?1000:100}/></Form.Item>)}<Space><Form.Item name="lon" label="事故经度" rules={[{required:true}]}><InputNumber min={-180} max={180}/></Form.Item><Form.Item name="lat" label="事故纬度" rules={[{required:true}]}><InputNumber min={-85} max={85}/></Form.Item></Space></Form>
  </Modal>
 </div>;
}
