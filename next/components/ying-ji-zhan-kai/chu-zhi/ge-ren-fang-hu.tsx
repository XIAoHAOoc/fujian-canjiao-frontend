import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Select } from 'antd';
import { Button, Descriptions, Radio, Checkbox } from '@components/common/controls';

const { TextArea } = Input;

const GeRenFangHu = ({
  onFlowSorting,
  form,
  setForm,
  eventType,
  setEventType,
  equipment,
  onEquipment
}) => {
  const eventTypeItems = [
    { id: '火灾爆炸', name: '火灾爆炸' },
    { id: '泄漏', name: '泄漏' },
    { id: '火灾爆炸、泄漏', name: '火灾爆炸、泄漏' }
  ];

  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(2);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const onEventType = (e) => {
    setEventType(e.target.value);
  };

  const list1 = [
    {
      label: '事件类型',
      content: (
        <Radio stylize={true} items={eventTypeItems} value={eventType} onChange={onEventType} />
      )
    }
  ];

  const list2 = [
    {
      label: '个人防护装备',
      content: (
        <Select
          mode="multiple"
          allowClear={true}
          style={{ width: 300 }}
          options={[
            { label: '头盔', value: '头盔' },
            { label: '防护镜', value: '防护镜' },
            { label: '防护服', value: '防护服' },
            { label: '防护靴', value: '防护靴' },
            { label: '防护手套', value: '防护手套' }
          ]}
          value={equipment}
          onChange={onEquipment}
        />
      )
    }
  ];

  const list3 = [
    {
      label: '解析',
      content: '高浓度时接触可戴化学安全防护眼镜、建议佩戴防毒面具、戴防化学品手部防护-手套。'
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <Descriptions labelStyle={{ width: 100 }} list={list1} stylize={true} column={1} />
          {eventType ? (
            <Descriptions labelStyle={{ width: 100 }} list={list2} stylize={true} column={1} />
          ) : null}
          {equipment ? (
            <Descriptions labelStyle={{ width: 100 }} list={list3} stylize={true} column={1} />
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

export default GeRenFangHu;
