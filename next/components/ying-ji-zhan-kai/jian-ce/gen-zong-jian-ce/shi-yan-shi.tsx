import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions } from '@components/common/controls';
import { Form, Input, Upload } from 'antd';

const { TextArea } = Input;

const ShiYanShi = ({ onFlowSorting, form, setForm }) => {
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(4);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const list1 = [
    {
      label: '一、环境空气监测结果',
      content:
        '环境空气污染物监测结果，通常以标准状况下的质量浓度（mg/m3或μg/m3）表示；在实际工作时，有时也用空气中的体积分数（×10-6）表示气体污染物浓度。',
      span: 3
    },
    {
      label: '污染物浓度',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写污染物浓度' }]}
          name="pollutantConcentration"
          style={{ marginBottom: 0 }}
        >
          <Input />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '监测数据平均值',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写监测数据平均值' }]}
          name="averageMonitoringData"
          style={{ marginBottom: 0 }}
        >
          <Input />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '超标倍数计算',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写超标倍数计算' }]}
          name="exceedanceMultipleCalculation1"
          style={{ marginBottom: 0 }}
        >
          <Input />
        </Form.Item>
      ),
      span: 1
    }
  ];

  const list2 = [
    {
      label: '二、水和污水监测结果',
      content:
        '水和污水分析结果用mg/L表示，浓度较小时，则以μg/L表示，浓度很大时，例如COD 12345mg/L应以1.23×104mg/L表示，亦可用百分数(%)表示（注明m/v或m/m）。底质分析结果用mg/kg（干基）或μg/kg（干基）表示。总硬度用CaCO3mg/L表示。',
      span: 3
    },
    {
      content: (
        <div
          dangerouslySetInnerHTML={{
            __html:
              '对低于分析方法检出限的有效测定结果，按以下原则进行数据处理：\na）日均浓度值统计时以 1/2 方法检出限参与计算；\nb）总量统计时按 HJ/T 92 执行；\nc）对于某一类污染物的测定，如果每个分项项目的监测结果均小于方法检出限，在填 报总量的结果时，可表述为“未检出”检并备注出每个分项项目的方法检出限；当 其中某一个或某几个分项的监测结果大于方法检出限时，总量的结果为所有分项之 和,低于方法检出限的分项以 0 计。'.replace(
                /\n/g,
                '<br/>'
              )
          }}
        ></div>
      ),
      span: 3
    },
    {
      label: '检出浓度',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写检出浓度' }]}
          name="detectionConcentration"
          style={{ marginBottom: 0 }}
        >
          <Input />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '超标倍数计算',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写超标倍数计算' }]}
          name="exceedanceMultipleCalculation2"
          style={{ marginBottom: 0 }}
        >
          <Input />
        </Form.Item>
      ),
      span: 1
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          突发环境事件应急监测结果可用定性、半定量或定量的监测结果来表示。定性监测结果可用“检出”或“未检出”来表示；半定量监测结果可给出测定结果或测定结果范围；定量监测结果应给出测定结果并注明其检出限，超出相应评价标准或要求的，还应明确超标倍数。
          <Descriptions
            title="大气分析"
            labelStyle={{ width: 180 }}
            list={list1}
            stylize={true}
            column={3}
          />
          <Descriptions
            title="水分析"
            labelStyle={{ width: 180 }}
            list={list2}
            stylize={true}
            column={3}
          />
        </div>
        <div className={style['content-btn']}>
          <Form.Item
            rules={[{ required: true, message: '请上传点位布设图' }]}
            style={{ width: '100%' }}
          >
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

export default ShiYanShi;
