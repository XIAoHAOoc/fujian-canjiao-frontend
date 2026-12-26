import { useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, Button, Card, Descriptions, Input, Modal, Popconfirm, Space, Switch, Tag, Typography, Upload, message } from 'antd';
import { apiAllowed } from './subsystems';
import { attempt, download, f, Grid, Loaded, opts, stamp, useLoad } from './common';
import s from '../../styles/local-operations.module.css';
export default function Records({ api, user, catalog, revision, refresh, act }: any) {
  const router = useRouter();
  const allCatalog=Array.isArray(catalog)?catalog:[];
  const kind = allCatalog.some(d => d.key === router.query.kind) ? String(router.query.kind) : '';
  const [query, setQuery] = useState(''), [searchText, setSearchText] = useState(''), [categorySearch, setCategorySearch] = useState(''), [archived, setArchived] = useState(false), [selectedDetail, setDetail] = useState<any>(null);
  const [paging, setPaging] = useState({ page: 1, pageSize: 20 });
  const isChemical = kind === 'chemical';
  const resetPage = () => setPaging(current => ({ ...current, page: 1 }));
  const search = (value: string) => { resetPage(); setQuery(value); };
  const filteredCatalog = allCatalog.filter(d => `${d.label} ${d.group}`.includes(categorySearch.trim()));
  const changeRecordQuery = (nextKind:string) => {
    const {record,...query} = router.query;
    router.replace({pathname:router.pathname,query:{...query,kind:nextKind}},undefined,{shallow:true});
  };
  const record = typeof router.query.record==='string' && /^[a-f0-9-]{36}$/i.test(router.query.record) ? router.query.record : '';
  const recordPath = kind && record ? `/ops/records/${record}` : null;
  const linked = useLoad(api, recordPath && apiAllowed(user,'records.read','GET',recordPath) ? recordPath : null, revision);
  const detail = selectedDetail || (linked.data?.kind===kind ? linked.data : null);
  const supplements = detail?.data?._provenance?.supplements;
  const fieldSources = new Map<string, { label: string; url: string }>();
  if (isChemical && Array.isArray(supplements)) {
    for (const source of supplements) {
      if (!Array.isArray(source.fields) || !source.url?.startsWith('https://')) continue;
      for (const key of source.fields) fieldSources.set(key, source);
    }
  }
  const closeDetail = () => { setDetail(null); if (record) changeRecordQuery(kind); };
  const chooseKind = value => { search(''); setSearchText(''); setArchived(false); setDetail(null); changeRecordQuery(value); };
  const listPath = kind ? `/ops/records?kind=${kind}&q=${encodeURIComponent(query)}&archived=${archived}` : null;
  const state = useLoad(api, listPath && isChemical ? `${listPath}&page=${paging.page}&pageSize=${paging.pageSize}` : listPath, revision, { keepPreviousData: false });
  const def = allCatalog.find(d => d.key === kind), teacher = user.role !== 'student';
  const [preview, setPreview] = useState<any>(null), [uploading, setUploading] = useState(false);
  const mayUpload = detail && teacher && !detail.archived && (user.role === 'admin' || detail.ownerId === user.id) && apiAllowed(user, 'records.write', 'POST', `/ops/records/${detail.id}/attachments`);
  const supportsAttachments=['professional-model-result','environmental-law','emergency-plan'].includes(kind);
  const attachmentState = useLoad(api, detail && supportsAttachments ? `/ops/records/${detail.id}/attachments` : null, revision);
  const uploadAttachment = (file:any) => { if(file.size > 25*1024*1024) { message.error('单个文件最大 25 MB'); return false; } const id=detail.id; attempt(async () => { setUploading(true); try { const form = new FormData(); form.append('file', file); await api(`/ops/records/${id}/attachments`, { method:'POST', form }); message.success('原生文件已保存'); attachmentState.reload(); } finally { setUploading(false); } }); return false; };
  const edit = (item?: any) => attempt(async () => {
    const references: any = {};
    await Promise.all([...new Set<string>(def.fields.filter(x => x.target).map(x => x.target))].map(async target => { references[target] = await api(`/ops/records?kind=${target}`); }));
    act(item ? '编辑资料' : `新增${def.label}`, [f('title', '资料标题'), ...def.fields.map(x => ({ ...f(x.key, x.label, x.type === 'reference' ? 'select' : x.type === 'text' ? 'long' : x.type, x.target ? opts(references[x.target], 'id', 'title') : undefined, x.required), help: x.type === 'json' ? '填写有效 JSON；此字段来自原始资料结构。' : undefined })), f('published', '发布给其他账号', 'boolean')], async values => {
      const data = Object.fromEntries(def.fields.map(x => [x.key, x.type === 'json' && values[x.key] ? JSON.parse(values[x.key]) : values[x.key] ?? null]));
      await api(`/ops/records/${item ? item.id : kind}`, { method: item ? 'PUT' : 'POST', body: { title: values.title, published: values.published === true, data, ...(item ? { version: item.version } : {}) } });
    }, item ? { title: item.title, published: item.published, ...Object.fromEntries(Object.entries(item.data).map(([key, value]) => [key, def.fields.find(x => x.key === key)?.type === 'json' && value ? JSON.stringify(value, null, 2) : def.fields.find(x => x.key === key)?.type === 'datetime' && value ? new Date(new Date(String(value)).getTime() - new Date(String(value)).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : value])) } : {});
  });
  const actions = { title: '操作', render: (_, r) => <Space wrap><Button type="link" onClick={() => setDetail(r)}>详情</Button>{teacher && (user.role === 'admin' || r.ownerId === user.id) && <>{!r.archived && <Button type="link" onClick={() => edit(r)}>编辑</Button>}<Popconfirm title={r.archived ? '恢复此资料？' : '归档此资料？正在使用的关联资料和调度资源将受保护。'} onConfirm={() => attempt(async () => { await api(`/ops/records/${r.id}/archive`, { method: 'POST', body: { version: r.version, archived: !r.archived } }); refresh(); })}><Button type="link">{r.archived ? '恢复' : '归档'}</Button></Popconfirm></>}</Space> };
  return <div className={s.catalog}><aside className={s.catalogMenu}><Input aria-label="筛选资料分类" placeholder="查找资料分类" allowClear value={categorySearch} onChange={e => setCategorySearch(e.target.value)} />{!filteredCatalog.length && <Typography.Paragraph style={{ marginTop: 16 }}>没有匹配的分类</Typography.Paragraph>}{[...new Set<string>(filteredCatalog.map(d => d.group))].map(group => <div key={group}><Typography.Paragraph strong style={{ marginTop: 14 }}>{group}</Typography.Paragraph>{filteredCatalog.filter(d => d.group === group).map(d => <Button key={d.key} type={kind === d.key ? 'primary' : 'text'} onClick={() => chooseKind(d.key)}>{d.label}</Button>)}</div>)}</aside><section className={s.stack}>
    {!kind&&<><div className={s.bar}><div><Typography.Title level={3}>环境应急响应教学数据库</Typography.Title><Typography.Paragraph type="secondary" style={{margin:0}}>先选择资料类别，再进入原版对应的资料表。学生默认只读已发布资料，教师和管理员可维护自己的资料。</Typography.Paragraph></div></div><Alert type="info" showIcon message="已补充原系统基础参考资料" description="物质、监测方法、采样容器和教学案例来自原项目或原站采集资料，可按名称或 CAS 搜索。现场监测、设备和组织资料仍需按实际情况补充；原有参考资料应核对来源、单位和适用条件。"/><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:14}}>{[...new Set<string>(allCatalog.map(d=>d.group))].map(group=><Card key={group} size="small" title={group} extra={<Tag>{allCatalog.filter(d=>d.group===group).length} 类</Tag>}><Space direction="vertical" style={{width:'100%'}}>{allCatalog.filter(d=>d.group===group).map(d=><Button key={d.key} type="link" style={{padding:0,textAlign:'left',whiteSpace:'normal',height:'auto'}} onClick={()=>chooseKind(d.key)}>{d.label}</Button>)}</Space></Card>)}</div></>}
    {kind&&<><div className={s.bar}><Typography.Title level={3}>{def?.label}</Typography.Title>{teacher && <Button type="primary" onClick={() => edit()}>新增资料</Button>}</div>
    {recordPath && (linked.error || linked.data && linked.data.kind!==kind || !apiAllowed(user,'records.read','GET',recordPath)) &&
      <Alert type="warning" showIcon message="当前资料无法查阅" description="实验发布时保存的版本仍可在对应实验中查看。"/>}
    <Alert type="info" showIcon message="已收录的原项目参考资料可直接查阅；其他资料可由教师录入或导入。发布后其他账号可查阅，修改权限仍归维护人。" description={kind==='professional-model-result'?(teacher?'教师步骤：新增私有登记 → 填写模型版本、情景、输入输出及适用条件 → 详情上传原文件 → 核验后编辑并发布。模型名称只填 AFTOX、AERMOD、WASP、QUAL2E 或 EFDC 等名称，版本另填。发布后可在教学数据库中查阅和下载。':'学生步骤：打开已发布资料详情 → 核对版本、事故情景及适用范围 → 预览文本或下载原文件 → 结合相应案例写出模型结果与局限。'):''} />
    {isChemical&&<Alert type="info" showIcon message="按名称或 CAS 搜索，横向滚动查看物性与危害字段。空值表示来源未提供，点「详情」可核对资料来源。"/>}
    <Card><Space wrap style={{ marginBottom: 16 }}><Input.Search aria-label="资料搜索" placeholder="按名称、CAS 或资料内容搜索" allowClear value={searchText} onChange={e => { setSearchText(e.target.value); if (!e.target.value) search(''); }} onSearch={search} style={{ width: 240 }} />{teacher && <>归档库 <Switch checked={archived} onChange={value => { resetPage(); setArchived(value); }} checkedChildren="归档" unCheckedChildren="在用" /></>}<Button onClick={() => attempt(() => download(api, `/ops/catalog/${kind}/export`, `${def.label}.xlsx`))}>导出 Excel</Button>{teacher && <><Button onClick={() => attempt(() => download(api, `/ops/catalog/${kind}/export?template=true`, `${def.label}导入模板.xlsx`))}>下载导入模板</Button><Upload showUploadList={false} accept=".xlsx" beforeUpload={file => { attempt(async () => { const form = new FormData(); form.append('file', file); const result = await api(`/ops/catalog/${kind}/import`, { method: 'POST', form }); message.success(`已导入 ${result.imported} 条`); refresh(); }); return false; }}><Button>导入 Excel</Button></Upload></>}</Space>
      <Loaded state={state}>{list => isChemical
        ? <Grid data={list.items} columns={[
            { title: '序号', width: 70, render: (_, __, index) => (list.page - 1) * list.pageSize + index + 1 },
            ...def.fields.map(field => ({
              title: field.label, dataIndex: ['data', field.key], key: field.key,
              width: ['name', 'nameEn', 'synonyms', 'synonymsEn', 'form', 'odour'].includes(field.key) ? 180 : 125,
              ellipsis: true, render: value => value ?? '—',
            })),
            { ...actions, width: 170, fixed: 'right' },
          ]} scroll={{ x: 'max-content' }} pagination={{
            current: list.page, pageSize: list.pageSize, total: list.total,
            showTotal: total => `共 ${total} 条`, showSizeChanger: true, showQuickJumper: true, pageSizeOptions: [10,20,50,100],
            onChange: (page, pageSize) => setPaging({ page: pageSize === paging.pageSize ? page : 1, pageSize }),
          }} />
        : <Grid data={list} columns={[
            { title: '资料标题', dataIndex: 'title' },
            { title: '发布', render: (_, r) => <Tag>{r.published ? '已发布' : '私有'}</Tag> },
            { title: '版本', dataIndex: 'version' },
            { title: '更新时间', render: (_, r) => stamp(r.updatedAt) },
            actions,
          ]} />
      }</Loaded>
    </Card><Modal open={!!detail} title={detail?.title} footer={null} width={800} onCancel={closeDetail}>{detail?.data?._provenance&&<Alert style={{marginBottom:16}} type="info" showIcon message={`资料来源：${detail.data._provenance.source}`} description={<>{String(detail.data._provenance.origin||'').startsWith('https://')?<a href={detail.data._provenance.origin} target="_blank" rel="noopener noreferrer">查看来源页面</a>:detail.data._provenance.origin} · 采集时间：{detail.data._provenance.retrievedAt}<br/>{detail.data._provenance.note}</>}/>}<Descriptions bordered column={1}><Descriptions.Item label="记录版本">v{detail?.version}</Descriptions.Item><Descriptions.Item label="资料编号"><Typography.Text copyable>{detail?.id}</Typography.Text></Descriptions.Item>{def?.fields.map(field => {
    const value = detail?.data[field.key];
    const source = fieldSources.get(field.key);
    const display = value == null ? '—' : typeof value === 'object' ? JSON.stringify(value) : typeof value === 'boolean' ? (value ? '是' : '否') : String(value);
    return <Descriptions.Item key={field.key} label={field.label}>
      {source ? <Space wrap><span>{display}</span><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a></Space> : display}
    </Descriptions.Item>;
  })}</Descriptions>{supportsAttachments&&<Card title={kind==='professional-model-result'?'原生输入/输出和结果图':'原站资料附件'} style={{marginTop:16}}><Typography.Paragraph type="secondary">原站已提供的文件可下载；教师也可上传相关资料（单个最大 25 MB）。下载与文本预览会校验文件完整性。发布后其他账号可读取。</Typography.Paragraph>{mayUpload&&<Upload disabled={uploading} showUploadList={false} accept=".inp,.out,.dat,.txt,.csv,.json,.geojson,.xlsx,.doc,.docx,.pdf,.png,.jpg,.jpeg,.zip,.kml,.sfc,.pfl,.plt,.nc,.ncf,.log" beforeUpload={uploadAttachment}><Button loading={uploading}>上传资料文件</Button></Upload>}<Loaded state={attachmentState}>{(files:any[])=>files.length?<Grid size="small" data={files} pagination={false} columns={[{title:'文件名',dataIndex:'filename'},{title:'大小',render:(_:any,r:any)=>`${r.bytes} bytes`},{title:'SHA-256',render:(_:any,r:any)=><Typography.Text copyable style={{fontSize:12,wordBreak:'break-all'}}>{r.sha256}</Typography.Text>},{title:'操作',render:(_:any,r:any)=><Space wrap><Button type="link" onClick={()=>attempt(async()=>setPreview(await api(`/ops/records/${detail.id}/attachments/${r.id}/preview`)))}>文本预览</Button><Button type="link" onClick={()=>attempt(()=>download(api,`/ops/records/${detail.id}/attachments/${r.id}/download`,r.filename))}>下载</Button>{mayUpload&&apiAllowed(user,'records.write','DELETE',`/ops/records/${detail.id}/attachments/${r.id}`)&&<Popconfirm title="移除此附件？发布中的学生将无法继续下载。" onConfirm={()=>attempt(async()=>{await api(`/ops/records/${detail.id}/attachments/${r.id}`,{method:'DELETE'});attachmentState.reload();})}><Button type="link" danger>移除</Button></Popconfirm>}</Space>}]}/>:<Typography.Paragraph>尚未上传文件</Typography.Paragraph>}</Loaded></Card>}</Modal></>}
  </section><Modal open={!!preview} title={preview?.filename} footer={null} width={900} onCancel={()=>setPreview(null)}><Alert type="info" showIcon message={`文本预览 · ${preview?.encoding || ''}${preview?.truncated ? ' · 仅显示前 128 KiB，请下载完整文件' : ''}`} /><pre style={{maxHeight:'60vh',overflow:'auto',whiteSpace:'pre-wrap',overflowWrap:'anywhere',padding:12}}>{preview?.text}</pre></Modal></div>;
}
