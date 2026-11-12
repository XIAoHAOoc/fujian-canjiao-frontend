import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Form,Input,Modal,Popconfirm,Select,Space,Tag,Typography,Upload,message} from 'antd';
import {attempt,download,Loaded,stamp,useLoad} from './common';
import {apiAllowed} from './subsystems';
import s from '../../styles/manual-workspace.module.css';
export default function EventChat({api,user,e,revision,refresh,targetGroupId,targetRequest}:any){
 const messageLog=useRef<HTMLDivElement>(null),lastMessage=useRef<HTMLDivElement>(null);
 const readPositions=useRef(new Map<string,number>());
 const handledTarget=useRef<string>();
 const [file,setFile]=useState<File|null>(null),sending=useRef(false);
 const [tick,setTick]=useState(0),groups=useLoad(api,`/ops/events/${e.id}/chats`,revision+tick),[selected,setSelected]=useState<string>(),[inbox,setInbox]=useState<any>({groupId:null,items:[],cursor:0,hasOlder:false}),[editor,setEditor]=useState<any>(null),[form]=Form.useForm(),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[toast,holder]=message.useMessage(),pending=useRef<any>(null);
 const cursor=inbox.groupId===selected?inbox.cursor:0,url=selected?`/ops/event-chats/${selected}/messages${cursor?`?after=${cursor}`:''}`:null,messages=useLoad(api,url,revision+tick),group=groups.data?.find(g=>g.id===selected),writable=e.stage!=='closed'&&apiAllowed(user,'events.write');
 useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)setTick(t=>t+1);},5000);return()=>clearInterval(timer);},[e.id]);
 useEffect(()=>{if(groups.data&&!groups.data.some(g=>g.id===selected)){setSelected(groups.data.find(g=>!g.archived)?.id||groups.data[0]?.id);setText('');setFile(null);pending.current=null;}},[groups.data,selected]);
 useEffect(()=>{
  const targetKey=targetGroupId+':'+(targetRequest||'');
  if(!targetGroupId||!groups.data||handledTarget.current===targetKey)return;
  handledTarget.current=targetKey;
  if(groups.data.some(g=>g.id===targetGroupId)){setSelected(targetGroupId);setText('');setFile(null);pending.current=null;}
  else setError('此交流群已不可访问，请从当前可查阅的群中选择。');
 },[targetGroupId,targetRequest,groups.data]);
 useEffect(()=>{if(!messages.data||!selected)return;const response=messages.data;setInbox(old=>{const same=old.groupId===selected;if(!response.items.length&&same)return old;const map=new Map((same?old.items:[]).map(m=>[String(m.id),m]));response.items.forEach(m=>map.set(String(m.id),m));const items=Array.from(map.values()) as any[];items.sort((a,b)=>Number(a.id)-Number(b.id));return {groupId:selected,items,cursor:items[items.length-1]?.id||0,hasOlder:same?old.hasOlder:response.hasMore};});},[messages.data,selected]);
 useEffect(()=>{
  const log=messageLog.current,end=lastMessage.current;
  if(!log||!end||!selected||inbox.groupId!==selected||!inbox.cursor)return;
  const messageId=Number(inbox.cursor),groupId=selected;
  let visible=false,pending=false,live=true;
  const markRead=async()=>{
   if(!visible||document.hidden||pending||(readPositions.current.get(groupId)||0)>=messageId)return;
   pending=true;
   try{
    await api(`/ops/event-chats/${groupId}/read`,{method:'POST',body:{messageId}});
    readPositions.current.set(groupId,Math.max(messageId,readPositions.current.get(groupId)||0));
    if(live)setTick(t=>t+1);
   }catch{ /* Keep the unread count and retry on the next visible poll. */ }
   finally{pending=false;}
  };
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)void markRead();},{root:log,threshold:1});
  observer.observe(end);
  document.addEventListener('visibilitychange',markRead);
  return ()=>{live=false;observer.disconnect();document.removeEventListener('visibilitychange',markRead);};
 },[api,selected,inbox.groupId,inbox.cursor,tick]);
 const members=[{value:e.owner_id,label:'事件负责人'},...e.members.filter(m=>m.user_id!==e.owner_id).map(m=>({value:m.user_id,label:m.displayName}))];
 const open=(g=null)=>{form.resetFields();form.setFieldsValue(g?{name:g.name,memberIds:g.members.map(m=>m.user_id)}:{name:`${e.name}交流群`,memberIds:[]});setEditor({id:g?.id,version:g?.version});setError('');};
 const send=async()=>{
  if(sending.current||!selected||(!text.trim()&&!file))return;
  const content=text.trim();
  if(!pending.current||pending.current.groupId!==selected||pending.current.content!==content||pending.current.file!==file)
   pending.current={groupId:selected,content,file,requestId:crypto.randomUUID()};
  sending.current=true;setBusy(true);setError('');
  try{
   if(file){
    const form=new FormData();
    form.append('file',file);form.append('content',content);form.append('requestId',pending.current.requestId);
    await api(`/ops/event-chats/${selected}/messages/file`,{method:'POST',form});
   }else await api(`/ops/event-chats/${selected}/messages`,{method:'POST',body:{content,requestId:pending.current.requestId}});
   setText('');setFile(null);pending.current=null;setTick(t=>t+1);
  }catch(err:any){setError(err.message);}
  finally{sending.current=false;setBusy(false);}
 };
 const archive=async()=>{setError('');try{await api(`/ops/event-chats/${group.id}/archive`,{method:'POST',body:{version:group.version,archived:!group.archived}});refresh();setTick(t=>t+1);}catch(err:any){setError(err.message);}};
 const older=async()=>{setBusy(true);try{const items=inbox.items,response=await api(`/ops/event-chats/${selected}/messages?before=${items[0]?.id||0}`);setInbox(old=>old.groupId!==selected?old:{...old,items:[...response.items,...old.items].filter((m,i,a)=>a.findIndex(x=>x.id===m.id)===i),hasOlder:response.hasMore});}catch(err:any){setError(err.message);}finally{setBusy(false);}};
 return <div className={s.workspace}>{holder}<Alert type="info" message="群成员从事件已授权成员中选择，讨论消息与事件记录分别保存" description="事件负责人和管理员可管理并查阅事件群；加入群的观察成员也可讨论，但不能修改业务记录。归档或事件结案后只可查阅。可随消息发送采样表、照片或其他讨论文件。"/>{error&&<Alert type="error" message={error}/>}<Loaded state={groups}>{list=><Space direction="vertical" style={{width:'100%'}} size="middle"><Space wrap><Select disabled={busy} aria-label="选择事件交流群" placeholder="选择交流群" value={selected} onChange={id=>{setSelected(id);setText('');setFile(null);pending.current=null;}} style={{width:330,maxWidth:'70vw'}} options={list.map(g=>({value:g.id,label:g.name+(g.unreadCount?`（${g.unreadCount} 条未读）`:'')+(g.archived?'（已归档）':'')}))}/>{e.canManage&&writable&&<Button onClick={()=>open()}>组建交流群</Button>}{group&&e.canManage&&writable&&<><Button disabled={!!group.archived} onClick={()=>open(group)}>编辑群成员</Button><Popconfirm title={group.archived?'恢复此交流群？':'归档后保留全部消息，确认？'} onConfirm={archive}><Button>{group.archived?'恢复群':'归档群'}</Button></Popconfirm></>}</Space>{group&&<Card title={group.name} extra={group.unreadCount>0&&<Tag color="orange">{group.unreadCount} 条未读</Tag>}><Space wrap>{group.members.map(m=><Tag key={m.user_id}>{m.displayName}</Tag>)}</Space>{inbox.groupId===selected&&inbox.hasOlder&&<Button disabled={busy} onClick={older}>加载更早消息</Button>}{messages.error&&<Alert type="error" message={messages.error}/>}<div ref={messageLog} tabIndex={0} role="log" aria-label="事件群消息" style={{maxHeight:'50vh',overflowY:'auto',padding:'12px 0'}}>{inbox.groupId===selected&&inbox.items.map(m=><div key={m.id} style={{borderBottom:'1px solid #b8cdd3',padding:'8px 0'}}><Typography.Text type="secondary">{m.authorName} · {stamp(m.created_at)}</Typography.Text><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{m.body}</p> {m.fileId&&<Button onClick={()=>attempt(()=>download(api,`/ops/event-chats/${selected}/files/${m.fileId}/download`,m.filename))}>下载附件 · {m.filename}（{(m.bytes/1024).toFixed(1)} KB）</Button>}</div>)}<div ref={lastMessage} style={{height:1}} aria-hidden="true"/></div><Input.TextArea aria-label="事件群消息正文" value={text} onChange={e=>setText(e.target.value)} rows={3} maxLength={4000} disabled={!writable||!!group.archived||busy} placeholder="填写课堂讨论、进展或待确认事项；正式办理依据请提交到对应任务。"/><Space wrap style={{marginTop:10}}>
 <Upload accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.geojson,.csv,.txt" showUploadList={false}
 disabled={!writable||!!group.archived||busy} beforeUpload={selectedFile=>{
  if(selectedFile.size>25*1024*1024){setError('单个讨论附件最大为 25 MB');return false;}
  setFile(selectedFile);setError('');return false;
 }}><Button disabled={!writable||!!group.archived||busy}>选择讨论附件</Button></Upload>
 {file&&<Tag closable={!busy} onClose={()=>setFile(null)}>{file.name}</Tag>}
 <Button type="primary" disabled={!writable||!!group.archived||(!text.trim()&&!file)} loading={busy} onClick={send}>{file?'发送消息与附件':'发送消息'}</Button>
 </Space></Card>}</Space>}</Loaded>
 <Modal forceRender className={`${s.workspace} ${s.mapManager}`} zIndex={1200} title="组建 / 编辑事件交流群" open={!!editor} onCancel={()=>!busy&&setEditor(null)} onOk={()=>form.submit()} confirmLoading={busy} okText="保存交流群" bodyStyle={{maxHeight:'calc(100vh - 300px)',overflowY:'auto'}}>{error&&<Alert type="error" message={error}/>}<Form form={form} layout="vertical" disabled={busy} onFinish={async values=>{setBusy(true);setError('');try{await api(editor.id?`/ops/event-chats/${editor.id}`:`/ops/events/${e.id}/chats`,{method:editor.id?'PUT':'POST',body:{...values,version:editor.version}});setEditor(null);refresh();setTick(t=>t+1);toast.success('交流群已保存');}catch(err:any){setError(err.message);}finally{setBusy(false);}}}><Form.Item name="name" label="交流群名称" rules={[{required:true,whitespace:true}]}><Input maxLength={100}/></Form.Item><Form.Item name="memberIds" label="事件群成员"><Select mode="multiple" popupClassName={s.mapManager} getPopupContainer={t=>t.parentElement!} options={members}/></Form.Item><p>事件负责人及建群管理员会自动保留在群中；不会自动授予事件业务权限。</p></Form></Modal>
 </div>;
}
