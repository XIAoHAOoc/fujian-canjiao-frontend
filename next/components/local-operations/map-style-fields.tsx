import {Form,Input,InputNumber,Switch} from 'antd';
import s from '../../styles/manual-workspace.module.css';
function StyleFields({prefix,title}:any){
 return <><h4>{title}</h4><div className={s.fieldGrid}>
  {[['lineColor','线条颜色'],['fillColor','填充颜色'],['pointColor','点符号颜色'],['labelColor','点名称颜色']].map(([key,label])=><Form.Item key={key} name={[prefix,key]} label={title+label} rules={[{required:true},{pattern:/^#[0-9a-f]{6}$/i,message:'填写#RRGGBB颜色'}]}><Input aria-label={title+label} type="color"/></Form.Item>)}
  {[['lineOpacity','线条不透明度',1],['fillOpacity','填充不透明度',1],['pointOpacity','点符号不透明度',1],['labelOpacity','点名称不透明度',1],['lineWidth','线宽（px）',100],['pointScale','点符号缩放',10],['labelScale','点名称缩放',10]].map(([key,label,max])=><Form.Item key={String(key)} name={[prefix,String(key)]} label={title+label} rules={[{required:true}]}><InputNumber aria-label={title+label} min={0} max={Number(max)} step={Number(max)===1?.1:1} style={{width:'100%'}}/></Form.Item>)}
  <Form.Item name={[prefix,'fill']} label={title+'显示填充'} valuePropName="checked"><Switch aria-label={title+'显示填充'}/></Form.Item>
  <Form.Item name={[prefix,'outline']} label={title+'显示边界'} valuePropName="checked"><Switch aria-label={title+'显示边界'}/></Form.Item>
 </div></>;
}
export default function MapStyleFields(){
 return <><Form.Item name="customStyle" label="使用自定义或导入样式" valuePropName="checked"><Switch aria-label="使用自定义或导入样式"/></Form.Item>
  <Form.Item noStyle shouldUpdate={(a,b)=>a.customStyle!==b.customStyle}>{form=>form.getFieldValue('customStyle')&&<>
   <p>不透明度0表示透明，1表示不透明。颜色与用途分类分别保存。关闭此开关并保存，会恢复按本地用途显示，同时清除高亮样式。</p>
   <StyleFields prefix="style" title="普通状态 · "/>
   <Form.Item name="customHighlight" label="使用鼠标经过/键盘聚焦高亮" valuePropName="checked"><Switch aria-label="使用鼠标经过/键盘聚焦高亮"/></Form.Item>
   <Form.Item noStyle shouldUpdate={(a,b)=>a.customHighlight!==b.customHighlight}>{f=>f.getFieldValue('customHighlight')&&<StyleFields prefix="highlightStyle" title="高亮状态 · "/>}</Form.Item>
  </>}</Form.Item>
 </>;
}
