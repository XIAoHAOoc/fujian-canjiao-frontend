import { useState } from 'react';
import { Alert, Button, Card, Input, Select, Space, Table } from 'antd';
import s from '../../styles/manual-workspace.module.css';
const { trackingSummary, laboratoryResultDisplay, statisticsNote, statisticNumber, sewageStandardUrl,
  componentTotalsNote, componentContribution, dischargeNote, dischargeStandardUrl, dischargeGroupText, dischargeEntryText } = require('../../../local/tracking-summary.cjs');

export function LaboratoryAssessment({ result }: { result: any }) {
  const { assessmentText, upperLimitText } = laboratoryResultDisplay(result);
  return assessmentText ? <Alert type="info" showIcon message={`${assessmentText} · 评价上限 ${upperLimitText}`}
    description="超标倍数 = 测定值 ÷ 评价上限 − 1。" /> : null;
}

export function LaboratoryStarter({ sampling, results = [], disabled, onChange }: {
  sampling: any; results: any[]; disabled: boolean; onChange: (patch: any) => void;
}) {
  const [selected, setSelected] = useState<string>();
  const [feedback, setFeedback] = useState('');
  const { pending } = trackingSummary({ sampling, laboratory: { results } });
  const candidates = pending.map(sample => ({
    value: JSON.stringify([sample.sampleId, sample.project]),
    label: `${sample.sampleId} · ${sample.project} · ${sample.point}`,
    sample
  }));
  const append = () => {
    const sample = candidates.find(row => row.value === selected)?.sample;
    if (!sample || disabled || results.length >= 100) return;
    onChange({ results: [...results, { sampleId: sample.sampleId, project: sample.project }] });
    setSelected(undefined); setFeedback('样品编号和项目已填入结果表，请补齐分析方法、结果及质控记录。');
  };
  return <Card size="small" title="从采样记录开始分析" style={{ marginBottom: 16 }}>
    <Space wrap>
      <Select aria-label="待分析样品与项目" showSearch optionFilterProp="label" value={selected} disabled={disabled}
        style={{ minWidth: 280, maxWidth: '100%' }} placeholder={candidates.length ? '选择样品编号和项目' : '已采样项目均已建立结果行'}
        options={candidates} onChange={setSelected} />
      <Button disabled={disabled || !candidates.some(row => row.value === selected) || results.length >= 100} onClick={append}>填入实验室结果表</Button>
    </Space>
    {feedback && <Alert style={{ marginTop: 12 }} type="info" message={feedback} />}
  </Card>;
}

export function TrackingStatistics({ statistics, preview = false }: { statistics: any; preview?: boolean }) {
  const { groups, issues } = statistics;
  if (!preview && !groups.length && !issues.length) return null;
  return <Card size="small" title={preview ? '样本均值预览' : '监测样本均值与计算明细'} style={{ marginBlock: 16 }}>
    <p>{statisticsNote} <a href={sewageStandardUrl} target="_blank" rel="noreferrer">查阅污水监测技术规范</a></p>
    {preview && <p>在结果行选择「有效样品统计规则」。请先核对质控，在数据处理说明中写明纳入理由。空白和平行质控样请留空。</p>}
    {!!issues.length && <Alert type="warning" showIcon message="以下已选样品暂无法参与统计"
      description={<ul>{issues.map((issue, index) => <li key={index}>{issue.sampleId || '待填编号'} · {issue.project || '待填项目'} · {issue.message}</li>)}</ul>} />}
    {groups.length ? <Table<any> rowKey="key" size="small" scroll={{ x: 700 }} dataSource={groups}
      pagination={{ pageSize: 8, hideOnSinglePage: true }} columns={[
        { title: '采样日期与点位', render: (_, group) => <>{group.date}<br />{group.point}</> },
        { title: '项目与方法', render: (_, group) => <>{group.project}<br />{group.method}</> },
        { title: '规则', dataIndex: 'mode' },
        { title: '样本均值', render: (_, group) => `${statisticNumber(group.mean)} ${group.unit}` },
        { title: '参与计算', render: (_, group) => <details>
          <summary>{group.entries.length} 个样品，{group.substitutedCount} 个按半检出限代入</summary>
          <ul>{group.entries.map((entry, index) => <li key={index}>{entry.sampleId} · {statisticNumber(entry.value)} {group.unit}
            {entry.substituted ? `（检出限 ${entry.limit} ${group.unit} × ½）` : '（原定量值）'}</li>)}</ul>
        </details> }
      ]} /> : <p>暂无可参与统计的样品。</p>}
  </Card>;
}

