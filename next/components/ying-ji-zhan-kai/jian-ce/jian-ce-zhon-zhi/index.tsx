import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Upload, message } from 'antd';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';
import { Button, Descriptions, Radio, Checkbox } from '@components/common/controls';

const { TextArea } = Input;

const FjcjJianCeZhonZhi = ({ route }) => {
  const navigate = useNavigate();

  const eventTypeItems = [
    { id: 1, name: '突发水环境事件' },
    { id: 2, name: '其他突发环境事件' }
  ];

  const checkbOptions1 = [
    '最近一次应急监测方案中，全部监测点位特征污染物的48h连续监测结果均达到评价标准或要求',
    '最近一次应急监测方案中，全部监测点位特征污染物的48h连续监测结果均恢复到本底值或背景点位水平',
    '应急专家组认为可以终止的情形',
    '不符合以上情形'
  ];

  const checkbOptions2 = [
    '最近一次应急监测方案中全部监测断面（点位）特征污染物的连续3次以上监测结果均达到评价标准或要求',
    '最近一次应急监测方案中全部监测断面（点位）特征污染物的连续3次以上监测结果均恢复到本底值或背景点位水平',
    '应急专家组认为可以终止的情形',
    '不符合以上情形'
  ];

  const terminationItems = [
    { id: '是', name: '是' },
    { id: '否', name: '否' }
  ];

  const [termination, setTermination] = useState('是');

  const onTermination = (e) => {
    setTermination(e.target.value);
  };

  const onFinish = (value) => {
    navigate(
      termination === '是' ? route?.parent?.children?.[0]?.path : route?.parent?.children?.[1]?.path
    );
    message.success(termination === '是' ? '结束' : '继续执行应急监测');
  };

  const [eventType, setEventType] = useState(1);
  const onEventType = (e) => {
    setEventType(e.target.value);
  };

  const [eventTypeValue, setEventTypeValue] = useState(undefined);
  const onChange = (value) => {
    setEventTypeValue(value);
  };

  const list1 = [
    {
      content: (
        <Form.Item
          rules={[{ required: true, message: '请选择事件类型' }]}
          style={{ marginBottom: 0 }}
        >
          <Radio stylize={true} items={eventTypeItems} value={eventType} onChange={onEventType} />
        </Form.Item>
      )
    }
  ];

  const list2 = [
    {
      content: (
        <Form.Item
          rules={[{ required: true, message: '请选择现场情况' }]}
          name="siteConditions"
          style={{ marginBottom: 0 }}
        >
          <Checkbox
            style={{ display: 'flex', flexDirection: 'column' }}
            stylize={true}
            options={eventType == 1 ? checkbOptions1 : checkbOptions2}
            onChange={onChange}
            value={eventTypeValue}
          />
        </Form.Item>
      )
    }
  ];

  const list3 = [
    {
      content: (
        <Form.Item
          rules={[{ required: true, message: '请选择是否同意终止应急响应或批准应急监测终止建议' }]}
          style={{ marginBottom: 0 }}
        >
          <Radio
            stylize={true}
            items={terminationItems}
            onChange={onTermination}
            value={termination}
          />
        </Form.Item>
      )
    }
  ];

  const list4 = [
    {
      label: '事件基本情况',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写事件基本情况' }]}
          name="eventOverview"
          style={{ marginBottom: 0 }}
          initialValue={
            '（一）事件基本情况。主要阐述与环境影响有关的内容。对于自然灾害引发的应急监测，重点陈述应急监测期间发现异常情况和处置处理措施。'
          }
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    },
    {
      label: '应急监测工作开展情况',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写应急监测工作开展情况' }]}
          name="emergencyMonitoringWorkStatus"
          style={{ marginBottom: 0 }}
          initialValue={
            '（二）应急监测工作开展情况。以监测方案的变更为节点，总结应急监测启动到结束总体情况，重点突出监测工作发挥的作用、得出的监测结论以及提出的工作建议。注意运用累积性术语，如“截至××月××日，××站对××个地表水点位监测××次，累计出具监测数据××个，编制应急监测报告××期”。'
          }
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    },
    {
      label: '经验和不足',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写经验和不足' }]}
          name="lessonsLearned"
          style={{ marginBottom: 0 }}
          initialValue={
            '（三）经验和不足。总结分析该次应急监测行动在组织管理、监测方法等方面的经验和教训，以及在监测技术和能力建设方面暴露出的短板和不足，提出工作改进思路和建议。'
          }
        >
          <TextArea style={{ width: 1000 }} rows={5} />
        </Form.Item>
      )
    },
    {
      label: '报告附件',
      content: (
        <Form.Item name="reportAttachments" style={{ marginBottom: 0 }}>
          <Upload>
            <Button stylize={true}>上传</Button>
          </Upload>
          <div style={{ color: '#e6fbff', opacity: '0.6' }}>
            报告附件。主要包括综合性的图表、关键的数据汇总表、重要的现场照片等。
          </div>
        </Form.Item>
      )
    }
  ];

  return (
    <div className={style['container']}>
      <Form onFinish={onFinish} style={{ height: '100%' }}>
        <div className={style['content']}>
          <div className={style['content-descriptions']}>
            <Descriptions
              title="事件类型"
              labelStyle={{ width: 150 }}
              list={list1}
              stylize={true}
              column={1}
            />
            <Descriptions
              title="现场情况"
              labelStyle={{ width: 150 }}
              list={list2}
              stylize={true}
              column={1}
            />
            {!eventTypeValue?.includes('不符合以上情形') ? (
              <Fragment>
                <Descriptions
                  title="应急组织指挥机构是否同意终止应急响应或批准应急监测终止建议"
                  labelStyle={{ width: 150 }}
                  list={list3}
                  stylize={true}
                  column={1}
                />
                {termination === '是' ? (
                  <Descriptions
                    title="编制应急监测总结报告"
                    labelStyle={{ width: 180 }}
                    list={list4}
                    stylize={true}
                    column={1}
                  />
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
                {termination === '是' && !eventTypeValue?.includes('不符合以上情形')
                  ? '结束'
                  : '继续执行应急监测'}
              </Button>
            </Form.Item>
          </div>
        </div>
      </Form>
    </div>
  );
};

export default FjcjJianCeZhonZhi;
