import {useState} from 'react';
import {Alert,Button,Input,Modal,Popconfirm,Select,Space,Table} from 'antd';
import {appendProtection,protectionEquipment} from './disposal-protection-data';

export default function DisposalProtection({field,value=[],onChange,disabled}:any){
 const [pending,setPending]=useState<string[]>([]),[editor,setEditor]=useState<any>(null),[error,setError]=useState('');
 const names=new Set(value.map(row=>row.name?.trim()).filter(Boolean));
 const edit=index=>{setError('');setEditor({index,row:{...value[index]}});};
 const add=()=>{
  if(disabled)return;
  try{const rows=appendProtection(value,pending,field.maxRows??100);onChange(rows);setPending([]);setError('');setEditor({index:value.length,row:{...rows[value.length]}});}catch(err:any){setError(err.message);}
 };
 const save=()=>{
  if(!editor||disabled)return;
  const name=editor.row.name?.trim();
  if(!name)return setError('请填写装备名称');
  if(value.some((row,index)=>index!==editor.index&&row.name?.trim()===name))return setError('清单中已有同名装备，请修改名称以区分');
  onChange(value.map((row,index)=>index===editor.index?{...editor.row,name}:row));setEditor(null);setError('');
 };
 const display=text=><span style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{text||'待填写'}</span>;
 return <>
  {!disabled&&<>
   <Alert type="info" showIcon message="先选择装备，再逐项填写规范化使用说明。" description="候选名称来自原版个人防护页。请记录具体型号、适用条件、使用步骤及资料出处，在下方完成风险核查与教师确认。"/>
   <Space wrap style={{margin:'12px 0'}}>
    <Select mode="tags" aria-label="选择个人防护装备" value={pending} onChange={setPending} maxLength={1000} maxTagCount="responsive"
     style={{width:'min(420px, 76vw)'}} placeholder="选择原版装备，或输入其他装备后按回车"
     options={protectionEquipment.filter(name=>!names.has(name)).map(name=>({value:name,label:name}))}/>
    <Button type="primary" disabled={!pending.some(name=>name.trim()&&!names.has(name.trim()))||value.length>=(field.maxRows??100)} onClick={add}>添加并填写使用说明</Button>
   </Space>
   {error&&!editor&&<Alert type="error" message={error}/>}
  </>}
  <Table<any> size="small" rowKey="index" pagination={false} scroll={{x:700}} dataSource={value.map((row,index)=>({...row,index}))}
   columns={[
    ...field.columns.map(col=>({title:col.label,dataIndex:col.key,render:display})),
    ...(!disabled?[{title:'操作',render:(_,row)=><Space wrap><Button size="small" onClick={()=>edit(row.index)}>规范化使用说明</Button><Popconfirm title="从当前草稿移除此项防护装备？" onConfirm={()=>{onChange(value.filter((_,index)=>index!==row.index));setError('');}}><Button danger size="small">移除</Button></Popconfirm></Space>}]:[])
   ]}/>
  <Modal title={`规范化使用说明${editor?.row.name?' · '+editor.row.name:''}`} open={!!editor&&!disabled} onCancel={()=>{setEditor(null);setError('');}} onOk={save} okText="更新防护清单" bodyStyle={{maxHeight:'65vh',overflowY:'auto'}}>
   <p>填写实际装备说明书、SDS 或本课采用资料中的使用要求及出处；适用性仍需在风险核查中确认。</p>
   {error&&<Alert type="error" message={error}/>}
   {editor&&field.columns.map(col=><label key={col.key} style={{display:'block',marginBottom:12}}>{col.label}{col.required?' *':''}
    {col.type==='long'?<Input.TextArea aria-label={col.label} rows={5} maxLength={12000} value={editor.row[col.key]||''}
     onChange={e=>setEditor(current=>({...current,row:{...current.row,[col.key]:e.target.value}}))}/>:
     <Input aria-label={col.label} maxLength={1000} value={editor.row[col.key]||''}
      onChange={e=>setEditor(current=>({...current,row:{...current.row,[col.key]:e.target.value}}))}/>}
   </label>)}
   <small>可先保存未完成的清单。进入下一步前，须逐项补齐说明和使用人员。</small>
  </Modal>
 </>;
}
