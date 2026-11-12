import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Collapse,Form,Input,InputNumber,Modal,Space,Switch,Tabs,Tag} from 'antd';
import MediaInput from './media-input';
import s from '../../styles/manual-workspace.module.css';
export const caseStages=[['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
export const caseFields=[['eventName','情景模拟名称'],['eventType','事件类型'],['pollutantType','典型污染物类别'],['sceneObject','情景对象'],['pollutionType','环境污染类别'],['pollutantName','污染物名称'],['cas','CAS编号（可留空）'],['eventCharacteristic','事故特征'],['eventTime','事件时间（可用文字描述）'],['eventLocation','事故位置'],['eventBackground','事件背景'],['consequence','造成后果'],['source','资料来源及适用说明'],['sourceNote','来源差异或补充说明（可留空）']];
export const newCase=()=>({...Object.fromEntries(caseFields.map(([k])=>[k,''])),stages:caseStages.map(([key,name])=>({key,name,description:'',actions:[]}))});
const {photoGroups,caseCoordinate}=require('../../../local/case-photo-points.cjs');

function ActionAttachments({api,actionName,busy,onUploading}:any){
 return <Collapse size="small" items={photoGroups.map(({group,images,location})=>({key:images,label:`附图组 ${group}`,collapsible:busy?'disabled':undefined,children:<>
  <p>填写经纬度后，这组图片会出现在本幕的地图照片点。使用 WGS84，经纬度可一起留空。</p>
  <div className={s.fieldGrid}>
   <Form.Item name={[actionName,location,0]} label={`附图组 ${group} 经度`}><InputNumber min={-180} max={180} style={{width:'100%'}}/></Form.Item>
   <Form.Item name={[actionName,location,1]} label={`附图组 ${group} 纬度`}><InputNumber min={-90} max={90} style={{width:'100%'}}/></Form.Item>
  </div>
  <Form.List name={[actionName,images]}>{(pictures,{add,remove})=><div className={s.rows}>
   {pictures.map(({key:pictureKey,name,...picture})=><Form.Item {...picture} key={pictureKey} name={name} label={`附图 ${name+1}`} rules={[{required:true,whitespace:true,message:'请上传或移除这一项'}]}>
    <MediaInput api={api} allowProjectPaths disabled={busy} onUploading={onUploading} onRemove={()=>remove(name)}/>
   </Form.Item>)}
   <Button type="dashed" disabled={busy||pictures.length>=20} onClick={()=>add('')}>添加附图</Button>
  </div>}</Form.List></>
 }))}/>;
}

function editableAction(action){
 return {...action,...Object.fromEntries(photoGroups.flatMap(({images,location})=>[
  [images,[].concat(action[images]||[])],[location,caseCoordinate(action[location])?action[location]:[null,null]]
 ])),
  effectLon:Array.isArray(action.effectLocation)?action.effectLocation[0]:null,
  effectLat:Array.isArray(action.effectLocation)?action.effectLocation[1]:null,
  resourceLines:action.resourceOptions?.join('\n'),responseText:action.responseText};
}

function savedCoordinate(point,label){
 const [lon,lat]=point||[];
 if(lon==null&&lat==null)return '';
 if(!caseCoordinate([lon,lat]))throw new Error(`${label}须同时填写有效经度和纬度，或一起清空`);
 return [lon,lat];
}

function savedAction({effectLon,effectLat,resourceLines,...action}){
 return {...action,...(typeof resourceLines==='string'?{resourceOptions:resourceLines.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)}:{}),effectLocation:savedCoordinate([effectLon,effectLat],'动作位置'),
  ...Object.fromEntries(photoGroups.map(({group,location})=>[location,savedCoordinate(action[location],`附图组 ${group} 位置`)]))};
}

export default function CaseEditor({api,target,onClose,onSaved}:any){
 const [form]=Form.useForm(),[tab,setTab]=useState('base'),[busy,setBusy]=useState(false),[error,setError]=useState(''),lock=useRef(false),watched=Form.useWatch('stages',form)||[];
 useEffect(()=>{if(!target)return;form.resetFields();const d=target.definition;form.setFieldsValue({...d,published:!!target.published,stages:d.stages.map(st=>({...st,actions:st.actions.map(editableAction)}))});setTab('base');setError('');},[target,form]);
 const save=async()=>{if(lock.current||busy)return;lock.current=true;setBusy(true);setError('');try{await form.validateFields();const v=form.getFieldsValue(true),{published,...d}=v;d.stages=d.stages.map(st=>({...st,actions:(st.actions||[]).map(savedAction)}));
 if(target.id)await api(`/ops/cases/${target.id}`,{method:'PUT',body:{version:target.version,definition:d,published:!!published}});else await api('/ops/cases',{method:'POST',body:{definition:d}});onSaved(target.id?'案例和信息卡已保存为新版本':'已保存案例草稿；检查后可编辑发布');onClose();}catch(e:any){setError(e.errorFields?'请补齐基础信息、六幕说明及动作内容，再保存。':e.message);}finally{lock.current=false;setBusy(false);}};
 const count=watched.reduce((n,st)=>n+(st.actions?.length||0),0),cards=watched.flatMap(st=>st.actions||[]).filter(a=>a.infoName&&a.infoContent).length;
 return <Modal forceRender zIndex={1200} className={`${s.workspace} ${s.mapManager}`} title={target?.id?'编辑案例与教学信息卡':'添加案例草稿'} open={!!target} width={1100} onCancel={()=>!busy&&onClose()} footer={<Space><Button disabled={busy} onClick={onClose}>取消</Button><Button type="primary" loading={busy} onClick={save}>保存案例{target?.id?'新版本':'草稿'}</Button></Space>} bodyStyle={{maxHeight:'74vh',overflowY:'auto'}}>
 <Alert type="info" showIcon message="先填基本信息，再完成六幕与信息卡，检查后发布" description="草稿仅本人及管理员可见。发布后学生可以自学；既有学习记录保留原版本，学生确认后才切换新版。案例自学与课程评分分别保存。"/>
 {error&&<Alert type="error" showIcon message={error}/>}<Space style={{margin:'14px 0'}}><Tag>{count}个演示动作</Tag><Tag>{cards}张信息卡</Tag></Space>
 <Form form={form} layout="vertical" disabled={busy}>
  <Tabs activeKey={tab} onChange={setTab} items={[
   {key:'base',label:'基础信息与发布',forceRender:true,children:<>
    <div className={s.fieldGrid}>{caseFields.map(([key,label])=><Form.Item key={key} className={['eventBackground','consequence','source','sourceNote'].includes(key)?s.wide:''} name={key} label={label} rules={['sourceNote','cas'].includes(key)?[]:[{required:true,whitespace:true}]}>
     {['eventBackground','consequence','source','sourceNote'].includes(key)?<Input.TextArea rows={3} maxLength={['eventBackground','consequence'].includes(key)?20000:1000}/>:<Input maxLength={1000}/>}
    </Form.Item>)}</div>
    {target?.id?<Form.Item name="published" valuePropName="checked" label="发布给学生"><Switch checkedChildren="已发布" unCheckedChildren="草稿"/></Form.Item>:<Alert type="info" message="首次保存为草稿，检查后可编辑发布。"/>}
   </>},
   ...caseStages.map(([key,label],i)=>({key,label:`${i+1}. ${label}`,forceRender:true,children:<>
    <Form.Item name={['stages',i,'key']} hidden><Input/></Form.Item>
    <Form.Item name={['stages',i,'name']} hidden><Input/></Form.Item>
    <Form.Item name={['stages',i,'description']} label="本幕情景与学习目标" rules={[{required:true,whitespace:true}]}><Input.TextArea rows={4} maxLength={20000}/></Form.Item>
    <Form.List name={['stages',i,'actions']}>{(fields,{add,remove})=><div className={s.rows}>
     {fields.map(({key:rowKey,name,...rest},index)=><Card key={rowKey} size="small" title={`动作 ${index+1}`} extra={<Button danger disabled={busy} onClick={()=>remove(name)}>删除本动作及信息卡</Button>}>
      <Form.Item {...rest} name={[name,'id']} hidden><Input/></Form.Item>
      <Form.Item {...rest} name={[name,'eventAction']} label="演示动作名称" rules={[{required:true,whitespace:true}]}><Input maxLength={200}/></Form.Item>
      <Form.Item {...rest} name={[name,'actionValue']} label="动作内容、依据与操作要点" rules={[{required:true,whitespace:true}]}><Input.TextArea rows={4} maxLength={20000}/></Form.Item>
      <Collapse size="small" items={[{key:'response',label:'资源选择与响应级别（可选）',forceRender:true,children:<>
       <Form.Item {...rest} name={[name,'resourceLines']} label="资源选项（每行一个，最多30项）"><Input.TextArea rows={3} maxLength={3630}/></Form.Item>
       <Form.Item {...rest} name={[name,'responseText']} label="案例响应级别说明"><Input.TextArea rows={2} maxLength={1000}/></Form.Item>
      </>}]}/>
      <div className={s.fieldGrid}>
       <Form.Item {...rest} name={[name,'effectLon']} label="动作位置经度（可选）"><InputNumber min={-180} max={180} style={{width:'100%'}}/></Form.Item>
       <Form.Item {...rest} name={[name,'effectLat']} label="动作位置纬度（可选）"><InputNumber min={-90} max={90} style={{width:'100%'}}/></Form.Item>
      </div>
      <Form.Item {...rest} name={[name,'infoName']} label="教学信息卡标题（与正文同时填写或同时留空）"><Input maxLength={300}/></Form.Item>
      <Form.Item {...rest} name={[name,'infoContent']} label="教学信息卡正文"><Input.TextArea rows={5} maxLength={20000} showCount/></Form.Item>
      <Form.Item {...rest} name={[name,'effectImage']} label="演示主图（可选）"><MediaInput api={api} allowProjectPaths disabled={busy} onUploading={setBusy}/></Form.Item>
      <p>动作附图（可选，每组最多 20 张）</p>
      <ActionAttachments api={api} actionName={name} busy={busy} onUploading={setBusy}/>
     </Card>)}
     <Button type="dashed" disabled={busy||fields.length>=50||count>=200} onClick={()=>add({id:crypto.randomUUID(),eventAction:'',actionValue:'',infoName:'',infoContent:'',effectImage:'',effectLon:null,effectLat:null})}>＋ 添加演示动作 / 信息卡</Button>
     <p>每幕最多50个动作，每例总计1～200个；没有动作的环节仍应填写情景说明。</p>
    </div>}</Form.List>
   </>}))
  ]}/>
 </Form>
 </Modal>;
}
