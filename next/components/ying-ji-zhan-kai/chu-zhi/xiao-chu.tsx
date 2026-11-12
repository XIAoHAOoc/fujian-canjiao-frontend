import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Select, Space } from 'antd';
import { Button, Descriptions, Radio, Checkbox } from '@components/common/controls';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';

const { TextArea } = Input;

const KongZhi = ({ onFlowSorting, form, setForm }) => {
  const [save, setSave] = useState(false);
  const onSave = () => {
    setSave(true);
  };

  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    const procedures = value?.name
      ?.map((item, i) => {
        return `消除措施${i + 1}：${item.measure || ''}; 实施步骤：${item.procedure || ''}`;
      })
      .join('\n');
    const suppliess = value?.name
      ?.map((item, i) => {
        return `消除措施${i + 1}：${item.measure || ''}; 应急物资：${item.supplies || ''}`;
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
      onFlowSorting(6);
    }
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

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
                        label={`消除措施${key + 1}`}
                        name={[name, 'measure']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Select
                          allowClear={true}
                          style={{ width: 200 }}
                          options={[
                            { label: '撇取法', value: '撇取法' },
                            { label: '清淤', value: '清淤' },
                            { label: '氧化技术', value: '氧化技术' },
                            { label: '化学还原法', value: '化学还原法' },
                            { label: '混凝-沉淀法', value: '混凝-沉淀法' },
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
                            { label: '确定泄漏量', value: '确定泄漏量' },
                            { label: '确定药剂', value: '确定药剂' },
                            { label: '划定实施区域', value: '划定实施区域' },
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
          <Descriptions list={list} stylize={true} column={1} />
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
