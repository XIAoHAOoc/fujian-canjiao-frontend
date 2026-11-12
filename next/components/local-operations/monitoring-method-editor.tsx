import { useState } from 'react';
import { Alert, Button, Form, Input, InputNumber, Modal, Select, Space, Switch, Table } from 'antd';
import { useLoad } from './common';
import s from '../../styles/manual-workspace.module.css';

const { methodCandidates } = require('../../../local/monitoring-reference.cjs');
type Method = { project?: string; method?: string; reference?: string; lowerLimit?: number; upperLimit?: number };
const libraryKind = 'scjx-monitoring-substances-way';

export default function MonitoringMethodEditor({ api, user, projects, value = [], onChange, disabled, limits }: {
  api: any; user: any; projects: string[]; value?: Method[]; onChange?: (rows: Method[]) => void; disabled: boolean; limits: boolean;
}) {
  const [revision, setRevision] = useState(0);
  const library = useLoad(api, `/ops/records?kind=${libraryKind}`, revision);
  const [editing, setEditing] = useState<{ index?: number; project?: string }>();
  const [form] = Form.useForm();
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [published, setPublished] = useState(false);
  const [libraryFeedback, setLibraryFeedback] = useState('');
  const project = Form.useWatch('project', form);
  const candidates = methodCandidates(project, library.data || []);
  const missingProjects = [...new Set(projects)].filter(project => !value.some(row => row.project === project));
  const open = (index?: number, project?: string) => {
    form.resetFields(); form.setFieldsValue(index == null ? { project } : value[index]);
    setEditing({ index, project }); setError(''); setLibraryFeedback(''); setPublished(false);
  };
  const saveLibrary = async () => {
    if (busy) return;
    setError(''); setBusy(true);
    try {
      const fields = await form.validateFields(['project', 'method', 'reference']);
      await api(`/ops/records/${libraryKind}`, { method: 'POST', body: {
        title: `${fields.project} · ${fields.method}`.slice(0, 200), published,
        data: { monitoringProject: fields.project, monitoringWay: fields.method, reference: fields.reference }
      } });
      setRevision(number => number + 1);
      setLibraryFeedback(published ? '已保存并发布到检测方法资料库。' : '已保存到本账号的检测方法资料库。');
    } catch (error: any) { setError(error.message || '请补齐项目、方法和依据。'); }
    finally { setBusy(false); }
  };
  return <div className={s.layoutWorkbench}>
    <p>按监测项目逐项核实方法和依据。点击“选择或修改”可查询原站及本地资料库，也可直接填写本次采用的方法。</p>
    {library.error && <Alert type="warning" message="本地方法资料库暂不可用" description={library.error} action={<Button onClick={library.reload}>重试</Button>} />}
    <Table<Method & { index: number }> rowKey="index" size="small" pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 660 }}
      dataSource={value.map((row, index) => ({ ...row, index }))} columns={[
        { title: '监测项目', dataIndex: 'project' }, { title: '监测方法', dataIndex: 'method' }, { title: '方法与标准依据', dataIndex: 'reference' },
        ...(limits ? [{ title: '预警区间', render: (_, row) => `${row.lowerLimit ?? '—'} ～ ${row.upperLimit ?? '—'}` }] : []),
        ...(!disabled ? [{ title: '操作', render: (_, row) => <Space wrap>
          <Button onClick={() => open(row.index)}>选择或修改</Button>
          <Button danger onClick={() => onChange?.(value.filter((_, index) => index !== row.index))}>删除</Button>
        </Space> }] : [])
      ]} />
    {!disabled && <Space wrap>
      {missingProjects.map(project => <Button key={project} onClick={() => open(undefined, project)}>为 {project} 选择方法</Button>)}
      <Button type="dashed" disabled={value.length >= 100} onClick={() => open()}>新增方法行</Button>
    </Space>}
    <Modal title="选择或修改监测方法" open={!!editing} destroyOnClose={false} forceRender onCancel={() => !busy && setEditing(undefined)}
      confirmLoading={busy} okText="填入当前表格" onOk={() => form.submit()}>
      {error && <Alert type="error" message={error} />}
      <Form form={form} layout="vertical" disabled={busy || disabled} onFinish={fields => {
        if (disabled || busy) return;
        if (value.some((row, index) => row.project === fields.project && index !== editing?.index)) {
          setError('该项目已有方法行，请修改已有行。'); return;
        }
        if (fields.lowerLimit != null && fields.upperLimit != null && fields.lowerLimit > fields.upperLimit) {
          setError('预警下限不能高于上限。'); return;
        }
        if (editing?.index == null && value.length >= 100) { setError('方法表最多 100 行。'); return; }
        onChange?.(editing?.index == null ? [...value, fields] : value.map((row, index) => index === editing.index ? fields : row));
        setEditing(undefined);
      }}>
        <Form.Item name="project" label="监测项目" rules={[{ required: true, whitespace: true }]}>
          <Input aria-label="方法对应监测项目" maxLength={1000} />
        </Form.Item>
        <Form.Item label="候选方法">
          <Select aria-label="按项目选择候选方法" showSearch optionFilterProp="label" value={undefined} loading={library.loading}
            placeholder={candidates.length ? '选择原站或本地方法' : '该项目暂未收录，请在下方填写'}
            options={candidates.map(row => ({ value: row.id, label: `${row.method} · ${row.origin}` }))}
            onChange={id => {
              const candidate = candidates.find(row => row.id === id);
              if (candidate) form.setFieldsValue({ method: candidate.method, reference: candidate.reference });
              setError('');
            }} />
        </Form.Item>
        <Form.Item name="method" label="本次采用方法" rules={[{ required: true, whitespace: true }]}>
          <Input.TextArea aria-label="本次采用方法" autoSize={{ minRows: 2, maxRows: 5 }} maxLength={12000} />
        </Form.Item>
        <Form.Item name="reference" label="方法与标准依据" rules={[{ required: true, whitespace: true }]}>
          <Input.TextArea aria-label="方法与标准依据" autoSize={{ minRows: 2, maxRows: 5 }} maxLength={12000} />
        </Form.Item>
        {limits && <div className={s.fieldGrid}>
          <Form.Item name="lowerLimit" label="预警下限"><InputNumber aria-label="方法预警下限" style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="upperLimit" label="预警上限"><InputNumber aria-label="方法预警上限" style={{ width: '100%' }} /></Form.Item>
        </div>}
        {user.role !== 'student' && <div className={s.layoutPanel}>
          <Space wrap><Switch aria-label="将方法发布给其他账号" checked={published} onChange={setPublished} />发布给其他账号
            <Button onClick={saveLibrary} loading={busy}>保存为资料库方法</Button></Space>
          <small>资料库项目和方法名称各限 64 字，依据限 1000 字。当前表格保存后可用于本次方案。</small>
          {libraryFeedback && <Alert type="success" message={libraryFeedback} />}
        </div>}
      </Form>
    </Modal>
  </div>;
}
