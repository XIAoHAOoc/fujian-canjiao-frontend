import { useRef, useState } from 'react';
import { Alert, Button, Input, Modal, Space, Tag } from 'antd';
import { useLoad } from './common';
import styles from '../../styles/student-diffusion-lab.module.css';

type Person = { id:string, username:string, displayName:string, role:string };
type Event = { name:string, version:number, stage:string, canManage:boolean, members:{user_id:string}[] };

export const studentRosterPath = (eventId:string) => `/ops/events/${eventId}/members/students`;

export default function ClassroomStudentRoster({api,eventId,close,completed}:{
  api:any,eventId:string,close:()=>void,completed:(added:number)=>void
}) {
  const event = useLoad(api,`/ops/events/${eventId}`);
  const people = useLoad(api,'/ops/people');
  const [input,setInput] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const current = event.data as Event|null;
  const directory = (people.data as Person[]|null) || [];
  const ready = !!current && !!people.data && !event.loading && !people.loading && !event.error && !people.error;
  const writable = ready && current.canManage && current.stage!=='closed';
  const accounts = [...new Map(input.split(/[\s,，;；、]+/).filter(Boolean).map(value=>[value.toLowerCase(),value])).values()];
  const students = new Map(directory.filter(person=>person.role==='student').map(person=>[person.username.toLowerCase(),person]));
  const ids = new Set(current?.members.map(member=>member.user_id));
  const unknown: string[] = [];
  const additions: Person[] = [];
  const present: Person[] = [];
  for (const account of accounts) {
    const person = students.get(account.toLowerCase());
    if (!person) unknown.push(account);
    else if (ids.has(person.id)) present.push(person);
    else additions.push(person);
  }
  const withinLimit = ids.size + additions.length <= 200;
  const canSave = writable && additions.length>0 && unknown.length===0 && withinLimit;
  const saveLabel = canSave ? `加入 ${additions.length} 名学生` : '加入学生';
  const loadError = event.error || people.error;
  const refresh = () => { setError(''); event.reload(); people.reload(); };
  const save = async () => {
    if (lock.current || !canSave || !current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const {added} = await api(studentRosterPath(eventId),{method:'POST',body:{
        version:current.version,studentIds:additions.map(person=>person.id)
      }});
      completed(added);
    } catch (err:any) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const names = (items:Person[]) => <ul className={styles.rosterNames}>{items.map(person=><li key={person.id}>
    {person.displayName}（{person.username}）
  </li>)}</ul>;
  return <Modal open title="批量加入学生" width={640} onCancel={()=>{if(!lock.current) close();}}
    keyboard={!busy} closable={!busy} maskClosable={!busy} cancelButtonProps={{disabled:busy}}
    okText={saveLabel} okButtonProps={{'aria-label':saveLabel,disabled:!canSave}}
    confirmLoading={busy} onOk={save}>
    <div className={styles.rosterForm}>
      {current && <p className={styles.caption}>当前事件　{current.name}</p>}
      <label className={styles.field}><span>学生账号名单</span>
        <small>可粘贴 Excel 的账号列。每行一个，也支持逗号或空格分隔。</small>
        <Input.TextArea aria-label="学生账号名单" rows={5} maxLength={15000} value={input} disabled={busy}
          placeholder="例如 student01、student02" onChange={e=>{setInput(e.target.value);setError('');}}/>
      </label>
      {(error || loadError) && <Alert type="error" showIcon message={error || loadError}
        action={<Button size="small" onClick={refresh}>刷新名单</Button>}/>}
      {!ready && !loadError && <p role="status">正在获取学生账号与事件成员…</p>}
      {ready && !writable && <Alert type="info" message="此事件当前不可添加成员。"/>}
      {ready && accounts.length>0 && <>
        <Space wrap>
          <Tag color="blue">待加入 {additions.length} 人</Tag>
          <Tag>已在事件 {present.length} 人</Tag>
          {unknown.length>0 && <Tag color="orange">需核对 {unknown.length} 个账号</Tag>}
        </Space>
        {unknown.length>0 && <Alert type="warning" showIcon message="请修改找不到或未启用的学生账号"
          description={<span className={styles.rosterUnknown}>{unknown.join('、')}</span>}/>}
        {!withinLimit && <Alert type="warning" message={`事件最多 200 名成员，本次可再加入 ${Math.max(0,200-ids.size)} 人。`}/>}
        {!!additions.length && <details open><summary>待加入名单</summary>{names(additions)}</details>}
        {!!present.length && <details><summary>已在事件中的学生</summary>{names(present)}</details>}
      </>}
    </div>
  </Modal>;
}
