import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions } from '@components/common/controls';
import { Form, Input, Upload } from 'antd';

const { TextArea } = Input;

const BianZhiYingJi = ({ onFlowSorting, form, setForm }) => {
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(2);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const overviewList = [
    {
      label: '1、事故概况',
      content: (
        <Form.Item
          name="accidentProfile"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请填写事故概况' }]}
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    },
    {
      label: '2、监测目的',
      content: (
        <Form.Item
          name="monitoringPurpose"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请填写监测目的' }]}
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    }
  ];

  const contentList = [
    {
      label: '1、点位布设图',
      content: (
        <Form.Item
          name="pointLayoutDiagram"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请上传点位布设图' }]}
        >
          <Upload>
            <Button stylize={true}>上传</Button>
          </Upload>
        </Form.Item>
      )
    },
    {
      label: '2、监测项目、方法、频次',
      content: (
        <Form.Item
          name="methodFrequency"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请填写监测项目、方法、频次' }]}
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    }
  ];

  const evaluationCriteriaList = [
    {
      label: ' ',
      content: (
        <Form.Item
          name="evaluationCriteria"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请填写评价标准' }]}
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    }
  ];
  const requirementList = [
    {
      label: ' ',
      content: (
        <Form.Item
          name="requirement"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请填写监测数据及报告要求' }]}
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <div className={style['title']}>
            <Form.Item
              name="name"
              style={{ marginBottom: 0 }}
              rules={[{ required: true, message: '请填写事故监测方案名' }]}
            >
              <Input style={{ width: 200, textAlign: 'right' }} />
            </Form.Item>
            事故监测方案
          </div>
          <Descriptions
            title="一、概述"
            labelStyle={{ width: 210 }}
            list={overviewList}
            stylize={true}
            column={1}
          />
          <Descriptions
            title="二、监测内容"
            labelStyle={{ width: 210 }}
            list={contentList}
            stylize={true}
            column={1}
          />
          <Descriptions
            title="三、评价标准"
            colon={false}
            labelStyle={{ width: 210 }}
            list={evaluationCriteriaList}
            stylize={true}
            column={1}
          />
          <Descriptions
            title="四、监测数据及报告要求"
            colon={false}
            labelStyle={{ width: 210 }}
            list={requirementList}
            stylize={true}
            column={1}
          />
        </div>
        <div className={style['content-btn']}>
          <Form.Item style={{ width: '100%' }}>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              htmlType="submit"
              type="primary"
            >
              下一步
            </Button>
          </Form.Item>
        </div>
      </div>
    </Form>
  );
};

export default BianZhiYingJi;
