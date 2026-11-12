import { useState } from 'react';
import { Alert, Button, Card, Modal, Popconfirm, Space, Tabs, Tag, Typography, Upload, message } from 'antd';
import { attempt, download, f, Grid, Loaded, names, stamp, useLoad } from './common';
import { apiAllowed } from './subsystems';
import ReportAttachments from './report-attachments';
import s from '../../styles/local-operations.module.css';
export default function Reports({ api, e, user, act, revision, refresh, view = 'reports', track, voyage }: any) {
  const ship = view === 'ship-analysis', monitoring = view === 'monitor-reports';
  const [archive,setArchive] = useState(false), [detailId,setDetailId] = useState<string>();
  const archived = ship && archive;
  const query = new URLSearchParams({...(archived&&{archived:'true'}),...(voyage&&{voyageId:voyage.id})});
  const reports = useLoad(api, `/ops/events/${e.id}/reports?${query}`, revision);
  const files = useLoad(api, `/ops/attachments?eventId=${e.id}`, revision);
  const detail = reports.data?.find(report=>report.id===detailId);
  const writable = e.stage !== 'closed' && apiAllowed(user,'reports.write'), operator = e.canManage || e.members.some(m => m.user_id === user.id && m.role === 'operator');
  const canEdit = (report:any) => writable && operator && report.author_id===user.id && ['draft','returned'].includes(report.status);
  const permitted=(method,path)=>apiAllowed(user,'reports.'+(method==='GET'?'read':'write'),method,path);
  const canCreate=permitted('POST',`/ops/events/${e.id}/reports`)&&(ship?apiAllowed(user,'monitoring.read','GET',voyage?`/ops/events/${e.id}/mobile-tracks/voyages/${voyage.id}`:`/ops/events/${e.id}/mobile-tracks`):permitted('GET',`/ops/events/${e.id}/report-context`));
  const heading = ship ? '走航分析报告' : monitoring ? '应急监测报告' : '事件报告';
  const reportFilter = (r: any) => ship ? r.kind === 'ship-analysis' : monitoring ? r.kind === 'monitoring' : !['monitoring','ship-analysis'].includes(r.kind);
  const archiveReport = (report:any) => attempt(async ()=>{
    await api(`/ops/reports/${report.id}/archive`, {method:'POST',body:{archived:!archived,version:report.version}});
    refresh();
    message.success(archived?'报告已恢复':'报告已移入回收站');
  });
  const createShipReport = () => {
    const latest = new Date(voyage ? voyage.lastSampleAt : track.samples.at(-1).measured_at);
    const localTime = new Date(latest.getTime() - latest.getTimezoneOffset() * 60000).toISOString().slice(0,16);
    act('编制走航分析报告', [
      f('title','监测报告名称'), f('time','本次监测时间','datetime'), f('period','监测期数','integer'),
      f('overview','事件基本情况','long'), f('work','监测工作情况与趋势分析','long'), f('suggestions','经验、不足与建议','long')
    ], ({title,time,period,overview,work,suggestions}) => {
      if (!Number.isInteger(period) || period < 1) throw new Error('监测期数须为正整数');
      const timestamp = new Date(time);
      if (!Number.isFinite(timestamp.getTime())) throw new Error('请填写有效的本次监测时间');
      return api(`/ops/events/${e.id}/reports`, {method:'POST',body:{
        title, kind:'ship-analysis', track:voyage ? {voyageId:voyage.id} : {pointId:track.pointId,source:track.source},
        sections:[
          {heading:'本次监测时间与期数', content:`${timestamp.toISOString()}（UTC）\n第 ${period} 期`},
          {heading:'事件基本情况', content:overview},
          {heading:'监测工作情况与趋势分析', content:work},
          {heading:'经验、不足与建议', content:suggestions}
        ]
      }});
    }, {title:`${e.name} · ${voyage?`${voyage.vesselNumber} · `:''}走航分析报告`.slice(0,200), time:localTime, overview:e.description});
  };
  const editor = (item?: any) => attempt(async () => {
    const context = item ? null : await api(`/ops/events/${e.id}/report-context`);
    const sections = item ? item.sections.filter(section => item.kind !== 'ship-analysis' || section.heading !== '走航质控数据快照') : [
      { heading: '事件基本情况', content: `${context.event.name}\n发生时间：${stamp(context.event.occurred_at)}\n地点：${context.event.location}\n${context.event.description}` },
      { heading: '处置任务记录', content: context.tasks.length ? context.tasks.map(t => `${t.title}：${names[t.status]}\n完成依据：${t.evidence || '尚未提交'}\n审核意见：${t.review_note || '尚未审核'}`).join('\n\n') : '截至编制时尚无处置任务记录。' },
      { heading: '质控通过的监测数据', content: context.monitoring.length ? context.monitoring.map(p => `${p.name} / ${p.parameter_name}：${p.samples}次；最小${p.minimum}，最大${p.maximum}，均值${p.mean} ${p.unit}`).join('\n') : '截至编制时尚无质控通过的监测数据。' }
    ];
    act(item ? '编辑报告' : '编制事件报告', [f('title', '报告标题'), ...(!item ? [f('kind', '报告类型', 'select', ['investigation', 'rapid', 'monitoring', 'event', 'summary', 'improvement'].map(value => ({ value, label: value === 'monitoring' ? '监测报告' : names[value] })))] : []), f('sections', '报告章节（根据实际情况补充分析、结论和依据）', 'sections')], v => api(item ? `/ops/reports/${item.id}` : `/ops/events/${e.id}/reports`, { method: item ? 'PUT' : 'POST', body: { ...v, ...(item ? { version: item.version } : {}) } }), { title: item?.title || `${e.name}报告`, kind: item?.kind || (view === 'monitor-reports' ? 'monitoring' : 'event'), sections });
  });
const reportActions = (report:any) => {
    if (archived) return canEdit(report) && permitted('POST',`/ops/reports/${report.id}/archive`) &&
      <Button type="link" onClick={()=>archiveReport(report)}>恢复报告</Button>;
    const safeName = report.title.replace(/[\\/:*?"<>|]/g, '_');
    return <Space wrap>
      <Button type="link" onClick={()=>setDetailId(report.id)}>{ship ? '查看与附件' : '查看'}</Button>
      {permitted('GET',`/ops/reports/${report.id}/export`)&&<Button type="link" onClick={()=>attempt(()=>download(api,`/ops/reports/${report.id}/export`,safeName+'.html'))}>导出 HTML</Button>}
      {permitted('GET',`/ops/reports/${report.id}/export.docx`)&&<Button type="link" onClick={()=>attempt(()=>download(api,`/ops/reports/${report.id}/export.docx`,safeName+'.docx'))}>导出 Word</Button>}
      {canEdit(report) && permitted('PUT',`/ops/reports/${report.id}`) && <Button type="link" onClick={()=>editor(report)}>编辑</Button>}
      {canEdit(report) && permitted('POST',`/ops/reports/${report.id}/status`) && report.status==='draft' && <Button type="link" onClick={()=>
        act('提交报告审核',[],()=>api(`/ops/reports/${report.id}/status`,{method:'POST',body:{version:report.version,status:'submitted'}}))
      }>提交审核</Button>}
      {writable && permitted('POST',`/ops/reports/${report.id}/status`) && e.canManage && report.status==='submitted' && <Button type="link" onClick={()=>act('审核报告',[
        f('status','审核结果','select',[{value:'approved',label:'通过并锁定报告'},{value:'returned',label:'退回作者修改'}]),
        f('reason','审核意见','long')
      ],values=>api(`/ops/reports/${report.id}/status`,{method:'POST',body:{...values,version:report.version}}))}>审核</Button>}
      {ship && canEdit(report) && permitted('POST',`/ops/reports/${report.id}/archive`) && <Popconfirm title="移入回收站？报告和附件可以一并恢复。" onConfirm={()=>archiveReport(report)}>
        <Button type="link" danger>删除草稿</Button>
      </Popconfirm>}
    </Space>;
  };
  const eventFiles = <Card title="文件与现场记录" extra={operator && writable && permitted('POST','/ops/attachments') &&
    <Upload showUploadList={false} accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.json,.geojson,.csv,.txt,.mp4,.webm" beforeUpload={file=>{
      attempt(async ()=>{
        const form = new FormData();
        form.append('eventId', e.id);
        form.append('file', file);
        await api('/ops/attachments', {method:'POST',form});
        refresh();
        message.success('附件已保存');
      });
      return false;
    }}><Button>上传事件附件（≤25MB）</Button></Upload>}>
    <Loaded state={files}>{list=><Grid data={list} expandable={{
      expandedRowRender:a=><Typography.Text code>附件编号：{a.id}。SHA-256：{a.sha256}</Typography.Text>
    }} columns={[
      {title:'文件',dataIndex:'filename'}, {title:'大小',render:(_,a)=>`${(Number(a.bytes)/1024).toFixed(1)} KB`},
      {title:'上传时间',render:(_,a)=>stamp(a.created_at)}, {title:'操作',render:(_,a)=><Space>
        {permitted('GET',`/ops/attachments/${a.id}/download`)&&<Button type="link" onClick={()=>attempt(()=>download(api,`/ops/attachments/${a.id}/download`,a.filename))}>下载</Button>}
        {writable && permitted('POST',`/ops/attachments/${a.id}/archive`) && (user.role==='admin' || a.owner_id===user.id) && <Popconfirm title="归档此附件？原文件会保留在本地数据目录。"
          onConfirm={()=>attempt(async ()=>{await api(`/ops/attachments/${a.id}/archive`,{method:'POST'});refresh();})}>
          <Button type="link">归档</Button>
        </Popconfirm>}
      </Space>}
    ]}/>}</Loaded>
  </Card>;
  return <div className={s.stack}>
    <div className={s.bar}>
      <Typography.Title level={3}>{heading}{archived?' · 回收站':''}</Typography.Title>
      <Space wrap>
        {ship && <Button onClick={()=>{setDetailId(undefined);setArchive(!archive);}}>{archived?'返回报告列表':'查看回收站'}</Button>}
        {!archived && operator && writable && canCreate && (!ship || track || voyage?.sampleCount) &&
          <Button type="primary" onClick={()=>ship?createShipReport():editor()}>编制报告</Button>}
      </Space>
    </div>
    <Alert type="info" showIcon message={ship ?
      (archived ? '可恢复本人删除的走航报告。'
        : track || voyage?.sampleCount ? '先保存报告，再点“查看与附件”上传采样证据。核对后提交教师审核。'
        : '可查阅当前事件的走航分析报告。要新建报告，请先从列表选择一条轨迹。')
      : '新报告可带入当前事件、任务和质控通过的数据快照。补充事实分析与结论后可提交审核。'}/>
    <Tabs items={[
      {key:'reports',label:archived?'已删除的报告':heading,children:<Card><Loaded state={reports}>{list=>
        <Grid data={list.filter(reportFilter)} columns={[
          {title:'标题',dataIndex:'title'},
          {title:'类型',render:(_,r)=>r.kind==='ship-analysis'?'走航分析报告':r.kind==='monitoring'?'监测报告':names[r.kind]},
          {title:'作者',dataIndex:'authorName'}, {title:'状态',render:(_,r)=><Tag>{archived?'已删除':names[r.status]}</Tag>},
          {title:'版本',dataIndex:'version'}, {title:'操作',render:(_,r)=>reportActions(r)}
        ]}/>
      }</Loaded></Card>},
      ...(!archived ? [{key:'files',label:'事件附件',children:eventFiles}] : [])
    ]}/>
    <Modal open={!!detail} title={detail?.title} footer={null} onCancel={()=>setDetailId(undefined)} width={850}>
      {detail && <>
        <p>{names[detail.status]} · 版本 {detail.version} · 作者 {detail.authorName}</p>
        {detail.kind==='ship-analysis' && permitted('GET',`/ops/reports/${detail.id}/attachments`) && <ReportAttachments key={detail.id} api={api} reportId={detail.id} reportVersion={detail.version} user={user} editable={canEdit(detail)} refresh={refresh}/>}
        {detail.sections.map((section,i)=><section key={i}>
          <Typography.Title level={4}>{section.heading}</Typography.Title>
          <Typography.Paragraph style={{whiteSpace:'pre-wrap'}}>{section.content}</Typography.Paragraph>
        </section>)}
        <p>审核意见：{detail.review_note || '尚未审核'}</p>
      </>}
    </Modal>
  </div>;
}

