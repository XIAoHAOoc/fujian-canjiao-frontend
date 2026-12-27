const {learningTime: stamp}=require('../../../local/case-learning.cjs');
import { useState } from 'react';
import { Button, Card, Empty, Grid, Input, Modal, Pagination, Progress, Select, Table, Typography, message } from 'antd';
import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import { useRouter } from 'next/router';
import { download, Loaded, useLoad } from './common';
import { apiAllowed, pageAllowed } from './subsystems';
import { PracticeSubmissions } from './case-practice';
import s from '../../styles/case-learning-progress.module.css';

const {caseDisplay} = require('../../../local/case-display.cjs');
const {filterStudents,practiceStatuses} = require('../../../local/case-learning.cjs');
const statuses = { complete: '已完成', learning: '学习中', unstarted: '未开始' };
type Status = keyof typeof statuses;
type PracticeStatus = 'unsubmitted' | 'submitted' | 'returned' | 'reviewed';
type PracticeSummary = { status:PracticeStatus; caseVersion:number|null; score:number|null };
type PracticeOverview = {
  counts:Record<PracticeStatus,number>; submissionRate:number|null; graded:number; averageScore:number|null;
  bands:{label:string;count:number}[];
};
const practiceKeys:PracticeStatus[]=['unsubmitted','submitted','returned','reviewed'];
type Summary = {
  id: string; username: string; displayName: string; read: number; total: number;
  status: Status; updatedAt: string | null; position: string; caseVersion:number|null;
  stages:{name:string; read:number; total:number}[]; practice?:PracticeSummary;
};
type Report = {
  cases: { id: number; name: string }[]; hasPractice:boolean;
  caseId: number | null; students: Summary[];
  overview?:{total:number;reading:Record<Status,number>;readingCompletion:number|null;practice?:PracticeOverview};
};

function ProgressBar({read,total}:{read:number;total:number}){
  const count = read+' / '+total;
  return <div className={s.bar} aria-label={'已读动作 '+count}>
    <Progress percent={total ? Math.floor(100*read/total) : 0} strokeColor="#087d79" showInfo={false}/>
    <span>{count}</span>
  </div>;
}
function StatusLabel({status}:{status:Status}){
  return <span className={s.badge} data-state={status}>{statuses[status]}</span>;
}
function PracticeLabel({practice}:{practice:PracticeSummary}) {
  return <span className={s.practiceCell}>
    <span className={s.badge} data-state={practice.status}>{practiceStatuses[practice.status]}</span>
    {practice.score!==null && <strong>{practice.score} 分</strong>}
    {practice.caseVersion!==null && <span className={s.account}>案例 v{practice.caseVersion}</span>}
  </span>;
}
export function PracticeAnalytics({overview,selected,onChange}:{overview:PracticeOverview;selected?:PracticeStatus;onChange:(value?:PracticeStatus)=>void}) {
  const rate=overview.submissionRate===null?'—':overview.submissionRate+'%';
  const mean=overview.averageScore===null?'—':overview.averageScore.toFixed(1)+' 分';
  return <section className={s.analytics} aria-labelledby="practice-analytics-heading">
    <div className={s.analyticsHeading}>
      <h3 id="practice-analytics-heading">自主实训统计</h3>
      <span>已提交率 {rate} · 含退回与已评分</span>
    </div>
    <div className={s.practiceTotals} role="group" aria-label="按实训状态筛选学生">
      {practiceKeys.map(key=><button key={key} type="button" aria-pressed={selected===key}
        data-state={key} onClick={()=>onChange(selected===key?undefined:key)}>
        <span>{practiceStatuses[key]}</span><strong>{overview.counts[key]} 人</strong>
      </button>)}
    </div>
    <div className={s.gradePanel}>
      <div className={s.gradeMean}>
        <span>平均成绩</span><strong>{mean}</strong><span>有效评分 {overview.graded} 人</span>
      </div>
      <div className={s.distribution} aria-label="实训成绩分布">
        <h4>成绩分布（分）</h4>
        {overview.graded===0 ? <p>暂无有效评分</p> : overview.bands.map(band=><div className={s.band} key={band.label}>
          <span>{band.label}</span><Progress percent={100*band.count/overview.graded} strokeColor="#087d79" showInfo={false}/>
          <span>{band.count} 人</span>
        </div>)}
      </div>
    </div>
    <p className={s.statNote}>统计范围为当前启用的学生账号；未提交包含未开始和私有草稿。成绩仅统计当前有效评分，不含退回或待评阅。</p>
  </section>;
}
function MobileRows({rows,empty}:{rows:Summary[];empty:string}) {
  const [page,setPage]=useState(1);
  if(!rows.length)return <Empty description={empty}/>;
  return <div className={s.compact}>
    {rows.slice((page-1)*12,page*12).map(row=><details key={row.id}>
      <summary>
        <div><strong>{row.displayName}</strong><StatusLabel status={row.status}/></div>
        <span>{row.username}</span>
        <ProgressBar {...row}/>
        {row.practice&&<PracticeLabel practice={row.practice}/>}
        {row.position&&<p>{row.position}</p>}
        <div><span>{row.updatedAt?'保存于 '+stamp(row.updatedAt):''}</span><b>各幕进度</b></div>
      </summary>
      <StudentDetails row={row}/>
    </details>)}
    <Pagination current={page} total={rows.length} pageSize={12} hideOnSinglePage showSizeChanger={false} simple onChange={setPage}/>
  </div>;
}
function StudentDetails({row}:{row:Summary}){
  return <div className={s.breakdown}>
    <strong>各幕阅读进度{row.caseVersion?' · v'+row.caseVersion:''}</strong>
    <div className={s.stages}>
      {row.stages.map((stage,i)=><div key={i}><span>{i+1}. {stage.name}</span><ProgressBar {...stage}/></div>)}
    </div>
  </div>;
}
const practiceColumn={title:'自主实训',key:'practice',width:170,render:(_:unknown,row:Summary)=>row.practice?<PracticeLabel practice={row.practice}/>:null};
const columns = [
  { title: '学生', dataIndex: 'displayName', key: 'name', width:158,
    render: (name: string, row: Summary) => <><strong>{name}</strong><div className={s.account}>{row.username}</div></> },
  { title: '完成状态', dataIndex: 'status', key: 'status', width:108, render: (status: Status) => <StatusLabel status={status}/> },
  { title: '已读动作', key: 'progress', width: 180, render: (_: unknown, row: Summary) => <ProgressBar {...row}/> },
  { title: '最近位置', dataIndex:'position', key:'position', render:(v:string)=>v||'—' },
  { title: '最近保存', dataIndex: 'updatedAt', key: 'updated', width:185, render: (value: string | null) => stamp(value) },
];

