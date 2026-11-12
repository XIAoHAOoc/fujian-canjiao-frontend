import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Image,Input,Space,Upload} from 'antd';
import getConfig from 'next/config';

const {pattern,projectImagePath}=require('../../../local/media-paths.cjs');

export function TeachingImage({api,src,alt='',style,zoom=false,...props}:any){
 const [image,setImage]=useState<{src:string;url?:string;error?:string}|null>(null);
 const id=typeof src==='string'?src.match(pattern)?.[1]:null;
 useEffect(()=>{
  if(!id)return;
  let live=true,objectURL='';
  const controller=new AbortController();
  api(`/ops/media/${id}`,{binary:true,signal:controller.signal}).then(blob=>{
   if(!live)return;
   objectURL=URL.createObjectURL(blob);
   setImage({src,url:objectURL});
  }).catch(error=>{
   if(live&&error.name!=='AbortError')setImage({src,error:error.message});
  });
  return ()=>{
   live=false;
   controller.abort();
   if(objectURL)URL.revokeObjectURL(objectURL);
  };
 },[api,src,id]);
 const current=image?.src===src?image:null;
 const error=current?.error;
 const base=getConfig()?.publicRuntimeConfig?.basePath||'';
 const url=id?current?.url:projectImagePath(src)?`${base}${src}`:null;
 if(error)return <span role="status">图片不可用：{error}</span>;
 if(!url)return null;
 const handleError=props.onError||(()=>setImage({src,error:'文件缺失或浏览器无法解码'}));
 return zoom?<Image {...props} src={url} alt={alt} style={style} onError={handleError}/>:<img {...props} src={url} alt={alt} style={style} onError={handleError}/>;
}

export default function MediaInput({api,id,value,onChange,disabled=false,onUploading,allowProjectPaths=false,onRemove}:any){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const uploading=useRef(false);
 const uploadImage=async file=>{
  if(uploading.current||disabled)return false;
  setError('');
  if(file.size>5*1024*1024){setError('图片不能超过 5 MB');return false;}
  uploading.current=true;
  setBusy(true);
  onUploading?.(true);
  try{
   const form=new FormData();
   form.append('file',file);
   const result=await api('/ops/media',{method:'POST',form});
   onChange?.(result.path);
  }catch(error:any){setError(error.message);}
  finally{
   uploading.current=false;
   setBusy(false);
   onUploading?.(false);
  }
  return false;
 };
 const unavailable=disabled||busy;
 return <Space direction="vertical" style={{width:'100%'}}>
  {allowProjectPaths&&<Input id={id} aria-label="教学图片路径" value={value} onChange={e=>onChange?.(e.target.value)} disabled={unavailable} placeholder="上传图片，或填写项目内素材路径"/>}
  <Space wrap>
   <Upload accept="image/png,image/jpeg,image/webp" disabled={unavailable} showUploadList={false} beforeUpload={uploadImage}>
    <Button id={allowProjectPaths?undefined:id} loading={busy} disabled={unavailable}>上传本机图片</Button>
   </Upload>
   <Button disabled={unavailable||(!value&&!onRemove)} onClick={()=>{setError('');if(onRemove)onRemove();else onChange?.('');}}>移除此处图片引用</Button>
  </Space>
  {error&&<Alert type="error" message={error}/>}
  <TeachingImage api={api} src={value} alt="教学图片预览" style={{maxWidth:'100%',maxHeight:200,objectFit:'contain'}}/>
  <small>支持 PNG、JPEG、WebP，单张 5 MB 以内。旧学习版本继续使用各自保存的图片。</small>
 </Space>;
}
