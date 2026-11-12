import {useState} from 'react';
import {Alert,Button,Descriptions,Drawer,Input,Modal,Select,Space,Table} from 'antd';
import {attempt,download,Loaded,useLoad} from './common';
import MonitoringLayoutMap,{fuzhou} from './monitoring-layout-map';
import s from '../../styles/manual-workspace.module.css';

const empty=[];
const noop=()=>{};
const types={Point:'坐标点',LineString:'线',Polygon:'边界或范围'};
export default function OriginalRegionMap({api}:any){
 const [open,setOpen]=useState(false),[region,setRegion]=useState('福江区'),[folder,setFolder]=useState<string>();
 const [query,setQuery]=useState(''),[detail,setDetail]=useState<any>();
 const source=useLoad(api,open?'/ops/features/original-regions?region='+encodeURIComponent(region):null);
 const rows=(source.data?.features||[]).filter(f=>(!folder||f.properties.folder.join(' / ')===folder)&&
  (!query||`${f.properties.name} ${f.properties.folder.join(' ')}`.toLowerCase().includes(query.toLowerCase())));
 const folders=[...new Set<string>((source.data?.features||[]).map(f=>f.properties.folder.join(' / ')))];
 const exportKml=()=>attempt(()=>download(api,'/ops/features/original-regions/export.kml?'+
  new URLSearchParams({region,...(folder?{folder}:{}),...(query?{query}:{})}),region+'教学图层.kml'));
 return <>
  <Button onClick={()=>setOpen(true)}>原版区域图层</Button>
  <Drawer rootClassName={s.mapManager} title="原版一张图区域资料" width={1100} open={open} onClose={()=>setOpen(false)}>
   <div className={s.workspace}>
    <Alert type="info" message="选择区域，按原目录或名称查找，再查看图形和出处。"
     description="图层取自原站教学地图。导出的 KML 可在当前事件的“标注管理”中预览并导入。"/>
    <Space wrap>
     <Select aria-label="原版地图区域" style={{width:150}} value={region} onChange={v=>{setRegion(v);setFolder(undefined);setQuery('');}}
      options={['福江区','近海区'].map(value=>({value,label:value}))}/>
     <Select aria-label="原版图层目录" allowClear showSearch placeholder="全部目录" style={{width:380,maxWidth:'70vw'}}
      value={folder} onChange={setFolder} options={folders.map(value=>({value,label:value}))}/>
     <Input aria-label="搜索原版空间标注" value={query} onChange={e=>setQuery(e.target.value)} placeholder="按名称或目录搜索" style={{width:220}}/>
     <Button disabled={!rows.length||!source.data} onClick={exportKml}>导出当前筛选 KML</Button>
    </Space>
    <Loaded state={source}>{data=><>
     <p>{region}共 {data.features.length} 个原始标注，当前显示 {rows.length} 个。资料取得于 {new Date(data.capturedAt).toLocaleDateString('zh-CN')}。</p>
     <MonitoringLayoutMap api={api} focus={fuzhou} features={rows} sites={empty} points={empty} candidates={empty}
      selection={empty} circles={empty} lines={empty} picking={false} onPick={noop} onToggle={noop}
      mapLabel="原版区域图层地图" customLegend={<span>🔵 当前筛选的原版教学标注</span>}/>
     <Table<any> rowKey="id" size="small" scroll={{x:650}} dataSource={rows} columns={[
      {title:'名称',render:(_,f)=>f.properties.name},{title:'原目录',render:(_,f)=>f.properties.folder.join(' / ')},
      {title:'图形',render:(_,f)=>types[f.geometry.type]},
      {title:'操作',render:(_,f)=><Button onClick={()=>setDetail(f)}>查看坐标和来源</Button>}
     ]}/>
    </>}</Loaded>
   </div>
  </Drawer>
  <Modal className={s.mapManager} title={detail?.properties.name} open={!!detail} onCancel={()=>setDetail(null)} footer={<Button onClick={()=>setDetail(null)}>关闭</Button>}>
   {detail&&<Descriptions column={1} bordered size="small">
    <Descriptions.Item label="原站标注编号">{detail.id}</Descriptions.Item>
    <Descriptions.Item label="原目录">{detail.properties.folder.join(' / ')}</Descriptions.Item>
    <Descriptions.Item label="图形">{types[detail.geometry.type]}</Descriptions.Item>
    <Descriptions.Item label="资料来源">{source.data?.collectionName}</Descriptions.Item>
    <Descriptions.Item label="原始经纬度（可含高度）"><pre style={{maxHeight:220,overflow:'auto',whiteSpace:'pre-wrap'}}>{JSON.stringify(detail.geometry.coordinates,null,2)}</pre></Descriptions.Item>
   </Descriptions>}
  </Modal>
 </>;
}
