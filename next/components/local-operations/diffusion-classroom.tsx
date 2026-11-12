import {useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Button,Drawer,Input,InputNumber,Select,Space,Tag} from 'antd';
import dynamic from 'next/dynamic';
import {diffusionDisplay} from '../../../local/diffusion-display.cjs';
import {download,useLoad} from './common';
import {apiAllowed} from './subsystems';
import s from '../../styles/diffusion-classroom.module.css';
const Map=dynamic(()=>import('./satellite-map'));
const basic:any[]=[['rate','释放速率（g/s）',.000001,1e6],['height','有效排放高度（m）',0,2000],['wind','风速（m/s）',.1,100],['windFrom','风向来向（°）',0,359.999],['level','浓度阈值（mg/m³）',1e-9,1e9]];
const extra:any[]=[['horizontalDiffusion','横向扩散系数 Dy（m²/s）',.001,1e6],['verticalDiffusion','垂直扩散系数 Dz（m²/s）',.001,1e6],['background','背景浓度（mg/m³）',0,1e9],['decayRate','一阶衰减系数（1/s）',0,1],['range','下风计算距离（m）',100,50000],['crossRange','横向半宽（m）',50,20000],['lon','源点经度（WGS84）',-180,180],['lat','源点纬度（WGS84）',-85,85]];
const fields=[...basic,...extra],defaults=(p:any)=>Object.fromEntries(fields.map(([key])=>[key,p[key]??(['background','decayRate'].includes(key)?0:undefined)]));
export default function DiffusionClassroom(props:any){
 const {api,eventId,e,user,revision,onProfessional}=props;
 const catalog=useLoad(api,`/ops/models/diffusion/classroom${eventId?'?eventId='+eventId:''}`),records=useLoad(api,`/ops/models/diffusion/classroom/history${eventId?'?eventId='+eventId:''}`,revision);
 const [lesson,setLesson]=useState<any>(null),[changes,setChanges]=useState<any>({}),[result,setResult]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[panelOpen,setPanelOpen]=useState(true),[teacherOpen,setTeacherOpen]=useState(false),[historyOpen,setHistoryOpen]=useState(false),[draft,setDraft]=useState<any>(null),[feedback,setFeedback]=useState('');
 const lock=useRef(false),context=useRef(eventId);context.current=eventId;
 const panelRef=useRef<HTMLElement>(null),toolbarRef=useRef<HTMLElement>(null),resultRef=useRef<HTMLElement>(null);
 useEffect(()=>{if(result&&resultRef.current&&panelRef.current)panelRef.current.scrollTo({top:resultRef.current.offsetTop-12,behavior:'smooth'});},[result?.id]);
 const canRun=apiAllowed(user,'models.write')&&(!eventId||e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator'))),canPrepare=['teacher','admin'].includes(user.role)&&(!eventId||e?.canManage&&e.stage!=='closed');
 const choose=(p:any)=>{setLesson(p);setChanges(defaults(p));setResult(null);setError('');setFeedback('');};
 useEffect(()=>{setLesson(null);setResult(null);setTeacherOpen(false);setHistoryOpen(false);},[eventId]);
 useEffect(()=>{if(catalog.data)choose(catalog.data.current||catalog.data.builtins[0]);},[catalog.data]);
 const display=useMemo(()=>diffusionDisplay(result),[result]),mapResult=useMemo(()=>result?{...result,features:display.features,boundaryCount:result.features.length}:null,[result,display]);
 const operation=async(fn:()=>Promise<any>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');const scope=eventId;try{await fn();}catch(err:any){if(scope===context.current)setError(err.message);}finally{lock.current=false;setBusy(false);}};
 const run=()=>operation(async()=>{const scope=eventId,r=await api('/ops/models/diffusion/classroom/run',{method:'POST',body:{...(eventId?{eventId}:{}),presetId:lesson.id,changes}});if(scope!==context.current)return;setResult(r);records.reload();setFeedback('');});
 const reopen=(r:any)=>operation(async()=>{const scope=eventId,v=await api(`/ops/models/${r.id}/diffusion`);if(scope!==context.current)return;const p=v.source.output.input;setChanges(defaults({...p,level:v.input.mapping.level,windFrom:(p.bearing+180)%360}));setResult(v);setHistoryOpen(false);setFeedback('已载入该次计算的全部数值参数，可直接修改并重新运行。');});
 const change=(key:string,value:any)=>{setChanges(p=>({...p,[key]:value}));setResult(null);setFeedback('参数已修改，请重新运行模型。');};
 const publish=()=>operation(async()=>{const scope=eventId;await api('/ops/models/diffusion/classroom/preset',{method:'POST',body:{eventId,lesson:{title:draft.title,question:'学生自主填写模型数值参数并运行。',...defaults(draft)},previousId:catalog.data.current?.id||null}});if(scope!==context.current)return;setTeacherOpen(false);catalog.reload();});
 if(!lesson)return <div className={s.loading}>{catalog.error?<Alert type="error" message={catalog.error}/>: '正在载入实验模板…'}</div>;
 const choices=[...(catalog.data.current?[{value:catalog.data.current.id,label:'教师模板 · '+catalog.data.current.title}]:[]),...catalog.data.builtins.map(p=>({value:p.id,label:'示例 · '+p.title}))];
 const o=result?.source.output,high=o?.grid.filter(p=>p.concentration>=result.input.mapping.level),farthest=high?.length?Math.max(...high.map(p=>p.x)):null;
 const valid=fields.every(([key,,min,max])=>typeof changes[key]==='number'&&Number.isFinite(changes[key])&&changes[key]>=min&&changes[key]<=max);
 const numeric=(list:any[])=>list.map(([key,label,min,max])=><label key={key}>{label}<InputNumber aria-label={'模型'+label} value={changes[key]} min={min} max={max} disabled={busy} onChange={v=>change(key,v)}/></label>);
 return <div className={s.workspace} data-classroom-diffusion="true">
  <div className={s.map}><Map {...props} diffusionMode diffusionResult={mapResult} diffusionScenario={{...(result?.input.scenario||{...lesson,lon:changes.lon??lesson.lon,lat:changes.lat??lesson.lat,name:lesson.title}),sourceLabel:'模型源点'}} diffusionPanelRef={panelRef} diffusionToolbarRef={toolbarRef} diffusionPanelOpen={panelOpen}/></div>
  <header ref={toolbarRef} className={s.toolbar}><b>扩散模型实验</b><Space wrap>{canPrepare&&<Button disabled={busy} onClick={()=>{setDraft({...lesson});setTeacherOpen(true);}}>教师模板设置</Button>}<Button onClick={()=>setHistoryOpen(true)}>计算记录</Button><Button onClick={()=>setPanelOpen(v=>!v)}>{panelOpen?'收起面板':'展开面板'}</Button><Button disabled={busy} onClick={()=>onProfessional()}>专业模型</Button></Space></header>
  {panelOpen&&<section ref={panelRef} className={s.panel} aria-label="模型操作面板">
   <p className={s.steps}>选择模型 → 填写参数 → 运行计算 → 查看结果</p>
   <label>计算模型<Select aria-label="学生计算模型" value="gas" disabled={busy} options={[{value:'gas',label:'高斯烟羽 · 稳态连续排放'},{value:'aftox-native',label:'AFTOX · 原程序求解'},{value:'slab',label:'SLAB · 重气扩散求解'}]} onChange={key=>{if(key!=='gas')onProfessional(key);}}/></label>
   <label>初始参数模板<Select aria-label="实验参数模板" value={lesson.id} options={choices} disabled={busy} onChange={id=>choose([catalog.data.current,...catalog.data.builtins].find(p=>p?.id===id))}/></label>
   <Tag color="gold">示例为教学假设，参数可自行修改</Tag>
   <div className={s.controls}>{numeric(basic)}</div>
   <p className={s.small}>风向填写“从哪里来”：西风270°，烟羽去向90°。填色表示达到所选浓度阈值的地面区域。</p>
   <details><summary>扩散系数、计算范围与源点坐标</summary><div className={s.controls}>{numeric(extra)}</div></details>
   <Button block type="primary" size="large" loading={busy} disabled={!canRun||!valid} onClick={run}>运行模型并显示范围</Button>
   {!valid&&<p>请补齐数值参数，并检查各项取值范围。</p>}{error&&<Alert showIcon type="error" message={error}/>}{!canRun&&<Alert type="info" message="当前可查看结果；运行需要教师分配事件执行权限。"/>}{feedback&&<p role="status">{feedback}</p>}
   {result&&<article ref={resultRef} className={s.result} aria-label="模型计算结果"><h3>计算结果</h3><Button onClick={()=>panelRef.current?.scrollTo({top:0,behavior:'smooth'})}>返回修改参数</Button><p>烟羽去向：{o.input.bearing}°。{farthest==null?'当前网格采样点没有达到阈值。':`最远超阈值采样距离约${farthest}米。`}</p><p>{display.note}</p><p className={s.small}>源点下风0–{o.input.range/40}米未计算；其他空白可能低于所选阈值，不能据此判定安全。</p><Button disabled={busy} onClick={()=>operation(()=>download(api,`/ops/models/${result.id}/export.docx`,'模型实验记录.docx'))}>导出计算记录 Word</Button></article>}
   <details><summary>模型适用范围</summary><p>稳态连续点源、恒定风速和扩散系数、平坦地形；可输入背景浓度及一阶衰减。结果为选定假设下的公式预测，不是现场实测，也不直接判定安全或疏散边界。</p></details>
  </section>}
  <Drawer title="教师模板设置" open={teacherOpen} onClose={()=>!busy&&setTeacherOpen(false)} width={460} rootClassName={s.drawer}><p>选择模板即可共享初始参数。学生可以自行修改模型数值并运行。</p><Space wrap>{catalog.data.builtins.map(p=><Button key={p.id} disabled={busy} onClick={()=>setDraft({...p})}>{p.height===0?'近地面连续排放':'高架连续排放'}</Button>)}</Space>{draft&&<><label>模板名称<Input value={draft.title} maxLength={80} disabled={busy} onChange={ev=>setDraft(d=>({...d,title:ev.target.value}))}/></label><details><summary>可选：初始模型参数</summary>{fields.map(([key,label,min,max])=><label key={key}>{label}<InputNumber value={draft[key]??(['background','decayRate'].includes(key)?0:undefined)} min={min} max={max} disabled={busy} onChange={v=>setDraft(d=>({...d,[key]:v}))}/></label>)}</details>{!eventId&&<Alert type="info" message="先选择本节课事件即可共享模板；学生也可直接使用示例参数。"/>}<Button block type="primary" size="large" loading={busy} disabled={!eventId||!canPrepare} onClick={publish}>保存并共享初始参数</Button></>}{error&&<Alert type="error" message={error}/>}<p className={s.small}>原有计算记录保留，模板更新不改写旧结果。</p></Drawer>
  <Drawer title={user.role==='student'?'我的计算记录':'课堂计算记录'} open={historyOpen} onClose={()=>setHistoryOpen(false)} width={460} rootClassName={s.drawer}>{!records.data?.length&&<p>运行模型后会自动保存计算记录。</p>}{(records.data||[]).map(r=><div className={s.history} key={r.id}><b>{r.name}</b><p>{r.authorName} · {r.source?.output?.input?.rate} g/s · 风速{r.source?.output?.input?.wind} m/s</p><Button disabled={busy} onClick={()=>reopen(r)}>载入参数与结果</Button></div>)}</Drawer>
 </div>;
}