export default function CaseLearningProgress({api,user,onChange}:{api:any;user:any;onChange:any}) {
  const router=useRouter();
  const caseId=typeof router.query.caseId==='string' && /^\d+$/.test(router.query.caseId)?router.query.caseId:'';
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState<Status>();
  const [practiceStatus,setPracticeStatus]=useState<PracticeStatus>();
  const [exporting,setExporting]=useState(false);
  const [practice,setPractice]=useState<number>();
  const [notice,holder]=message.useMessage();
  const screens=Grid.useBreakpoint();
  const endpoint='/ops/cases/learning-progress';
  const report=useLoad(api,endpoint+(caseId?'?caseId='+caseId:''));
  function changeCase(id?:number){
    setSearch('');setStatus(undefined);setPracticeStatus(undefined);setPractice(undefined);
    void router.replace({pathname:router.pathname,query:{...router.query,caseId:id?String(id):undefined}},undefined,{shallow:true});
  }
  async function exportRows(id:number,practiceFilter?:PracticeStatus) {
    if(exporting)return;
    setExporting(true);
    try {
      const args=new URLSearchParams({caseId:String(id),format:'xlsx',q:search.trim(),status:status||'',practiceStatus:practiceFilter||''});
      await download(api,endpoint+'?'+args,'案例'+id+'-学生学习进度.xlsx');
      notice.success('已导出当前筛选的学生进度');
    }catch(e:any){notice.error(e.message||'导出失败，请重试');}
    finally{setExporting(false);}
  }
  return <section className={s.page} aria-labelledby="case-learning-progress-heading">
    {holder}
    <header className={s.heading}>
      <div>
        <Typography.Title level={2} id="case-learning-progress-heading">学生案例学习看板</Typography.Title>
        <p>按学生所学版本统计阅读进度与独立实训成果。展开学生行可查看各幕进度，时间为北京时间。</p>
      </div>
      <Button icon={<ReloadOutlined />} loading={report.loading} onClick={report.reload}>刷新进度</Button>
    </header>
    <Card className={s.panel}>
      {report.error&&caseId&&<Button onClick={()=>changeCase()}>返回默认案例</Button>}
      <Loaded state={report}>{(data: Report) => {
        if (data.caseId === null) return <Empty description="暂无内置案例" />;
        const practiceOverview=data.overview?.practice;
        const practiceFilter=practiceOverview?practiceStatus:undefined;
        const filtered:Summary[]=filterStudents(data.students,search,status,practiceFilter);
        const totals=data.overview?.reading??{complete:0,learning:0,unstarted:0};
        if(!data.overview)for(const row of data.students)totals[row.status]++;
        const readingRate=data.overview?.readingCompletion??(data.students.length?Math.round(totals.complete*100/data.students.length):null);
        const title=caseDisplay(data.cases.find(item=>item.id===data.caseId)?.name);
        const tableKey=JSON.stringify([data.caseId,search,status,practiceFilter,filtered.length]);
        const empty=data.students.length?'没有符合条件的学生':'暂无启用的学生账号';
        const canReview=data.hasPractice && apiAllowed(user,'cases.read','GET','/ops/cases/'+data.caseId+'/practice/submissions');
        return <>
          <div className={s.toolbar}>
            <Select className={s.caseSelect} aria-label="选择案例" value={data.caseId} showSearch optionFilterProp="label"
              options={data.cases.map(item=>({value:item.id,label:caseDisplay(item.name)}))} onChange={changeCase}/>
            {pageAllowed(user,'cases') && apiAllowed(user,'cases.read','GET','/ops/cases') &&
              <Button onClick={()=>onChange('cases',{caseId:String(data.caseId)})}>查看案例</Button>}
            {canReview&&<Button onClick={()=>setPractice(data.caseId)}>自主实训成果</Button>}
          </div>
          <div className={s.analyticsHeading}>
            <h3>案例阅读统计</h3>
            <span>阅读完成率 {readingRate===null?'—':readingRate+'%'} · {data.students.length} 名学生</span>
          </div>
          <div className={s.totals} role="group" aria-label="按阅读状态筛选学生">
            {(Object.keys(statuses) as Status[]).map(key=><button key={key} type="button" aria-pressed={key===status}
              data-state={key} onClick={()=>setStatus(key===status?undefined:key)}>
              <span>{statuses[key]}</span><strong>{totals[key]} 人</strong>
            </button>)}
          </div>
          {practiceOverview&&<PracticeAnalytics overview={practiceOverview} selected={practiceFilter} onChange={setPracticeStatus}/>}
          <div className={s.filters}>
            <Input allowClear aria-label="搜索学生" maxLength={120} placeholder="搜索姓名或账号" value={search} onChange={event=>setSearch(event.target.value)}/>
            <Select className={s.statusFilter} aria-label="筛选完成状态" value={status} allowClear placeholder="全部状态"
              options={(Object.keys(statuses) as Status[]).map(value=>({value,label:statuses[value]}))} onChange={setStatus}/>
            {practiceOverview&&<Select className={s.statusFilter} aria-label="筛选实训状态" value={practiceFilter} allowClear placeholder="全部实训状态"
              options={practiceKeys.map(value=>({value,label:practiceStatuses[value]}))} onChange={setPracticeStatus}/>}
            <span role="status">{filtered.length} / {data.students.length} 人</span>
            <Button icon={<DownloadOutlined/>} disabled={!filtered.length||report.loading} loading={exporting}
              onClick={()=>void exportRows(data.caseId,practiceFilter)}>导出筛选结果</Button>
          </div>
          {screens.lg===false?<MobileRows key={tableKey} rows={filtered} empty={empty}/>:<Table key={tableKey} rowKey="id" columns={practiceOverview?[...columns.slice(0,2),practiceColumn,...columns.slice(2)]:columns} dataSource={filtered}
            scroll={{x:practiceOverview?1050:880}} pagination={{pageSize:20,hideOnSinglePage:true}}
            expandable={{expandRowByClick:true,expandedRowRender:row=><StudentDetails row={row}/>}}
            locale={{emptyText:empty}}/>}
          {canReview && practice===data.caseId && <Modal title={'自主实训成果 · '+title} open footer={null} width={960} onCancel={()=>{setPractice(undefined);report.reload();}}>
            <PracticeSubmissions api={api} caseId={data.caseId} user={user}/>
          </Modal>}
        </>;
      }}</Loaded>
    </Card>
  </section>;
}
