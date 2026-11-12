import {useState} from 'react';
import {Alert,AutoComplete,Button,Card,Checkbox,Col,Empty,Input,Modal,Popconfirm,Row,Select,Space,Table} from 'antd';

const wasteNames = ['受污染的土壤', '沾染的覆盖材料', '污水', '受污染的底泥', '其他'];
const categories = ['危险废物', '非危险废物', '待鉴别'];
const measures = {
  危险废物: ['非焚烧处置技术-物化处理技术', '非焚烧处置技术-安全填埋处置技术', '焚烧处置技术', '其他'],
  非危险废物: ['卫生填埋', '生活垃圾焚烧', '市政污水处理', '一般工业固体废物储存与处置场', '用于生产其他建筑材料', '其他'],
};
const standards = ['《污水综合排放标准》', '《危险废物焚烧污染控制标准》', '《危险废物填埋污染控制标准》', '其他'];
const options = (values: string[]) => values.map(value => ({value, label:value}));
const categoryOf = row => row.classification || '待鉴别';

export default function DisposalWaste({field, value=[], onChange, disabled}: any) {
  const [pending, setPending] = useState<string[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [showTable, setShowTable] = useState<boolean | null>(null);
  const [editor, setEditor] = useState<{index:number;row:Record<string,string>} | null>(null);
  const [error, setError] = useState('');
  const rows = value.map((row, index) => ({...row, index}));
  const names = new Set<string>(rows.map(row => row.name?.trim()).filter(Boolean));
  const additions = [...new Set(pending.map(name => name.trim()).filter(Boolean))].filter(name => !names.has(name));
  const maxRows = field.maxRows ?? 100;
  const canAdd = additions.length>0 && additions.every(name => name.length<=1000) && rows.length+additions.length<=maxRows;
  const add = () => {
    if (!canAdd) return;
    if (!rows.length) setShowTable(false);
    onChange([...value, ...additions.map(name => ({name, classification:'待鉴别'}))]);
    setPending([]);
    setSelected([]);
  };
  const move = classification => {
    onChange(value.map((row, index) => selected.includes(index) && categoryOf(row) !== classification
      ? {...row, classification, basis:''} : row));
    setSelected([]);
  };
  const edit = index => {
    const row = value[index];
    setError('');
    setEditor({index, row:{...row, classification:categoryOf(row)}});
  };
  const saveRow = () => {
    if (!editor || disabled) return;
    const name = (editor.row.name || '').trim();
    if (!name) return setError('请填写废物名称。');
    if (name !== value[editor.index].name && names.has(name)) return setError('已有同名废物。请修改名称以区分记录。');
    onChange(value.map((row, index) => index === editor.index ? {...editor.row, name} : row));
    setEditor(null);
  };
  const removeRow = () => {
    if (!editor || disabled) return;
    onChange(value.filter((_, index) => index !== editor.index));
    setSelected([]);
    setEditor(null);
  };
  return <>
    {!disabled&&<>
      <Alert type="info" showIcon message="添加废物后先列为待鉴别。请按鉴别资料移动分类，并在处置表补充依据。"/>
      <Space wrap style={{margin:'12px 0'}}>
        <Select aria-label="选择或填写废物名称" mode="tags" value={pending} onChange={setPending}
          maxTagCount="responsive" maxLength={1000} style={{width:'min(420px, 76vw)'}} placeholder="选择原版废物，或输入名称后按回车"
          options={options(wasteNames).filter(option => !names.has(option.value))}/>
        <Button type="primary" disabled={!canAdd} onClick={add}>加入分类清单</Button>
      </Space>
      <Row gutter={[12,12]}>
        {['待鉴别','危险废物','非危险废物'].map(classification => {
          const entries = rows.filter(row => categoryOf(row) === classification);
          return <Col xs={24} md={8} key={classification}><Card size="small" title={`${classification}（${entries.length}）`}>
            {entries.length ? <Space direction="vertical" style={{width:'100%'}}>{entries.map(row => <div key={row.index}>
              <Checkbox checked={selected.includes(row.index)} onChange={event => setSelected(current => event.target.checked
                ? [...current,row.index] : current.filter(index => index !== row.index))}>{row.name || '未填写名称'}</Checkbox>
              <Button type="link" size="small" aria-label={`编辑${row.name || '废物'}处置记录`} onClick={() => edit(row.index)}>编辑</Button>
            </div>)}</Space> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无废物"/>}
          </Card></Col>;
        })}
      </Row>
      {rows.length>0&&<>
        <Space wrap style={{marginTop:12}}>
          {categories.map(category => <Button key={category} disabled={!selected.some(index => categoryOf(value[index]) !== category)}
            onClick={() => move(category)}>移至{category}</Button>)}
          <Button type="primary" onClick={() => setShowTable(true)}>生成处置表</Button>
        </Space>
        <p>更改分类后需重新填写鉴别依据，并复核处置措施和标准。</p>
      </>}
    </>}
    {(disabled||(showTable??rows.length>0))&&<Table rowKey="index" size="small" pagination={false} scroll={{x:1020}} dataSource={rows}
      columns={[
        ...field.columns.map(column => ({title:column.label, dataIndex:column.key,
          render:(entry,row) => <span style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{(column.key==='classification'?categoryOf(row):entry)||'—'}</span>})),
        ...(!disabled?[{title:'操作', render:(_,row) => <Button size="small" onClick={() => edit(row.index)}>编辑处置</Button>}]:[]),
      ]}/>}
    <Modal title="编辑废物处置记录" open={!!editor&&!disabled} onCancel={() => setEditor(null)} onOk={saveRow} okText="更新处置表"
      footer={<Space wrap><Popconfirm title="从当前草稿移除此条废物记录？" onConfirm={removeRow}><Button danger>从清单移除</Button></Popconfirm><Button onClick={()=>setEditor(null)}>取消</Button><Button type="primary" onClick={saveRow}>更新处置表</Button></Space>}
      bodyStyle={{maxHeight:'65vh',overflowY:'auto'}}>
      {error&&<Alert type="error" message={error}/>}
      {editor&&field.columns.map(column => {
        const {key,label} = column;
        const value = editor.row[key] || '';
        const change = value => setEditor(current => current&&({ ...current, row:{...current.row, [key]:value,
          ...(key==='classification'&&value!==current.row.classification?{basis:''}:{})} }));
        const candidates = key==='measure'?measures[editor.row.classification]:key==='standard'?standards:undefined;
        return <label key={key} style={{display:'block',marginBottom:10}}>{label}{column.required?' *':''}
          {key==='classification'?<Select aria-label={label} style={{width:'100%'}} value={value} onChange={change} options={options(categories)}/>:
           candidates?<AutoComplete aria-label={label} style={{width:'100%'}} value={value} onChange={change} maxLength={12000}
             options={options(candidates)} filterOption={(input, option)=>String(option?.value||'').includes(input)} placeholder="选择原版候选或手工填写"/>:
           key==='name'?<Input aria-label={label} value={value} maxLength={1000} onChange={event=>change(event.target.value)}/>:
           <Input.TextArea aria-label={label} value={value} maxLength={12000} rows={2} onChange={event=>change(event.target.value)}/>}
        </label>;
      })}
    </Modal>
  </>;
}
