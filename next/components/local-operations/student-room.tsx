import { useEffect, useState } from 'react';
import { Alert, Button, Popconfirm, Select } from 'antd';
import { ApartmentOutlined, BookOutlined, CompassOutlined, ExperimentOutlined, FlagOutlined, FolderOpenOutlined, GlobalOutlined, LockOutlined, PictureOutlined, PlusOutlined, ReloadOutlined, SearchOutlined, StarFilled, TrophyOutlined } from '@ant-design/icons';
import s from '../../styles/student-room.module.css';

type StyleKind='theme'|'avatar'|'ornament';
type ItemKind='badge'|'seal'|'lab'|'case'|'puzzle';
type StyleOption={id:string;title:string;requirement:string;unlocked:boolean};
type Exhibit={id:string;kind:ItemKind;title:string;detail:string;icon:string};
type Slot={index:number;locked:boolean;item:Exhibit|null;hidden:boolean;requirement:string};
export type RoomView={equipped:Record<StyleKind,string>;wardrobe:Record<StyleKind,StyleOption[]>;items:Exhibit[];
  capacity:number;slots:Slot[];hidden:number;issue:boolean;rank:string;displayed:number};
export type RoomAction={type:StyleKind|'place'|'clear'|'reset';id?:string;slot?:number};
export type RoomResult={ok:boolean;message:string};
const avatars={compass:CompassOutlined,detective:SearchOutlined,map:GlobalOutlined,scientist:ExperimentOutlined,curator:TrophyOutlined};
const ornaments={books:BookOutlined,globe:GlobalOutlined,flask:ExperimentOutlined,trophy:TrophyOutlined};
const icons:Record<string,typeof TrophyOutlined>={detective:SearchOutlined,perfect:StarFilled,atlas:CompassOutlined,'map-master':GlobalOutlined,map:GlobalOutlined,story:ApartmentOutlined,
  'story-master':BookOutlined,lab:ExperimentOutlined,'lab-master':ExperimentOutlined,'all-round':TrophyOutlined,'case-master':FolderOpenOutlined,curator:TrophyOutlined,seal:FlagOutlined,badge:TrophyOutlined,case:FolderOpenOutlined,memory:BookOutlined,logic:ApartmentOutlined,paint:ExperimentOutlined,master:TrophyOutlined,puzzle:StarFilled};
const kinds:{id:'all'|ItemKind;title:string}[]=[{id:'all',title:'全部'},{id:'badge',title:'徽章'},{id:'seal',title:'印章'},{id:'case',title:'案例'},{id:'lab',title:'实验'},{id:'puzzle',title:'益智馆'}];
const styleLabels={theme:'展室主题',avatar:'个人头像',ornament:'桌面摆件'};
const themes:Record<string,string[]>={studio:['#e7ddc8','#7e9b83','#6a513b'],atlas:['#c2e5ec','#386f96','#164765'],lab:['#f7e2bd','#a8793d','#8b4b21'],museum:['#273650','#b59c63','#10182c']};

export function RoomAvatar({id,large=false}:{id:string;large?:boolean}){
  const Icon=avatars[id as keyof typeof avatars]??CompassOutlined;
  return <span className={s.avatar} data-avatar={id} data-large={large} aria-hidden="true"><Icon/></span>;
}
function Ornament({id}:{id:string}){
  const Icon=ornaments[id as keyof typeof ornaments]??BookOutlined;
  return <span className={s.ornament} data-ornament={id} aria-hidden="true"><Icon/></span>;
}
function ExhibitIcon({item}:{item:Exhibit}){
  const Icon=icons[item.icon]??icons[item.kind]??FolderOpenOutlined;
  return <span className={s.exhibitIcon} data-kind={item.kind} aria-hidden="true"><Icon/></span>;
}