type ComponentGroup = { sampleId?: string; name?: string; basis?: string; projects?: { project: string }[] };

export function ComponentTotalsEditor({ value = [], onChange, waterSamples = [], disabled }: {
  value?: ComponentGroup[]; onChange?: (rows: ComponentGroup[]) => void; waterSamples?: any[]; disabled: boolean;
}) {
  const sampleOptions = [...new Map(waterSamples.map(sample => [sample.sampleId, {
    value: sample.sampleId, label: `${sample.sampleId} · ${sample.point}`
  }])).values()];
  const update = (index, patch) => onChange?.(value.map((row, position) => position === index ? { ...row, ...patch } : row));
  return <div>
    <p>选择同一个污水样品，填写本课采用的完整分项清单与质控依据。先在上方录入各分项的实验室结果。</p>
    {!sampleOptions.length && <p>当前暂无水质采样记录。</p>}
    <Space direction="vertical" style={{ width: '100%' }}>
      {value.map((row, index) => {
        const suffix = `第 ${index + 1} 组`;
        const projects = [...new Set<string>(waterSamples.filter(sample => sample.sampleId === row.sampleId).map(sample => sample.project))];
        const selected = (row.projects || []).map(entry => entry.project);
        return <Card size="small" key={index} title={suffix} extra={!disabled &&
          <Button danger size="small" onClick={() => onChange?.(value.filter((_, position) => position !== index))}>删除此组</Button>}>
          <div className={s.fieldGrid}>
            <div><div className={s.rowLabel}>污水样品编号</div>
              <Select aria-label={`污水样品编号 ${suffix}`} style={{ width: '100%' }} showSearch optionFilterProp="label" options={sampleOptions}
                value={row.sampleId} disabled={disabled} onChange={sampleId => update(index, { sampleId, projects: [] })} /></div>
            <div><div className={s.rowLabel}>污染物类别</div>
              <Input aria-label={`污染物类别 ${suffix}`} maxLength={100} value={row.name} disabled={disabled}
                onChange={event => update(index, { name: event.target.value })} /></div>
            <div className={s.wide}><div className={s.rowLabel}>完整分项清单</div>
              <Select aria-label={`完整分项清单 ${suffix}`} style={{ width: '100%' }} mode="multiple" optionFilterProp="label"
                options={projects.map(project => ({ value: project, label: project, disabled: selected.length >= 30 && !selected.includes(project) }))}
                disabled={disabled || !row.sampleId} value={selected}
                onChange={items => update(index, { projects: items.map(project => ({ project })) })} /></div>
            <div className={s.wide}><div className={s.rowLabel}>分项范围和质控确认依据</div>
              <Input.TextArea aria-label={`分项范围和质控确认依据 ${suffix}`} rows={2} maxLength={2000} value={row.basis}
                disabled={disabled} onChange={event => update(index, { basis: event.target.value })} /></div>
          </div>
        </Card>;
      })}
      {!disabled && <Button type="dashed" disabled={!sampleOptions.length || value.length >= 20}
        onClick={() => onChange?.([...value, {}])}>添加分项汇总组</Button>}
    </Space>
  </div>;
}

export function ComponentTotalsSummary({ totals, preview = false }: { totals: any; preview?: boolean }) {
  if (!totals.groups.length && !totals.issues.length) return null;
  return <Card size="small" title={preview ? '分项汇总预览' : '污水污染物分项汇总'} style={{ marginBlock: 16 }}>
    <p>{componentTotalsNote} <a href={sewageStandardUrl} target="_blank" rel="noreferrer">查阅污水监测技术规范</a></p>
    {!!totals.issues.length && <Alert type="warning" showIcon message="以下汇总组暂无法计算" description={
      <ul>{totals.issues.map(issue => <li key={issue.index}>第 {issue.index + 1} 组 · {issue.message}</li>)}</ul>
    } />}
    {totals.groups.map(group => <Card key={group.index} size="small" title={`${group.sampleId} · ${group.name}`} style={{ marginTop: 12 }}>
      <p>{group.point} · {group.sampleTime}</p>
      <p><b>合计结果 {group.resultText}</b></p>
      <p>分项范围和质控依据 {group.basis}</p>
      <Table rowKey="project" size="small" scroll={{ x: 560 }} pagination={false} dataSource={group.entries} columns={[
        { title: '分项及方法', render: (_, entry: any) => <>{entry.project}<br />{entry.method}</> },
        { title: '原结果', dataIndex: 'resultText' },
        { title: '方法检出限', dataIndex: 'detectionText' },
        { title: '计入合计', render: (_, entry: any) => componentContribution(entry) }
      ]} />
    </Card>)}
  </Card>;
}

