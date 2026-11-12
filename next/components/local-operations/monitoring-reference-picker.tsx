import { useState } from 'react';
import { Alert, Button, Card, Select } from 'antd';
import s from '../../styles/manual-workspace.module.css';

const { reference, methodsForProject, containersForProject, addReferenceRows } = require('../../../local/monitoring-reference.cjs');
const projectOptions = reference.projects.map(row => ({
  value: row.id,
  label: `${row.pollutant} · ${row.project}${row.cas ? ` · ${row.cas}` : ''}`
}));
const samplingOptions = [...new Set<string>(reference.containers.map(row => row.project))].map(value => ({ value, label: value }));

type Mode = 'projects' | 'methods' | 'containers';
type Row = Record<string, unknown>;

export default function MonitoringReferencePicker({ mode, rows, media, pollutantRoles, savedProjects, onChange, disabled }: {
  mode: Mode; rows: Row[]; media: string[]; pollutantRoles?: string[]; savedProjects: string[]; onChange: (rows: Row[]) => void; disabled: boolean;
}) {
  const [medium, setMedium] = useState<string>();
  const [projectIds, setProjectIds] = useState<number[]>([]);
  const [companionIds, setCompanionIds] = useState<number[]>([]);
  const [project, setProject] = useState<string>();
  const [entryId, setEntryId] = useState<number>();
  const [feedback, setFeedback] = useState('');

  const modeLabel = mode === 'projects' ? '监测项目' : mode === 'methods' ? '监测方法' : '采样容器';
  const methodOptions = savedProjects.map(value => ({ value, label: `${value} · ${methodsForProject(value).length} 项原站方法` }));
  const candidates = mode === 'methods' ? methodsForProject(project) : containersForProject(project);
  const entries = candidates.map(row => ({ value: row.id, label: mode === 'methods' ? row.method : row.container }));
  const [mainRole, companionRole] = pollutantRoles || [];
  const categorized = !!mainRole && !!companionRole;
  const canApply = mode === 'projects' ? !!medium && (projectIds.length > 0 || categorized && companionIds.length > 0) : entries.some(row => row.value === entryId);

  const apply = () => {
    if (!canApply || disabled) return;
    let selected: Row[];
    if (mode === 'projects') {
      const selectRows = (ids, role?) => reference.projects.filter(row => ids.includes(row.id))
        .map(row => ({ medium, pollutant: row.pollutant, project: row.project, ...(role ? { role } : {}) }));
      selected = selectRows(projectIds, mainRole);
      if (categorized) selected.push(...selectRows(companionIds, companionRole));
    } else {
      const row = candidates.find(item => item.id === entryId);
      selected = mode === 'methods'
        ? [{ project, method: row.method, reference: `${reference.source}（方法条目 ${row.id}）` }]
        : [{ project, container: row.container }];
    }
    const keyFields = mode === 'projects' ? ['medium', 'pollutant', 'project', ...(categorized ? ['role'] : [])] : ['project'];
    const merged = addReferenceRows(rows, selected, keyFields, mode === 'projects' ? undefined : mode === 'methods' ? 'method' : 'container');
    if (merged.overflow) { setFeedback('表格最多保留 100 行，请先整理现有行。'); return; }
    if (!merged.changed) { setFeedback('对应行已存在，已保留原有内容。'); return; }
    onChange(merged.rows);
    if (mode === 'projects') { setProjectIds([]); setCompanionIds([]); }
    setFeedback(`已将 ${merged.changed} 行填入当前表格。补齐其他字段后保存草稿。`);
  };

  return <Card size="small" title={`从原站资料选择${modeLabel}`} style={{ marginBottom: 16 }}>
    <p>{mode === 'projects'
      ? categorized
        ? '每次选一个环境对象，再分别选择主要和伴生污染物的项目。可只填其中一类。填入表格后，还可修改分类或手工添加。'
        : '先选择现场环境对象，再按污染物、项目或 CAS 检索并勾选。'
      : mode === 'methods'
        ? '按上一步已保存的项目匹配方法。填写后请复核采用的标准、介质与适用条件。'
        : '按原站项目名称匹配采样容器。原始缩写保留在结果中，保存条件和现场物资需另行核对。'}</p>
    <div className={s.fieldGrid} style={mode === 'projects' && categorized ? { rowGap: 12 } : undefined}>
      {mode === 'projects' ? <>
        <div className={categorized ? s.wide : undefined}>
          {categorized && <span className={s.rowLabel}>环境对象</span>}
          <Select style={{ width: '100%' }} aria-label="候选项目环境对象" placeholder="选择环境对象" value={medium} disabled={disabled}
            options={media.map(value => ({ value, label: value }))} onChange={value => { setMedium(value); setFeedback(''); }} />
        </div>
        <div>
          {categorized && <span className={s.rowLabel}>{mainRole}监测项目</span>}
          <Select style={{ width: '100%' }} mode="multiple" aria-label={categorized ? `${mainRole}监测项目` : '原站污染物与监测项目'} placeholder="搜索污染物、项目或 CAS" optionFilterProp="label"
            options={projectOptions} value={projectIds} disabled={disabled} onChange={value => { setProjectIds(value); setFeedback(''); }} />
        </div>
        {categorized && <div>
          <span className={s.rowLabel}>{companionRole}监测项目</span>
          <Select style={{ width: '100%' }} mode="multiple" aria-label={`${companionRole}监测项目`} placeholder="搜索污染物、项目或 CAS" optionFilterProp="label"
            options={projectOptions} value={companionIds} disabled={disabled} onChange={value => { setCompanionIds(value); setFeedback(''); }} />
        </div>}
      </> : <>
        <Select showSearch aria-label={`查询${modeLabel}的监测项目`} placeholder="选择或搜索监测项目" optionFilterProp="label"
          options={mode === 'methods' ? methodOptions : samplingOptions} value={project} disabled={disabled}
          onChange={value => { setProject(value); setEntryId(undefined); setFeedback(''); }} />
        <Select showSearch aria-label={`原站${modeLabel}候选`} placeholder={project ? (entries.length ? `选择${modeLabel}` : '原站未收录，仍可手工填写') : '先选择监测项目'}
          optionFilterProp="label" options={entries} value={entryId} disabled={disabled || !entries.length}
          onChange={value => { setEntryId(value); setFeedback(''); }} />
      </>}
    </div>
    <Button style={{ marginTop: 12 }} disabled={disabled || !canApply} onClick={apply}>填入{modeLabel}表格</Button>
    {feedback && <Alert style={{ marginTop: 10 }} type="info" message={feedback} />}
  </Card>;
}
