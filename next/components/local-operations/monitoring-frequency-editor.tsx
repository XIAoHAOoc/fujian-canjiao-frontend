import { useState } from 'react';
import { Alert, Button, Input, InputNumber, Popconfirm, Segmented, Select, Space, Tag } from 'antd';
import s from '../../styles/manual-workspace.module.css';

const { monitoringPhases, coreMonitoringMedia, frequencyPresets } = require('../../../local/monitoring-plan.cjs');
const observations = [
  { key: 'pollutants', label: '污染物类型及性质' }, { key: 'treatment', label: '现场污染处理情况' },
  { key: 'sensitive', label: '周边敏感点情况' }, { key: 'degree', label: '污染程度研判' },
  { key: 'situation', label: '事故态势研判' }
] as const;
type Frequency = { medium: string; decision?: string; minutes?: number; basis?: string };
type Stage = { phase: string; frequencies?: Frequency[] } & Partial<Record<typeof observations[number]['key'], string>>;

export default function MonitoringFrequencyEditor({ phase, stages = [], pointMedia, disabled, readOnly, onChange }: {
  phase?: string; stages?: Stage[]; pointMedia: string[]; disabled: boolean; readOnly: boolean;
  onChange: (patch: { phase?: string; stages?: Stage[] }) => void;
}) {
  const [editingPhase, setEditingPhase] = useState(phase || monitoringPhases[0]);
  const savedStage = stages.find(stage => stage.phase === editingPhase);
  const stage: Stage = savedStage || { phase: editingPhase };
  const rows = stage.frequencies || [];
  const media = [...new Set<string>([...coreMonitoringMedia, ...pointMedia, ...rows.map(row => row.medium)])];
  const write = (patch: Partial<Stage>) => {
    const replacement = { ...stage, ...patch };
    const next = stages.filter(row => row.phase !== stage.phase).concat(replacement);
    onChange({ stages: monitoringPhases.map(key => next.find(row => row.phase === key)).filter(Boolean) });
  };
  const updateMedium = (medium: string, patch: Partial<Frequency>) => {
    const next = { ...rows.find(row => row.medium === medium), medium, ...patch };
    const byMedium = new Map(rows.map(row => [row.medium, row]));
    byMedium.set(medium, next);
    write({ frequencies: media.map(key => byMedium.get(key)).filter(Boolean) });
  };
  return <div className={s.layoutWorkbench}>
    <Space wrap>
      <Segmented aria-label="查看或编辑事故阶段" value={editingPhase} options={monitoringPhases.map(value => ({ value, label: `事故${value}` }))}
        onChange={value => setEditingPhase(String(value))} />
      {phase && <Tag color="cyan">本方案采用事故{phase}</Tag>}
      {!readOnly && <Button disabled={disabled || phase === editingPhase} onClick={() => onChange({ phase: editingPhase })}>本方案采用此阶段</Button>}
    </Space>
    <Alert type="info" showIcon message="三个阶段独立填写，切换阶段会保留本次编辑。"
      description="请选择本方案采用的阶段。保存草稿可保留未写完的阶段，进入下一步前需填完已开始的阶段。生成业务点位时，系统只采用选定阶段的监测决定和频次。" />
    {readOnly && !savedStage ? <p>该阶段尚无记录。</p> : <>
      <div className={s.layoutPanel}>
        <strong>事故{editingPhase}情况与研判</strong>
        <div className={s.fieldGrid}>{observations.map(({ key, label }) => <label key={key} className={s.frequencyField}>
          {label}<Input.TextArea aria-label={label} disabled={disabled} value={stage[key] || ''} maxLength={12000}
            autoSize={{ minRows: 2, maxRows: 5 }} onChange={e => write({ [key]: e.target.value })} />
        </label>)}</div>
      </div>
      <div className={s.layoutPanel}>
        <strong>监测环境与频次</strong>
        <div className={s.fieldGrid}>{media.map(medium => {
          const row = rows.find(item => item.medium === medium);
          return <div className={s.frequencyMedium} key={medium}>
            <label className={s.frequencyField}>{medium}监测决定
              <Select aria-label={`${medium}监测决定`} disabled={disabled} placeholder="请选择是否监测" value={row?.decision}
                options={['监测', '不监测'].map(value => ({ value, label: value }))}
                onChange={decision => updateMedium(medium, decision === '不监测' ? { decision, minutes: undefined, basis: undefined } : { decision })} />
            </label>
            {row?.decision === '监测' && <>
              {!readOnly && <Space wrap>{frequencyPresets.map(({ value, label }) => <Button size="small" key={value} disabled={disabled}
                type={row.minutes === value ? 'primary' : 'default'} onClick={() => updateMedium(medium, { minutes: value })}>{label}</Button>)}</Space>}
              <label className={s.frequencyField}>间隔（分钟）<InputNumber aria-label={`${medium}间隔（分钟）`} disabled={disabled}
                value={row.minutes} min={1} max={525600} precision={0} onChange={minutes => updateMedium(medium, { minutes })} /></label>
              <label className={s.frequencyField}>频次依据<Input.TextArea aria-label={`${medium}频次依据`} disabled={disabled}
                value={row.basis || ''} maxLength={12000} autoSize={{ minRows: 2, maxRows: 4 }}
                onChange={e => updateMedium(medium, { basis: e.target.value })} /></label>
            </>}
          </div>;
        })}</div>
      </div>
      {!readOnly && savedStage && phase !== editingPhase && <div><Popconfirm title={`清除事故${editingPhase}的草稿内容？`}
        onConfirm={() => onChange({ stages: stages.filter(row => row.phase !== editingPhase) })}>
        <Button disabled={disabled}>清除该阶段草稿</Button>
      </Popconfirm></div>}
    </>}
  </div>;
}
