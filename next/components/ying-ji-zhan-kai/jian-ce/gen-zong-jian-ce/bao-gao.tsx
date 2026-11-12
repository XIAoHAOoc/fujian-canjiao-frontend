import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions } from '@components/common/controls';
import { Form, Input, Upload, message } from 'antd';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';

const { TextArea } = Input;

const BianZhiYingJi = ({ route, form, setForm }) => {
  const navigate = useNavigate();
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    navigate(route?.parent?.children?.[2]?.path);
    message.success('结束跟踪监测');
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const list = [
    {
      label: '事件基本情况',
      content: (
        <Form.Item
          name="eventOverview"
          style={{ marginBottom: 0 }}
          initialValue={
            '××河下游××至××段的全部水电站和水坝均已关闭，××电站至××沟坝之间构筑完成××道临时拦截坝。应急处置组按照工作方案于××日××时开始稀释放流作业，通过事发地下游××km电站内的清水和临时坝拦截的受污染水体按一定比例放流，逐级稀释降低污染团的浓度，截至目前稀释放流作业已持续××小时。'
          }
          rules={[{ required: true, message: '请填写事件基本情况' }]}
        >
          <TextArea style={{ width: 1000 }} rows={8} />
        </Form.Item>
      )
    },
    {
      label: '监测工作情况',
      content: (
        <Form.Item
          name="monitoringWorkStatus"
          style={{ marginBottom: 0 }}
          initialValue={
            '2015年××月××日××时，应急监测组按照第××期监测方案完成了××期应急监测，继续监控稀释放流作业期间，××至××段的水质变化情况。本期应急监测在××至××约××km河段布设了××个断面，重点监控断面为××、××、××，主要监测项目为总磷，监测频次为××，监测点位表、监测点位图、监测数据表、监测趋势图等见附件。截至目前，应急监测组累计出动监测人员××人次，采集样品××个，报出应急监测数据××个。'
          }
          rules={[{ required: true, message: '请填写监测工作情况' }]}
        >
          <TextArea style={{ width: 1000 }} rows={8} />
        </Form.Item>
      )
    },
    {
      label: '监测结论与建议',
      content: (
        <Form.Item
          name="monitoringConclusionAndRecommendations"
          style={{ marginBottom: 0 }}
          initialValue={
            '本次应急监测按照《地表水环境质量标准》（GB 3838-2002）Ⅲ类标准评价。××月××日××时，监测数据表明，高浓度污染团正在通过××电站，该电站出水总磷浓度持续超标，最大浓度××mg/L，最大××倍。通过对××时至××时期间共××期的监测数据分析，推测高浓度污染团大致位于××至××之间，长度约××km，污染带前锋已抵达××附近，正以约××的速度向下迁移。从目前的污染团迁移降解趋势看，预计污染团抵达××水库时，总磷浓度将超过标准限值。建议××时停止××电站放流作业，同时关闭××、××电站，在××电站坝下修筑临时坝，准备下一梯度的稀释放流。下一步，应急监测组将对××至××段加密监测，密切监控污染团浓度和位置，同时加强与应急处置作业的协同配合，第一时间调整下一应急处置作业期间的应急监测方案。'
          }
          rules={[{ required: true, message: '请填写监测结论与建议' }]}
        >
          <TextArea style={{ width: 1000 }} rows={8} />
        </Form.Item>
      )
    },
    {
      label: '附件',
      content: (
        <Form.Item
          name="attachments"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请上传附件' }]}
        >
          <Upload>
            <Button stylize={true}>上传</Button>
          </Upload>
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
              name="name1"
              style={{ marginBottom: 0 }}
              rules={[{ required: true, message: '请填写事故监测报告' }]}
            >
              <Input style={{ width: 200, textAlign: 'right' }} />
            </Form.Item>
            事故监测报告-第
            <Form.Item
              name="name2"
              style={{ marginBottom: 0 }}
              rules={[{ required: true, message: '请填写该报告的期数' }]}
            >
              <Input style={{ width: 200 }} />
            </Form.Item>
            期
          </div>
          <Descriptions labelStyle={{ width: 150 }} list={list} stylize={true} column={1} />
        </div>
        <div className={style['content-btn']}>
          <Form.Item style={{ width: '100%' }}>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              htmlType="submit"
              type="primary"
            >
              应急监测终止
            </Button>
          </Form.Item>
        </div>
      </div>
    </Form>
  );
};

export default BianZhiYingJi;
