import {Descriptions,Typography} from 'antd';
const reference=require('../../../local/teaching-reference.json');
export const dutyOptions=reference.duties.map(d=>({value:d.name,label:`${d.name}｜${d.description}`}));
export const groupOptions=reference.groups.map(g=>({value:g.name,label:g.name,special:g.special}));
export const referenceFilter=(input,option)=>`${option?.value||''} ${option?.label||''}`.toLocaleLowerCase().includes(input.toLocaleLowerCase());
export default function DutyDescriptions({roles=[]}:any){
 const names=[...new Set<string>(roles)];
 if(!names.length)return null;
 return <div style={{margin:'12px 0'}}>
  <Descriptions size="small" bordered column={1} items={names.map(name=>({key:name,label:name,children:reference.duties.find(d=>d.name===name)?.description||'本课程自定义职责，具体工作以分配的任务和教师要求为准。'}))}/>
  <Typography.Paragraph type="secondary" style={{margin:'6px 0 0'}}>职责说明来自原站教学目录；本课分工以保存的角色和任务为准。</Typography.Paragraph>
 </div>;
}
