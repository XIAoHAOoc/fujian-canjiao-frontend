import {useEffect,useState} from 'react';
import {Button,Space} from 'antd';
import {CloseOutlined,LeftOutlined,RightOutlined} from '@ant-design/icons';
import {TeachingImage} from './media-input';
import s from '../../styles/original-cases.module.css';

export function casePhotoSource(path:string){
 return path.endsWith('/便携式氨气检测仪.png')?`${path.slice(0,-4)}.jpg`:path;
}

type Props={
 api:any;
 number:number;
 title?:string;
 photos:{path:string;caption:string;source?:string}[];
 paused:boolean;
 obscured:boolean;
 onPause:(paused:boolean)=>void;
 onClose:()=>void;
 onGallery:()=>void;
};

export default function MapPhotoPlayer({api,number,title,photos,paused,obscured,onPause,onClose,onGallery}:Props){
 const [index,setIndex]=useState(0),[enlarged,setEnlarged]=useState(false),[hovered,setHovered]=useState(false),[visible,setVisible]=useState(true);
 const total=photos.length,position=index%total,current=photos[position];
 const attributed=current.source||current.caption.startsWith('教学示意 ·');
 const label=attributed||current.path.startsWith('/local-media/')?current.caption:current.path.split('/').at(-1).replace(/\.[^.]+$/,'');
 const move=(offset:number)=>setIndex(previous=>(previous+offset+total)%total);

 useEffect(()=>{
  const sync=()=>setVisible(!document.hidden);
  sync();
  document.addEventListener('visibilitychange',sync);
  return ()=>document.removeEventListener('visibilitychange',sync);
 },[]);

 useEffect(()=>{
  if(total<2||paused||obscured||enlarged||hovered||!visible)return;
  const timer=window.setTimeout(()=>{if(!document.hidden)setIndex(previous=>(previous+1)%total);},4000);
  return ()=>window.clearTimeout(timer);
 },[total,index,paused,obscured,enlarged,hovered,visible]);

 return <section className={s.mapPhotoPlayer} aria-label={title?`${title}教学配图`:`地图照片点 ${number} 轮播`} onPointerEnter={()=>setHovered(true)} onPointerLeave={()=>setHovered(false)}>
  <header><strong title={title}>{title??`照片点 ${number}`}</strong><span aria-label={`第 ${position+1} 张，共 ${total} 张`}>{position+1} / {total}</span>
   <Button type="text" size="small" icon={<CloseOutlined/>} aria-label="收起地图轮播" onClick={onClose}/>
  </header>
  <div className={s.mapPhotoImage}>
   <TeachingImage key={current.path} api={api} src={casePhotoSource(current.path)} alt={label} zoom
    preview={{visible:enlarged,onVisibleChange:setEnlarged,mask:'放大照片'}}/>
  </div>
  <p className={s.mapPhotoCaption} title={label}>{title&&!attributed?`示意 · ${label}`:label}</p>
  <footer>
   {total>1&&<Space size={3}>
    <Button size="small" icon={<LeftOutlined/>} aria-label="上一张照片" onClick={()=>move(-1)}/>
    <Button size="small" onClick={()=>onPause(!paused)}>{paused?'播放':'暂停'}</Button>
    <Button size="small" icon={<RightOutlined/>} aria-label="下一张照片" onClick={()=>move(1)}/>
   </Space>}
   <Button size="small" type="link" onClick={onGallery}>查看全部</Button>
  </footer>
 </section>;
}