export function DischargeSummary({ discharge }: { discharge: any }) {
  if (!discharge.groups.length && !discharge.issues.length) return null;
  return <Card size="small" title="污水排放量与水量加权浓度" style={{ marginBlock: 16 }}>
    <p>{dischargeNote} <a href={dischargeStandardUrl} target="_blank" rel="noreferrer">查阅排放总量监测技术规范</a></p>
    {!!discharge.issues.length && <Alert type="warning" showIcon message="请核对试算时段" description={
      <ul>{discharge.issues.map(issue => <li key={issue.index}>第 {issue.index + 1} 行 · {issue.message}</li>)}</ul>
    } />}
    {discharge.groups.map(group => <Card key={group.key} size="small" title={`${group.point} · ${group.project} · ${group.method}`} style={{ marginTop: 12 }}>
      <p><b>{dischargeGroupText(group)}</b></p>
      <Table<any> rowKey="index" size="small" scroll={{ x: 720 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} dataSource={group.entries} columns={[
        { title: '样品与时段', render: (_, entry) => <>{entry.sampleId}<br />{entry.start} 至 {entry.end}</> },
        { title: '原结果及检出限', render: (_, entry) => <>{entry.resultText}<br />检出限 {entry.detectionText}</> },
        { title: '排水体积及依据', render: (_, entry) => <>{entry.volume} m³<br />{entry.basis}</> },
        { title: '试算明细', render: (_, entry) => dischargeEntryText(entry) }
      ]} />
    </Card>)}
  </Card>;
}

export function TrackingReportSummary({ data, work, editable, disabled, onChange }: {
  data: any; work?: string; editable: boolean; disabled: boolean; onChange: (patch: any) => void;
}) {
  const { rows, pending, work: summary, statistics, componentTotals, discharge } = trackingSummary(data);
  const display = value => value == null || value === '' ? '待填写' : String(value);
  return <Card title="本期已保存的采样与分析结果" style={{ marginBottom: 16 }}>
    <p>{summary}</p>
    {!!pending.length && <Alert type="warning" showIcon message="仍有样品项目尚未填写实验室结果"
      description={pending.map(row => `${row.sampleId} · ${row.project}`).join('、')} />}
    <Table<any> rowKey="key" size="small" scroll={{ x: 900 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} dataSource={rows} columns={[
      { title: '样品编号', dataIndex: 'sampleId' }, { title: '介质', dataIndex: 'medium', render: display },
      { title: '采样点', dataIndex: 'point', render: display }, { title: '采样时间', dataIndex: 'sampleTime', render: display },
      { title: '监测项目', dataIndex: 'project' }, { title: '分析方法', dataIndex: 'method', render: display },
      { title: '结果', dataIndex: 'resultText', render: display },
      { title: '检出限', dataIndex: 'detectionText', render: value => value || '—' },
      { title: '上限比较', render: (_, row) => row.assessmentText ? <>{row.assessmentText}<br />上限 {row.upperLimitText}<br />{row.standard}</> : '—' },
      { title: '质控记录', dataIndex: 'quality', render: display }
    ]} />
    <TrackingStatistics statistics={statistics} />
    <ComponentTotalsSummary totals={componentTotals} />
    <DischargeSummary discharge={discharge} />
    {editable && <Button disabled={disabled || (work || '').includes(summary)} onClick={() => onChange({ work: [work?.trim(), summary].filter(Boolean).join('\n') })}>
      将已保存工作量填入报告
    </Button>}
  </Card>;
}