export default function StudentRoom({view,name,dispatch}:{view:RoomView;name:string;dispatch:(action:RoomAction)=>RoomResult}){
  const [tab,setTab]=useState<'exhibits'|'wardrobe'>('exhibits');
  const [category,setCategory]=useState<'all'|ItemKind>('all');
  const [slot,setSlot]=useState(0);
  const [itemId,setItemId]=useState<string|null>(null);
  const [notice,setNotice]=useState<RoomResult|null>(null);
  const active=view.slots[Math.min(slot,view.capacity-1)];
  const choices=view.items.filter(item=>category==='all'||item.kind===category);
  const chosen=choices.find(item=>item.id===itemId);
  const theme=view.wardrobe.theme.find(item=>item.id===view.equipped.theme)!;
  const avatar=view.wardrobe.avatar.find(item=>item.id===view.equipped.avatar)!;
  const ornament=view.wardrobe.ornament.find(item=>item.id===view.equipped.ornament)!;
  useEffect(()=>{if(slot>=view.capacity)setSlot(view.capacity-1);},[slot,view.capacity]);
  const run=(action:RoomAction)=>{
    const result=dispatch(action);
    setNotice(result);
    if(result.ok&&action.type==='place')setItemId(null);
    if(result.ok&&action.type==='reset'){setSlot(0);setItemId(null);setCategory('all');}
  };
  return <section className={s.room} aria-label="我的探索小屋">
    <div className={s.heading}>
      <div><h2>我的探索小屋</h2><p>把收集到的展品放进小屋，逐步装扮属于自己的展厅。</p></div>
      <div className={s.roomStats}><strong>{view.displayed}/{view.capacity}</strong><span>展示位已使用</span><strong>{view.items.length}</strong><span>可用藏品</span></div>
    </div>
    {view.issue&&<Alert type="warning" showIcon message="本机装扮记录异常，已显示初始布置；重新布置即可保存，原有收藏不受影响。"/>}
    {view.hidden>0&&<Alert type="info" showIcon message="部分旧布置暂时不可用" description="当前收藏或等级不足时会隐藏相应装扮和展品，重新获得有效收藏后可自动恢复。也可随时重新布置。"/>}
    <div className={s.layout}>
      <div className={s.scene} data-theme={view.equipped.theme}>
        <div className={s.wall}>
          <div className={s.plaque}><RoomAvatar id={view.equipped.avatar}/><div><h3>{name||'同学'}的{view.rank}</h3><p>{theme.title} · {avatar.title}</p></div></div>
          <div className={s.window} aria-hidden="true"><span/><span/><span/><span/></div>
          <div className={s.shelves} aria-label="可布置展柜">
            {view.slots.map(place=><button className={s.shelf} key={place.index} type="button" data-locked={place.locked} data-active={place.index===active.index&&tab==='exhibits'} disabled={place.locked}
              aria-label={`展示位 ${place.index+1}：${place.locked?place.requirement:place.item?.title??'空位'}`} aria-pressed={place.locked?undefined:place.index===active.index&&tab==='exhibits'}
              onClick={()=>{setSlot(place.index);setTab('exhibits');setItemId(null);setNotice(null);}}>
              <span className={s.slotTitle}>展示位 {place.index+1}</span>
              {place.item?<><ExhibitIcon item={place.item}/><strong>{place.item.title}</strong><small>{place.item.detail}</small></>:
                <><span className={s.emptyIcon}>{place.locked?<LockOutlined/>:<PlusOutlined/>}</span><strong>{place.locked?place.requirement:place.hidden?'藏品暂不可用':'放入展品'}</strong></>}
            </button>)}
          </div>
        </div>
        <div className={s.floor}>
          <div className={s.rug}/><div className={s.sideTable}><Ornament id={view.equipped.ornament}/><span>{ornament.title}</span></div>
          <p>{view.capacity<4?'继续成长，解锁更多展示位。':'四个展示位已全部开放。'}</p>
        </div>
      </div>
      <div className={s.editor}>
        <div className={s.tabs} role="group" aria-label="布置方式">
          <button type="button" aria-pressed={tab==='exhibits'} onClick={()=>setTab('exhibits')}><FolderOpenOutlined/> 布置展柜</button>
          <button type="button" aria-pressed={tab==='wardrobe'} onClick={()=>setTab('wardrobe')}><PictureOutlined/> 个性装扮</button>
        </div>
        {tab==='exhibits'?<>
          <div className={s.editorTop}><div><h3>布置展示位 {active.index+1}</h3><p>{active.item?'当前：'+active.item.title:'选择一件已有藏品放入此处。'}</p></div>
            {(active.item||active.hidden)&&<Button size="small" onClick={()=>run({type:'clear',slot:active.index})}>移出</Button>}</div>
          <div className={s.filters} role="group" aria-label="藏品类型">{kinds.map(kind=><button type="button" key={kind.id} aria-pressed={category===kind.id}
            onClick={()=>{setCategory(kind.id);setItemId(null);}}>{kind.title}</button>)}</div>
          {choices.length>0?<>
            <Select aria-label="选择已有藏品" placeholder="搜索或选择藏品" value={chosen?.id} showSearch optionFilterProp="label"
              onChange={setItemId} options={choices.map(item=>({value:item.id,label:item.title+' · '+item.detail}))}/>
            {chosen&&<div className={s.preview}><ExhibitIcon item={chosen}/><div><strong>{chosen.title}</strong><p>{chosen.detail}</p>
              {view.slots.some(place=>place.item?.id===chosen.id&&place.index!==active.index)&&<small>已在另一展示位，放入后会调整位置。</small>}</div></div>}
            <Button type="primary" disabled={!chosen||chosen.id===active.item?.id} onClick={()=>chosen&&run({type:'place',id:chosen.id,slot:active.index})}>放入展示位</Button>
          </>:<div className={s.empty}><FolderOpenOutlined/><strong>{view.items.length?'此分类暂未收集藏品':'小屋正在等待第一件藏品'}</strong><p>完成侦探、地图、剧情、实验或远征，收集对应展品。</p></div>}
          <p className={s.hint}>点击左侧（窄屏时上方）的展示位切换布置目标。同一件藏品不能重复摆放。</p>
        </>:<div className={s.wardrobe}>
          {(['theme','avatar','ornament'] as const).map(kind=><div key={kind} className={s.styleGroup}>
            <h3>{styleLabels[kind]}</h3>
            <div className={s.styleChoices}>{view.wardrobe[kind].map(option=><button type="button" key={option.id} className={s.styleChoice} aria-pressed={option.id===view.equipped[kind]}
              data-locked={!option.unlocked} disabled={!option.unlocked} onClick={()=>run({type:kind,id:option.id})}>
              {kind==='theme'?<span className={s.swatches} aria-hidden="true">{themes[option.id].map(color=><i key={color} style={{background:color}}/>)}</span>:
                kind==='avatar'?<RoomAvatar id={option.id}/>:<Ornament id={option.id}/>}
              <span><strong>{option.title}</strong><small>{option.unlocked?option.id===view.equipped[kind]?'使用中':'可使用':option.requirement}</small></span>
              {!option.unlocked&&<LockOutlined/>}
            </button>)}</div>
          </div>)}
        </div>}
        {notice&&<Alert type={notice.ok?'success':'warning'} message={notice.message} showIcon closable onClose={()=>setNotice(null)}/>}
        <div className={s.editorFooter}><small>免费装扮，本机保存</small><Popconfirm title="恢复初始布置？" description="只重置小屋装扮和展柜位置，不删除任何收藏、称号或远征进度。"
          okText="恢复初始" cancelText="取消" onConfirm={()=>run({type:'reset'})}><Button size="small" type="text" icon={<ReloadOutlined/>}>恢复初始布置</Button></Popconfirm></div>
      </div>
    </div>
  </section>;
}
