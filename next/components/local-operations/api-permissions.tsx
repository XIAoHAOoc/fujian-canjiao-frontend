import {Alert,Checkbox,Select,Space,Typography} from 'antd';
import s from '../../styles/manual-workspace.module.css';

export default function ApiPermissions({value=[],onChange,catalog}:any){
 const groups=catalog.apis||[],routes=catalog.endpoints||[];
 const groupKeys=new Set(groups.map(item=>item.key));
 const selectedGroups=value.filter(key=>groupKeys.has(key));
 const selectedRoutes=value.filter(key=>!groupKeys.has(key));
 const covered=selectedRoutes.filter(key=>routes.some(route=>route.key===key&&selectedGroups.includes(route.scope)));
 return <Space direction="vertical" style={{width:'100%'}}>
  <Typography.Text>功能组授权覆盖该组全部接口。需要细分时，可仅选择下面的单条接口。</Typography.Text>
  <Checkbox.Group aria-label="API功能组权限" value={selectedGroups}
   onChange={keys=>onChange([...keys,...selectedRoutes])}
   options={groups.map(item=>({value:item.key,label:item.label}))}
   style={{display:'flex',flexWrap:'wrap',gap:12}}/>
  <Typography.Text strong>单条接口权限</Typography.Text>
  <Select aria-label="单条接口权限" mode="multiple" showSearch allowClear optionFilterProp="label"
   popupClassName={s.mapManager} getPopupContainer={trigger=>trigger.parentElement!} dropdownStyle={{zIndex:1300}}
   value={selectedRoutes} onChange={keys=>onChange([...selectedGroups,...keys])} style={{width:'100%'}}
   placeholder="按功能、请求方法或接口路径搜索"
   options={routes.map(route=>({value:route.key,label:route.label}))}/>
  {!!covered.length&&<Alert type="info" message={`${covered.length} 个已选接口同时被功能组授权覆盖。取消接口勾选后，该组授权仍然有效。`}/>}
 </Space>;
}
