import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Empty, Form, Input, InputNumber, Modal, Select, Space, Spin, Switch, Table, Typography, message } from 'antd';
export type Field = { key: string; label: string; type?: string; options?: any[]; required?: boolean; min?: number; max?: number; step?: number; help?: string };
export const names: any = { reported: '事件接报', assessed: '研判分级', responding: '响应处置', monitoring: '跟踪监测', recovery: '恢复评估', closed: '归档结案', todo: '待执行', doing: '执行中', submitted: '待审核', done: '已完成', cancelled:'已取消', draft: '草稿', approved: '已审核', returned: '已退回', pending: '待质控', accepted: '质控通过', rejected: '质控拒绝', open: '待处置', acknowledged: '已确认', resolved: '已闭环', operator: '执行成员', observer: '观察成员', summary: '总结报告', event: '事件报告', rapid: '快报', investigation: '调查报告', improvement: '改进报告', monitor: '监测点', resource: '资源', route: '路线', isolation: '隔离区', evacuation: '疏散区', area: '范围', point: '标注点' };
export const stamp = (v: any) => v ? new Date(v).toLocaleString('zh-CN', { hour12: false }) : '—';
export const now = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export const f = (key: string, label: string, type = 'text', options?: any[], required = true): Field => ({ key, label, type, options, required });
export const opts = (items: any[], key = 'id', label = 'name') => items.map(i => ({ value: i[key], label: i[label] }));
export const attempt = async (fn: () => Promise<any>) => { try { return await fn(); } catch (e: any) { message.error(e.message); } };
export async function download(api: any, url: string, filename: string) { const blob = await api(url, { binary: true }), link = document.createElement('a'), href = URL.createObjectURL(blob); link.href = href; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(href), 1000); }
export function useLoad(api: any, url: string | null, revision = 0, { keepPreviousData = true } = {}) {
  const [retry, setRetry] = useState(0);
  const request = useMemo(() => ({ api, url }), [api, url, revision, retry]);
  const [stored, setStored] = useState<{ request: typeof request; data: any }>();
  const [failure, setFailure] = useState<{ request: typeof request; message: string }>();
  useEffect(() => {
    const { api, url } = request;
    if (!url) return;
    const controller = new AbortController();
    api(url, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setStored({ request, data });
    }).catch(error => {
      if (!controller.signal.aborted) setFailure({ request, message: error.message });
    });
    return () => controller.abort();
  }, [request]);
  const current = stored?.request === request;
  const failed = failure?.request === request;
  return {
    data: current || (keepPreviousData && stored?.request.url === url) ? stored?.data : null,
    error: failed ? failure!.message : '',
    loading: Boolean(url && !current && !failed),
    reload: () => setRetry(count => count + 1)
  };
}
export function Loaded({ state, children }: any) {
  const error = state.error && <Alert type="error" showIcon message={state.error} action={state.reload && <Button size="small" onClick={state.reload}>重试</Button>} />;
  return error || (!state.data ? <div role="status" style={{ padding: 20 }}><Spin /> 正在加载数据…</div> : children(state.data));
}
export function Grid({ data, columns, ...rest }: any) { return <Table size="middle" rowKey="id" dataSource={data || []} columns={columns} pagination={{ pageSize: 10, showSizeChanger: true }} {...rest} />; }
export function Fields({ fields }: { fields: Field[] }) { return <>{fields.map(field => <Form.Item key={field.key} name={field.key} label={field.label} help={field.help} valuePropName={field.type === 'boolean' ? 'checked' : 'value'} rules={field.required === false || field.type === 'boolean' ? [] : [{ required: true, message: `请填写${field.label}` }]}>
  {field.type === 'number' || field.type === 'integer' ? <InputNumber style={{ width: '100%' }} min={field.min} max={field.max} precision={field.type === 'integer' ? 0 : undefined} /> : field.type === 'select' || field.type === 'multiple' ? <Select showSearch optionFilterProp="label" allowClear mode={field.type === 'multiple' ? 'multiple' : undefined} options={field.options || []} /> : field.type === 'boolean' ? <Switch /> : field.type === 'password' ? <Input.Password autoComplete="new-password" /> : field.type === 'datetime' ? <Input type="datetime-local" step={field.step} /> : field.type === 'long' || field.type === 'json' ? <Input.TextArea rows={4} maxLength={20000} /> : field.type === 'sections' ? <SectionEditor /> : <Input maxLength={1000} />}
</Form.Item>)}</>; }
function SectionEditor({ value = [], onChange }: any) { return <Space direction="vertical" style={{ width: '100%' }}>{value.map((s, i) => <div key={i} style={{ padding: 12, border: '1px solid #dbe5ed', borderRadius: 6 }}><Input aria-label={`章节${i + 1}标题`} placeholder="章节标题" value={s.heading} onChange={e => onChange(value.map((x, j) => i === j ? { ...x, heading: e.target.value } : x))} /><Input.TextArea aria-label={`章节${i + 1}内容`} style={{ marginTop: 8 }} rows={4} placeholder="填写有事实依据的报告内容" value={s.content} onChange={e => onChange(value.map((x, j) => i === j ? { ...x, content: e.target.value } : x))} /><Button type="text" danger onClick={() => onChange(value.filter((_, j) => j !== i))}>删除章节</Button></div>)}<Button onClick={() => onChange([...value, { heading: '', content: '' }])}>添加章节</Button></Space>; }
export function ActionDialog({ dialog, close, completed }: any) {
  const [notice, noticeHolder] = message.useMessage();
  const [form] = Form.useForm(), [busy, setBusy] = useState(false), [error, setError] = useState(''), lock = useRef(false);
  useEffect(() => { if (dialog) { form.resetFields(); form.setFieldsValue(dialog.initial || {}); setError(''); } }, [dialog, form]);
  return <>{noticeHolder}<Modal forceRender open={!!dialog} title={dialog?.title} width={720} onCancel={() => { if (!lock.current) close(); }} onOk={form.submit} confirmLoading={busy} cancelButtonProps={{ disabled: busy }} closable={!busy} maskClosable={!busy} keyboard={!busy} okText="保存"><Form name="operations-action" layout="vertical" form={form} style={{ maxHeight: '70vh', overflowY: 'auto', padding: '4px 10px 4px 0' }} onFinish={async values => { if (lock.current || !dialog) return; lock.current = true; setBusy(true); setError(''); try { await dialog.save(values); close(); completed(); notice.success('操作已保存'); } catch (e: any) { setError(e.message); } finally { lock.current = false; setBusy(false); } }}>
    {error && <Alert style={{ marginBottom: 16 }} showIcon type="error" message={error} />}{dialog?.description && <Typography.Paragraph type="secondary">{dialog.description}</Typography.Paragraph>}<Fields fields={dialog?.fields || []} />
  </Form></Modal></>;
}
export function NeedEvent() { return <Empty description="请先在上方选择事件；尚无事件时，可在“事件响应”中创建并分配成员。" />; }
