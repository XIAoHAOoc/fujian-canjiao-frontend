import {Alert,AutoComplete,Card,Select,Table} from 'antd';

// The choices below come from kong-zhi.tsx, jie-liu.tsx and xiao-chu.tsx.
const commonMaterials = ['胶黏剂', '密封胶', '楔子', '其他'];
const choices = {
  control: {
    measure: ['工艺控制', '堵漏', '转移', '点燃', '倒锥', '其他'],
    procedure: ['关阀断料', '火炬放空', '紧急停车', '其他'],
  },
  interception: {
    measure: ['修筑围堤', '挖掘沟槽/人工导流', '修筑水坝', '设置表面水栅', '其他'],
    procedure: ['确定待打捞量', '确定打捞条件', '划定围堵区域', '选取执行工具', '其他'],
  },
  elimination: {
    measure: ['撇取法', '清淤', '氧化技术', '化学还原法', '混凝-沉淀法', '其他'],
    procedure: ['确定泄漏量', '确定药剂', '划定实施区域', '其他'],
  },
};

export function disposalChoice(step: string, field: string): string[] | undefined {
  if (!Object.hasOwn(choices, step)) return undefined;
  if (field === 'materials') return commonMaterials;
  return field === 'measure' || field === 'procedure' ? choices[step][field] : undefined;
}

export function DisposalChoices({options, field, label, value, onChange, children}: any) {
  const candidates = options.map(value => ({value, label:value}));
  if (field === 'measure') return <AutoComplete aria-label={label} value={value || ''}
    maxLength={1000} onChange={onChange} style={{width:'100%'}} options={candidates}
    filterOption={(input, option) => String(option?.value || '').includes(input)} placeholder="选择原版候选或填写名称"/>;

  const lines = (value || '').split(/\r?\n/);
  const append = selected => [value, selected].filter(Boolean).join(value?.endsWith('\n') ? '' : '\n');
  return <>
    <Select aria-label={`${label}候选`} style={{width:'100%', marginBottom:8}} placeholder="从原版候选追加"
      value={null} options={candidates.map(candidate => ({...candidate, disabled:append(candidate.value).length > 12000 || lines.some(line => line.trim() === candidate.value)}))}
      onChange={selected => onChange(append(selected))}/>
    {children}
  </>;
}

export function DisposalMeasureSummary({rows}: {rows?: any[]}) {
  const entries = (rows || []).map((row, index) => ({...row, number:index + 1}))
    .filter(row => row.measure || row.procedure || row.materials);
  if (!entries.length) return null;
  const render = value => <span style={{whiteSpace:'pre-wrap', overflowWrap:'anywhere'}}>{value || '待填写'}</span>;
  return <Card title="实施步骤与应急物资汇总" size="small" style={{marginTop:16}}>
    <Alert type="info" showIcon message="汇总随表单更新。保存草稿后，措施、步骤、物资和判断依据会进入本次实训记录。"/>
    <Table size="small" rowKey="number" pagination={false} scroll={{x:660}} dataSource={entries} columns={[
      {title:'序号', dataIndex:'number', width:64},
      {title:'措施', dataIndex:'measure', width:150, render},
      {title:'实施步骤', dataIndex:'procedure', render},
      {title:'应急物资', dataIndex:'materials', render},
    ]}/>
  </Card>;
}
