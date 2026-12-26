import {useEffect,useState} from 'react';
import {Badge,Button,Empty,Modal,Space,Tag,Typography} from 'antd';
import {BellOutlined} from '@ant-design/icons';
import {Loaded,stamp,useLoad} from './common';

export default function ChatNotifications({api,onChange}:any){
 const [open,setOpen]=useState(false),[revision,setRevision]=useState(0);
 const unread=useLoad(api,'/ops/event-chats/unread',revision);
 useEffect(()=>{
  const update=()=>{if(!document.hidden)setRevision(value=>value+1);};
  const timer=setInterval(update,15000);
  document.addEventListener('visibilitychange',update);
  window.addEventListener('focus',update);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('focus',update);};
 },[]);
 return <>
  <Badge count={unread.error?0:unread.data?.total||0} overflowCount={99} size="small">
   <button aria-label="交流群未读消息" title={unread.error?'未读消息暂时无法读取，点击重试':'查看交流群未读消息'}
    onClick={()=>{setOpen(true);unread.reload();}} style={{minWidth:28,minHeight:32,justifyContent:'center'}}>
    <BellOutlined style={{fontSize:22}}/>
   </button>
  </Badge>
  <Modal title="交流群未读消息" open={open} footer={null} onCancel={()=>setOpen(false)} width={650}>
   <p>仅列出你当前可查阅的群。进入后读到消息列表底部会保存阅读位置，提醒每 15 秒更新。</p>
   <Button onClick={unread.reload} loading={unread.loading}>刷新未读消息</Button>
   <Loaded state={unread}>{data=>data.items.length?<Space direction="vertical" style={{width:'100%',marginTop:12}}>
    {data.items.map(item=><div key={item.groupId} style={{padding:'12px 0',borderBottom:'1px solid #d9d9d9',width:'100%'}}>
     <Space wrap><Typography.Text strong>{item.groupName}</Typography.Text><Tag>{item.unreadCount} 条未读</Tag>
      {!!item.archived&&<Tag>已归档</Tag>}{item.stage==='closed'&&<Tag>事件已结案</Tag>}</Space>
     <p>{item.eventName} · {stamp(item.latestAt)}</p>
     <Button onClick={()=>{setOpen(false);onChange('event-flow',{event:item.eventId,chat:item.groupId,chatOpen:crypto.randomUUID()});}}>进入交流群</Button>
    </div>)}
   </Space>:<Empty description="暂无未读群消息"/>}</Loaded>
  </Modal>
 </>;
}
