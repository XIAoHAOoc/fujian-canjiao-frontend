import { useState } from 'react';
import { Alert, Button, Card, Select, Space } from 'antd';
import s from '../../styles/manual-workspace.module.css';

const { reference } = require('../../../local/monitoring-reference.cjs');
const materials = reference.containers.map(row => ({ value: `${row.container}（${row.project}）`, label: `${row.container}（${row.project}）` }));
const types = [{ value: 'airSamples', label: '大气污染物采样' }, { value: 'waterSamples', label: '水质采样' }];

export default function SamplingPreparation({ values, user, disabled, onChange }: {
  values: any; user: any; disabled: boolean; onChange: (patch: any) => void;
}) {
  const [index, setIndex] = useState<number>();
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [sampleType, setSampleType] = useState<string>();
  const [feedback, setFeedback] = useState('');
  const rows = values.containers || [];
  const preparation = rows[index];
  const ready = preparation && ['project', 'container', 'preservation', 'materials'].every(key => preparation[key]?.trim());
  const appendMaterials = () => {
    if (!preparation || disabled) return;
    const current = preparation.materials?.trim();
    const materials = [current, ...selectedMaterials.filter(item => !current?.includes(item))].filter(Boolean).join('\n');
    onChange({ containers: rows.map((row, i) => i === index ? { ...row, materials } : row) });
    setSelectedMaterials([]); setFeedback('已将所选物资填入准备清单，可继续修改所需数量和用途。');
  };
  const start = () => {
    if (!ready || !sampleType || disabled) return;
    const existing = values[sampleType] || [];
    if (existing.length >= 100) { setFeedback('该类采样记录最多 100 条。'); return; }
    const typeName = types.find(type => type.value === sampleType).label;
    onChange({
      types: [...new Set([...(values.types || []), typeName])],
      [sampleType]: [...existing, {
        project: preparation.project, container: `${preparation.container}\n保存条件与依据：${preparation.preservation}`,
        person: user.displayName || user.username || ''
      }]
    });
    setFeedback(`已添加${typeName}记录，请在下方填写样品编号、点位和采样时间。现场参数可展开填写。`);
  };
  return <Card size="small" title="采样准备与开始记录" style={{ marginBottom: 16 }}>
    <p>先查询并填入容器，在准备清单中核实保存条件与依据。再选择所需物资，按本次实际采样类型创建记录。</p>
    <div className={s.fieldGrid}>
      <Select aria-label="选择采样准备项目" disabled={disabled} value={index} placeholder="选择准备清单中的项目"
        options={rows.map((row, value) => ({ value, label: `${value + 1} · ${row.project || '待填写项目'} · ${row.container || '待填写容器'}` }))}
        onChange={value => { setIndex(value); setSelectedMaterials([]); setFeedback(''); }} />
      <Select mode="tags" aria-label="选择现场采样物资" disabled={disabled || !preparation} value={selectedMaterials}
        placeholder="选择物资或输入其他物资" optionFilterProp="label" options={materials} onChange={setSelectedMaterials} />
    </div>
    <Space wrap style={{ marginTop: 12 }}>
      <Button disabled={disabled || !preparation || !selectedMaterials.length} onClick={appendMaterials}>填入物资清单</Button>
      <Select aria-label="本次记录的采样类型" disabled={disabled} style={{ minWidth: 180 }} placeholder="选择采样类型" value={sampleType} options={types} onChange={setSampleType} />
      <Button type="primary" disabled={disabled || !ready || !sampleType} onClick={start}>开始填写采样记录</Button>
    </Space>
    {!ready && preparation && <small>请补齐该项目的容器、保存条件与依据、现场物资后开始记录。</small>}
    {feedback && <Alert type="info" style={{ marginTop: 12 }} message={feedback} />}
  </Card>;
}
