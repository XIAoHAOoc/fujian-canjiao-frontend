import {useState} from 'react';
import {Alert,Button,Collapse,Empty,Modal,Select,Space,Tag,Typography} from 'antd';
const reference=require('../../../local/original-task-reference.json');
const optionReference=require('../../../local/original-task-option-reference.json');
const optionsByTitle=new Map<string, {match:string;typeLabel?:string;options:{index:string;content:string}[]}>(optionReference.matches.map(match=>[match.title,match]));
const questionTypes={单选:'single',多选:'multiple',排序:'sort'};
export default function OriginalTaskReference({onPick,target='question'}:any){
 const [open,setOpen]=useState(false),[group,setGroup]=useState(reference.packages[0]?.groupId),[index,setIndex]=useState(2);
 const item=reference.packages.find(p=>p.groupId===group),stage=item?.stages.find(s=>s.index===index);
 const isStageNote=target==='stage';
 const retrievedOn=reference.source.retrievedAt.slice(0,10);
 return <>
  <Button size="small" onClick={()=>setOpen(true)}>{isStageNote?'从原站参考添加环节说明':'从原站参考填入题干'}</Button>
  <Modal title="原站职责任务参考" open={open} onCancel={()=>setOpen(false)} footer={<Button onClick={()=>setOpen(false)}>关闭</Button>} width={900} bodyStyle={{maxHeight:'65vh',overflowY:'auto'}}>
   <Alert showIcon type="info" message="原站查询返回题干和流程文字。" description={isStageNote?'可将职责介绍、情景提示或流程文字追加到现有环节说明。':'部分题目可同时填入原项目源码的候选选项。填入会清空该题已有评分配置和题图，请核对题型、选项和分值，并设置标准答案或评分标准。'}/>
   <Space wrap style={{margin:'16px 0'}}>
    <Select aria-label="原站课程与职责组" showSearch optionFilterProp="label" style={{width:480,maxWidth:'100%'}} value={group} onChange={value=>{setGroup(value);setIndex(2);}} options={reference.packages.map(p=>({value:p.groupId,label:`${p.courseName} / ${p.groupName}`}))}/>
    <Select aria-label="原站任务环节" style={{width:200}} value={index} onChange={setIndex} options={Array.from({length:7},(_,value)=>({value,label:`原站环节 ${value}${value===0?'（确认）':value===1?'（职责）':''}${!item?.stages.some(s=>s.index===value)?'（未返回）':''}`,disabled:!item?.stages.some(s=>s.index===value)}))}/>
   </Space>
   <Typography.Paragraph><b>事件：</b>{item?.eventName}</Typography.Paragraph>
   <Typography.Paragraph type="secondary">采集日期 {retrievedOn}。环节编号沿用原接口。</Typography.Paragraph>
   {stage?.texts.length?stage.texts.map((text,i)=>{
    const typeLabel=text.trim().match(/[(（](单选|多选|排序)[)）]\s*[。.]?$/)?.[1];
    const source=`原站职责任务参考。${item.eventName}。${item.courseName} / ${item.groupName}。原站环节 ${index}。采集日期 ${retrievedOn}。`;
    const candidate=!isStageNote&&index>=2?optionsByTitle.get(text):undefined;
    const apply=({withOptions=false}={})=>{
     const options=withOptions?candidate?.options.map(option=>option.content):undefined;
     const candidateSource=withOptions?'候选选项来自原项目示例文件 titleList.ts，由教师核对。':'';
     const type=questionTypes[typeLabel]||(withOptions?questionTypes[candidate?.typeLabel]:undefined);
     if(onPick({text,source:source+candidateSource,type,options})!==false)setOpen(false);
    };
    return <div key={i} style={{border:'1px solid #527581',padding:16,marginBottom:12}}>
     <Tag>{index<2?'流程文字':typeLabel?`原文标注：${typeLabel}`:'题型待核对'}</Tag>
     <Typography.Paragraph style={{whiteSpace:'pre-wrap'}}>{text}</Typography.Paragraph>
     {candidate&&<Collapse size="small" style={{marginBottom:12}} items={[{key:'options',label:`源码候选选项（${candidate.options.length}项）`,children:<>
      <Typography.Paragraph type="secondary">{candidate.match==='exact'?'题干逐字匹配。':'题干正文一致，源码另有题型标注。'}答案和解析由教师配置。</Typography.Paragraph>
      <ul>{candidate.options.map(option=><li key={option.index}>{option.index}. {option.content}</li>)}</ul>
     </>}]}/>}
     <Space wrap>
      {(isStageNote||index>=2)&&<Button type={candidate?'default':'primary'} onClick={()=>apply()}>{isStageNote?'追加到环节说明':'填入当前题干'}</Button>}
      {candidate&&<Button type="primary" onClick={()=>apply({withOptions:true})}>填入题干和候选选项</Button>}
     </Space>
    </div>;
   }):<Empty description="原站在此环节没有返回文字"/>}
  </Modal>
 </>;
}
