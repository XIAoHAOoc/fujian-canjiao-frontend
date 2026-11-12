import {useState} from 'react';
import {Alert,Button,Input,Select,Space,Table,Tag,Typography} from 'antd';
import {download} from './common';
const {filterCourseReport}=require('../../../local/course-report.cjs');

export default function CourseReport({course,rows,api}:any){
 const [filters,setFilters]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const visible=filterCourseReport(rows,filters);
 const options=(values:string[])=>[...new Set(values)].filter(Boolean).map(value=>({value,label:value}));
 const change=(key,value)=>setFilters(current=>({...current,[key]:value||''}));
 const exportReport=async()=>{
  if(busy)return;
  setBusy(true);setError('');
  const query=new URLSearchParams(Object.entries(filters).filter(([,value])=>value));
  try{
   await download(api,`/courses/${course.id}/report.xlsx?${query}`,`${course.name.replace(/[\\/:*?"<>|]/g,'_')}-筛选成绩.xlsx`);
  }catch(e:any){setError(e.message);}finally{setBusy(false);}
 };
 return <>
  <Space wrap style={{marginBottom:16}}>
   <Select aria-label="成绩组别" allowClear showSearch optionFilterProp="label" placeholder="全部组别" style={{width:180}}
    value={filters.group||undefined} options={options(rows.map(row=>row.groupName))} onChange={value=>change('group',value)}/>
   <Select aria-label="成绩职责" allowClear showSearch optionFilterProp="label" placeholder="全部职责" style={{width:180}}
    value={filters.role||undefined} options={options(rows.flatMap(row=>row.roles))} onChange={value=>change('role',value)}/>
   <Input aria-label="成绩学生姓名或账号" allowClear placeholder="学生姓名或账号" style={{width:200}}
    value={filters.search||''} onChange={event=>change('search',event.target.value)} maxLength={200}/>
   <Select aria-label="成绩完成状态" allowClear placeholder="全部完成状态" style={{width:170}} value={filters.state||undefined}
    options={[{value:'pending',label:'待提交或待评分'},{value:'ready',label:'已完成评分'},{value:'unassigned',label:'未分配任务'}]}
    onChange={value=>change('state',value)}/>
   <Button onClick={()=>setFilters({})}>重置成绩筛选</Button>
   <Button type="primary" loading={busy} disabled={!visible.length} onClick={exportReport}>导出当前筛选成绩</Button>
  </Space>
  <Typography.Paragraph type="secondary">
   当前显示 {visible.length} / {rows.length} 名学生。待完成评分包括未提交任务；全部任务评分后生成百分制成绩。导出采用当前筛选条件及下载时保存的成绩。
  </Typography.Paragraph>
  {error&&<Alert type="error" message={error} style={{marginBottom:16}}/>}
  <Table<any> rowKey="userId" dataSource={visible} pagination={{pageSize:20,hideOnSinglePage:true}} scroll={{x:900}} columns={[
   {title:'姓名',dataIndex:'name'},{title:'账号',dataIndex:'username'},{title:'小组',dataIndex:'groupName'},
   {title:'职责',dataIndex:'roles',render:roles=>roles.join('、')||'全员任务'},
   {title:'已交 / 应交',render:(_,row)=>`${row.submitted} / ${row.expected}`},
   {title:'待完成评分',dataIndex:'pending'},{title:'得分 / 满分',render:(_,row)=>`${row.score} / ${row.maximum}`},
   {title:'百分制成绩',render:(_,row)=>row.expected===0?'未分配任务':row.percentage===null?<Tag color="orange">待完成</Tag>:<Typography.Text strong>{row.percentage}</Typography.Text>}
  ]}/>
 </>;
}
