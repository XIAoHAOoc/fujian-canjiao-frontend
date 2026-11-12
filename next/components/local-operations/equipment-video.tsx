import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Empty,Radio,Select,Space,Typography,Upload} from 'antd';
import {Loaded,Grid,stamp,useLoad} from './common';
import {Plot} from './plot';
import {MobileTracks} from './monitoring-extras';
import s from '../../styles/local-operations.module.css';

const devices=[{value:'drone',label:'无人机'},{value:'boat',label:'无人船'},{value:'vehicle',label:'应急监测车'}];
const matchesDevice=(source:string,label:string)=>label==='应急监测车'?/应急监测车|实时监测车|监测车/.test(source||''):(source||'').includes(label);

function RecordingPlayer({api,url,mime,label}:any){
 const ref=useRef<HTMLVideoElement>(null);
 const [error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{
  let live=true,objectUrl='',player:any;
  const controller=new AbortController();
  setError('');setLoading(true);
  (async()=>{
   const blob=await api(url,{binary:true,signal:controller.signal});
   if(!live)return;
   objectUrl=URL.createObjectURL(blob);
   const video=ref.current;
   if(mime==='video/x-flv'){
    const imported=await import('flv.js');
    if(!live)return;
    const flv=imported.default;
    if(!flv.isSupported())throw Error('当前浏览器无法播放 FLV，请使用 MP4 或 WebM 录像。');
    player=flv.createPlayer({type:'flv',url:objectUrl,isLive:false});
    player.on(flv.Events.ERROR,()=>{
     if(live){setError('此 FLV 的编码无法播放，请上传 H.264 编码的 FLV，或转换为 MP4/WebM。');setLoading(false);}
     window.setTimeout(()=>{if(live)player?.unload();},0);
    });
    player.attachMediaElement(video);player.load();
   }else video.src=objectUrl;
   setLoading(false);
  })().catch(error=>{if(live&&error.name!=='AbortError'){setError(error.message);setLoading(false);}});
  return ()=>{
   live=false;controller.abort();
   if(player){player.unload();player.detachMediaElement();player.destroy();}
   const video=ref.current;
   if(video){video.pause();video.removeAttribute('src');video.load();}
   if(objectUrl)URL.revokeObjectURL(objectUrl);
  };
 },[api,url,mime]);
 return <>{loading&&<p role="status">正在读取录像…</p>}{error&&<Alert type="error" message={error}/>}
  <video aria-label={label} ref={ref} controls playsInline preload="metadata" onError={()=>setError('浏览器无法解码此录像，请检查编码格式。')} style={{width:'100%',maxHeight:260,background:'#071c26'}}/>
 </>;
}

export default function EquipmentVideo({api,eventId,revision,onChange}:any){
 const root=eventId?`/ops/events/${eventId}`:null;
 const [device,setDevice]=useState('drone'),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[parameter,setParameter]=useState('');
 const uploadLock=useRef(false);
 const videos=useLoad(api,root?`${root}/equipment-videos`:null,revision);
 const measures=useLoad(api,root?`${root}/measurements`:null,revision);
 const tracks=useLoad(api,root?`${root}/mobile-tracks`:null,revision);
 const selected=videos.data?.videos.find(video=>video.device===device);
 const label=devices.find(item=>item.value===device).label;
 const records=(measures.data||[]).filter(row=>matchesDevice(row.source,label));
 const parameters=[...new Set<string>(records.map(row=>row.parameterName))];
 const activeParameter=parameters.includes(parameter)?parameter:parameters[0];
 const readings=records.filter(row=>row.parameterName===activeParameter&&row.quality==='accepted');
 const series=readings.length?[...new Set(readings.map(row=>row.unit))]:[];
 const upload=async file=>{
  if(uploadLock.current)return false;
  if(file.size>25*1024*1024){setError('录像不能超过 25 MB');return false;}
  uploadLock.current=true;setUploading(true);setError('');
  try{
   const form=new FormData();form.append('version',String(selected?.version||0));form.append('file',file);
   await api(`${root}/equipment-videos/${device}`,{method:'POST',form});
   videos.reload();
  }catch(error:any){setError(error.message);}
  finally{uploadLock.current=false;setUploading(false);}
  return false;
 };
 if(!eventId)return <Alert type="info" showIcon message="先在上方选择事件，再查看设备录像和监测数据。"/>;
 return <div className={s.stack}>
  <Alert type="info" showIcon message="选择设备后，可查看该事件的录像、监测记录和走航轨迹。上传完成后，事件成员可以回放。"/>
  <Radio.Group aria-label="设备类别" options={devices} value={device} disabled={uploading} onChange={event=>{setDevice(event.target.value);setError('');}}/>
  <div className={s.two}>
   <Card title={`${label}录像`}>
    <Loaded state={videos}>{data=><>
     {selected?<><RecordingPlayer key={selected.id} api={api} url={`${root}/equipment-videos/${selected.id}/content`} mime={selected.mime} label={`${label}录像播放器`}/>
      <p>{selected.filename} · {(selected.bytes/1024/1024).toFixed(2)} MB · v{selected.version}</p><p>{stamp(selected.uploadedAt)}</p></>:<Empty description="此事件尚未上传该设备录像"/>}
     {data.canUpload&&<Upload disabled={uploading} accept=".mp4,.webm,.flv" showUploadList={false} beforeUpload={upload}><Button loading={uploading}>＋ {selected?'更新':'上传'}{label}录像</Button></Upload>}
     <p>支持 MP4、WebM、H.264 编码的 FLV，单个文件最多 25 MB。</p>
    </>}</Loaded>
    {error&&<Alert type="error" message={error}/>}
   </Card>
   <Card title={`${label}监测数据`} extra={<Button onClick={()=>onChange('history')}>历史监测数据</Button>}>
    <Loaded state={measures}>{()=>records.length?<>
     <Select aria-label="设备监测项目" style={{width:'100%',marginBottom:12}} value={activeParameter} onChange={setParameter} options={parameters.map(value=>({value,label:value}))}/>
     {series.map(unit=><Plot key={unit} data={readings.filter(row=>row.unit===unit).map(row=>({x:new Date(row.measured_at).getTime(),y:row.value})).sort((a,b)=>a.x-b.x)} xLabel="监测时间" yLabel={`${activeParameter}（${unit}）`} time/>)}
     {!readings.length&&<p>该项目尚无质控通过的数据。</p>}
     <Grid data={records.filter(row=>row.parameterName===activeParameter)} columns={[{title:'时间',render:(_,row)=>stamp(row.measured_at)},{title:'点位',dataIndex:'pointName'},{title:'浓度',render:(_,row)=>`${row.value} ${row.unit}`},{title:'质控',render:(_,row)=>({accepted:'通过',pending:'待审核',rejected:'拒绝'}[row.quality])}]}/>
    </>:<Empty description={`暂无来源标记为${label}的监测记录`}/>}</Loaded>
   </Card>
  </div>
  <MobileTracks state={{...tracks,data:tracks.data?.filter(track=>matchesDevice(track.source,label))}}/>
 </div>;
}
