import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Select, Space } from 'antd';
import { Button, Descriptions, Radio, Checkbox } from '@components/common/controls';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';

const { TextArea } = Input;

const KongZhi = ({
  onFlowSorting,
  form,
  setForm,
  conversion,
  setConversion,
  cutoff,
  setCutoff,
  pool,
  setPool
}) => {
  const [save, setSave] = useState(false);
  const onSave = () => {
    setSave(true);
  };

  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    const procedures = value?.name
      ?.map((item, i) => {
        return `防扩散措施${i + 1}：${item.measure || ''}; 实施步骤：${item.procedure || ''}`;
      })
      .join('\n');
    const suppliess = value?.name
      ?.map((item, i) => {
        return `防扩散措施${i + 1}：${item.measure || ''}; 应急物资：${item.supplies || ''}`;
      })
      .join('\n');
    formData.setFieldsValue({
      ...value,
      suppliess,
      procedures
    });
    setForm({
      ...value,
      suppliess,
      procedures
    });
    setSave(false);
    if (!save) {
      onFlowSorting(5);
    }
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const conversionItems = [
    { id: 1, name: '关闭' },
    { id: 2, name: '开启' }
  ];

  const cutoffItems = [
    { id: 1, name: '关闭' },
    { id: 2, name: '开启' }
  ];

  const onConversion = (e) => {
    setConversion(e.target.value);
    setPool(undefined);
  };

  const onCutoff = (e) => {
    setCutoff(e.target.value);
    setPool(undefined);
  };
  const situationList = [
    {
      label: '应急转换阀',
      content: (
        <Radio stylize={true} items={conversionItems} value={conversion} onChange={onConversion} />
      ),
      span: 1
    },
    {
      label: '雨水截止阀',
      content: <Radio stylize={true} items={cutoffItems} value={cutoff} onChange={onCutoff} />,
      span: 1
    }
  ];

  const onPool = () => {
    setPool(conversion == 2 && cutoff == 1);
  };

  const list = [
    {
      content: (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <Form.List name="name">
            {(fields, { add, remove }) => {
              if (fields.length == 0)
                fields = [
                  {
                    name: 0,
                    key: 0,
                    isListField: true,
                    fieldKey: 0
                  }
                ];
              return (
                <>
                  {fields.map(({ key, name, ...restField }) => (
                    <Space key={key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                      <Form.Item
                        {...restField}
                        label={`防扩散措施${key + 1}`}
                        name={[name, 'measure']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Select
                          allowClear={true}
                          style={{ width: 200 }}
                          options={[
                            { label: '修筑围堤', value: '修筑围堤' },
                            { label: '挖掘沟槽/人工导流', value: '挖掘沟槽/人工导流' },
                            { label: '修筑水坝', value: '修筑水坝' },
                            { label: '设置表面水栅', value: '设置表面水栅' },
                            { label: '其他', value: '其他' }
                          ]}
                        />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        label="实施步骤"
                        name={[name, 'procedure']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Select
                          mode="multiple"
                          allowClear={true}
                          style={{ width: 200 }}
                          options={[
                            { label: '确定待打捞量', value: '确定待打捞量' },
                            { label: '确定打捞条件', value: '确定打捞条件' },
                            { label: '划定围堵区域', value: '划定围堵区域' },
                            { label: '选取执行工具', value: '选取执行工具' },
                            { label: '其他', value: '其他' }
                          ]}
                        />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        label="应急物资"
                        name={[name, 'supplies']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Select
                          mode="multiple"
                          allowClear={true}
                          style={{ width: 200 }}
                          options={[
                            { label: '胶黏剂', value: '胶黏剂' },
                            { label: '密封胶', value: '密封胶' },
                            { label: '楔子', value: '楔子' },
                            { label: '其他', value: '其他' }
                          ]}
                        />
                      </Form.Item>
                      {key == 0 ? null : <MinusCircleOutlined onClick={() => remove(name)} />}
                    </Space>
                  ))}
                  <Form.Item>
                    <div style={{ display: 'flex' }}>
                      <Button stylize={true} onClick={() => add()} style={{ marginRight: 10 }}>
                        <PlusOutlined />
                        新增
                      </Button>
                      <Button type="primary" htmlType="submit" stylize={true} onClick={onSave}>
                        保存
                      </Button>
                    </div>
                  </Form.Item>
                </>
              );
            }}
          </Form.List>
        </div>
      )
    },
    {
      label: '实施步骤',
      content: (
        <Form.Item name="procedures" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 780 }} rows={3} />
        </Form.Item>
      )
    },
    {
      label: '应急物资',
      content: (
        <Form.Item name="suppliess" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 780 }} rows={3} />
        </Form.Item>
      )
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <Descriptions list={situationList} stylize={true} column={1} />
          {conversion && cutoff ? (
            <Fragment>
              <Button
                type="primary"
                stylize={true}
                style={{ margin: '10px 0 16px 0' }}
                onClick={onPool}
              >
                {conversion == 2 && cutoff == 1 ? '进入应急池，污水截流在厂区内' : '可能进入水环境'}
              </Button>
              {pool ? (
                <div className={style['home-img']}>
                  <div className={style['home-img-item']}>
                    环境应急水池的设计，可根据《事故状态下水体污染的预防与控制技术要求》、《水体污染防控紧急措施涉及导则》、《化工建设项目环境保护设计规范》等。
                    <br />
                    根据不同行业规范和排放标准。
                    <br />
                    <br />
                    根据国家标准《化工建设项目环境保护设计规范》
                    <br />
                    V总=(V1+V2+V雨) max-V3
                    <br />
                    V2—扑灭火灾所需用水量和保护邻近设备或储罐(最少3个)的喷淋水量；
                    <br />
                    V雨—发生事故时可能进入该废水收集系统的最大降雨量。
                    <br />
                    <br />
                    确保事故排水收集设施在事故状态下能顺利收集泄漏物和消防水，日常保持足够的事故排水缓冲容量；且通过协议单位或自建管线，能将所收集废水送至厂区内污水处理设施处理
                  </div>
                  <div className={style['home-img-item']}>
                    截流措施：装置围堰与罐区防火堤（围堰）外设排水切换阀，正常情况下通向雨水系统的阀门关闭，通过事故存液池、应急事故水池、清净废水排放缓冲池或污水处理系统的阀门打开；
                    <br />
                    雨水排水系统风险防控措施：池出水管上设置切断阀，正常情况下阀门关闭，防止受污染的雨水外排；池内设有提升设施或通过自流，能将所收集物送至厂区内污水处理设施处理。
                  </div>
                </div>
              ) : pool === false ? (
                <Descriptions list={list} stylize={true} column={1} />
              ) : null}
            </Fragment>
          ) : null}
        </div>
        <div className={style['content-btn']}>
          <Form.Item style={{ width: '100%' }}>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              htmlType="submit"
              type="primary"
            >
              确定
            </Button>
          </Form.Item>
        </div>
      </div>
    </Form>
  );
};

export default KongZhi;
