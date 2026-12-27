import type {ReactNode} from 'react';
import {Button,Card,Space} from 'antd';
import s from '../../styles/student-tool-workbench.module.css';
const engine=require('../../../local/student-tool-workbench.cjs');
export type ToolId='monitoring'|'reader'|'replay'|'controlled'|'recap'|'board';
export type WorkbenchState={scope:string;active:ToolId|null;visited:ToolId[];last:ToolId|null};
export type ToolAvailability={id:ToolId;label:string;group:string;ready:boolean;detail:string};
type Panel=ToolAvailability&{visible:boolean;mount:boolean};
type Props={id:string;scope:string;state:WorkbenchState;tools:ToolAvailability[];
  onSelect:(id:ToolId)=>void;onClose:()=>void;onReturn?:()=>void;panels:Record<ToolId,ReactNode>};
const groups=['监测判读','模型探索','证据与结论'];

export default function StudentToolWorkbench({id,scope,state,tools,onSelect,onClose,onReturn,panels}:Props){
  const items:Panel[]=engine.panels(state,scope,tools);
  const active=items.find(item=>item.visible);
  return <section id={id} tabIndex={-1} className={s.region} aria-label="专业实训工具台">
    <Card title="专业实训工具台" className={s.card} extra={<Space wrap>{onReturn&&<Button size="small" onClick={onReturn}>返回探索路线</Button>}{active&&<Button size="small" onClick={()=>{onClose();document.getElementById(id)?.focus({preventScroll:true});}}>收起工具</Button>}</Space>}>
      <p className={s.note}>选择工具进行探索；切换保留本页操作。只有明确选用监测记录才会改变正式引用。</p>
      <div className={s.groups} aria-label="选择实训工具">
        {groups.map(group=><div className={s.group} key={group} role="group" aria-label={group}>
          <h3>{group}</h3>
          {items.filter(item=>item.group===group).map(item=><button type="button" key={item.id}
            className={s.tool} aria-pressed={item.visible} aria-controls={id+'-'+item.id} disabled={!item.ready}
            onClick={()=>onSelect(item.id)}>
            <strong>{item.label}</strong><span>{item.detail}</span>
          </button>)}
        </div>)}
      </div>
      {items.map(item=><section key={item.id} id={id+'-'+item.id} className={s.panel} tabIndex={-1} hidden={!item.visible} aria-label={item.label}>
        {item.visible&&<h3 className={s.panelTitle}>{item.label}</h3>}
        {item.visible&&!item.ready&&<p role="status" className={s.note}>{item.detail}。可选择其他可用工具。</p>}
        {item.mount?panels[item.id]:null}
      </section>)}
    </Card>
  </section>;
}
