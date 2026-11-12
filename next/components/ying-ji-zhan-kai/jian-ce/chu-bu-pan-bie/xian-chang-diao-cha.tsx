import React, { useEffect, useState, useRef, Fragment, Children } from 'react';
import style from './index.module.css';
import { Button, Descriptions } from '@components/common/controls';
import { Input, Form, Upload } from 'antd';

const { TextArea } = Input;


const XianChangDiaoCha = ({ onFlowSorting, form, setForm }) => {
  const list = [
    {
      label: <span style={{ color: "white" }}>调查人员</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写调查人员' }]}
          name="investigator"
          style={{marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },
    {
      label: <span style={{ color: "white" }}>记录人</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写记录人' }]}
          name="recorder"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },
    {
      label: <span style={{ color: "white" }}>突发环境事件地点</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写突发环境事件地点' }]}
          name="locationOfSuddenEvent"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },
    {
      label: <span style={{ color: "white" }}>地理坐标</span>,
      span: 1,
      children: [
        {
          label: <span style={{ color: "white" }}>东经</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写东经' }]}
              name="eastLongitude"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>北纬</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写北纬' }]}
              name="northLatitude"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        }
      ]
    },
    {
      label: <span style={{ color: "white" }}>到达现场时间</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写到达现场时间' }]}
          name="arrivalTimeAtScene"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },
    {
      label: <span style={{ color: "white" }}>气象参数</span>,
      span: 1,
      children: [
        {
          label: <span style={{ color: "white" }}>风向</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写风向' }]}
              name="windDirection"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>风速</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写风速' }]}
              name="windSpeed"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>温度</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写温度' }]}
              name="temperature"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>大气压</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写大气压' }]}
              name="atmosphericPressure"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>降水</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写降水' }]}
              name="precipitation"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}} />
            </Form.Item>
          ),
          span: 2
        }
      ]
    },
    {
      label: <span style={{ color: "white" }}>纳污地表水情况</span>,
      span: 1,
      children: [
        {
          label: <span style={{ color: "white" }}>流向</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写流向' }]}
              name="flowDirection"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>流速（量）</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写流速（量）' }]}
              name="flowRate"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        }
      ]
    },
    {
      label: <span style={{ color: "white" }}>纳污地下水情况</span>,
      span: 1,
      children: [
        {
          label: <span style={{ color: "white" }}>水情况坐标</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写水情况坐标' }]}
              name="waterConditionsCoordinates"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        },
        {
          label: <span style={{ color: "white" }}>水井标高</span>,
          content: (
            <Form.Item
              rules={[{ required: true, message: '请填写水井标高' }]}
              name="waterWellElevation"
              style={{ marginBottom: 0 }}
            >
              <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
            </Form.Item>
          ),
          span: 1
        }
      ]
    },
    {
      label: <span style={{ color: "white" }}>突发环境事件发生时间、起因</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写突发环境事件发生时间、起因' }]}
          name="eventOccurrenceTimeAndCause"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>污染物泄漏调查</span>,
      content: (
        <Form.Item
          help={<span style={{ color: "#ccc" }}>污染物的泄漏量、泄漏面积、泄漏形式与持续时间：污染物特性（种类及其污染物的物理、化学和生物特性)；污染物危害性（毒性、迁移性、腐蚀性、易燃性、易爆性等）</span>}
          rules={[{ required: true, message: '请填写污染物泄漏调查' }]}
          name="possibleAssociatedSubstancess"
          style={{ marginBottom: 0 }}
          validateStatus="validating"
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>可能的伴生物质、衍生污染物或次生污染物</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写可能的伴生物质、衍生污染物或次生污染物' }]}
          name="possibleAssociatedSubstances"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>环境敏感点情况</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写环境敏感点情况' }]}
          name="environmentalSensitivePointsStatus"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>现场环境及敏感点示意图</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请上传现场环境及敏感点示意图' }]}
          name="siteEnvironmentAndSensitivePointsDiagram"
          style={{ marginBottom: 0 }}
        >
          <Upload>
            <Button stylize={true}>上传</Button>
          </Upload>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>其他相关信息</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写其他相关信息' }]}
          name="otherRelatedInformation"
          style={{ marginBottom: 0 }}
        >
          <TextArea rows={1} style={{border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    }
  ];

  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(2);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <Descriptions
            bordered
            labelStyle={{ width: 200 }}
            list={list}
            stylize={true}
            column={2}
          />
        </div>
        <div className={style['content-btn']}>
          <Form.Item rules={[{ required: true }]} style={{ width: '100%' }}>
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



export default XianChangDiaoCha;
