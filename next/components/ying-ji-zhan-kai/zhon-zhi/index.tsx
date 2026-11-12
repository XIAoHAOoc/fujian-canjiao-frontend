import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Upload, message } from 'antd';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';
import { Button, Descriptions, Radio, Checkbox } from '@components/common/controls';

const { TextArea } = Input;

const BianZhiYingJi = ({ route }) => {
  const navigate = useNavigate();

  const eventTypeItems = [
    { id: 1, name: '非饮用水源地相关的突发环境事件' },
    { id: 2, name: '集中式地表水饮用水水源地突发环境事件' }
  ];

  const checkbOptions1 = [
    '事件现场得到控制，事件条件已经消除',
    '污染物浓度已恢复正常值',
    '事件所造成的危害已经被彻底消除，无继发可能',
    '事件现场的专业应急处置工作已无继续开展的必要',
    '采取了必要的防护措施以保护公众免受再次危害，并使事件可能引起的中长期影响趋于合理且尽量低的水平',
    '不符合以上情形'
  ];

  const checkbOptions2 = [
    '进入水源保护区陆域范围的污染物已成功围堵，且清运至水源保护区外，未向水域扩散时',
    '进入水源保护区水域范围的污染团已成功拦截或导流至水源保护区外，没有向取水口扩散的风险，且水质监测结果稳定达标',
    '水质监测结果尚未稳定达标，但根据应急专家组建议可恢复正常取水时',
    '不符合以上情形'
  ];

  const checkbOptions3 = [
    '通知相关部门、企业（或事业）单位、周边社区、社会关注区及人员事件危险已解除',
    '现场应急指挥部组织应急单位和人员有序撒离',
    '相关专业应急人员对本部门遭受污染的应急装备、器材实施消毒去污处理',
    '事件情况上报',
    '确定是否继续进行环境监测和评价工作'
  ];

  const onFinish = (value) => {
    navigate(route?.parent?.children?.[3]?.path);
    message.success('应急终止结束！');
  };

  const [eventType, setEventType] = useState(1);
  const onEventType = (e) => {
    setEventType(e.target.value);
  };

  const list1 = [
    {
      content: (
        <Form.Item style={{ marginBottom: 0 }}>
          <Radio stylize={true} items={eventTypeItems} value={eventType} onChange={onEventType} />
        </Form.Item>
      )
    }
  ];

  const list2 = [
    {
      content: (
        <Form.Item name="siteConditions" style={{ marginBottom: 0 }}>
          <Checkbox
            style={{ display: 'flex', flexDirection: 'column' }}
            stylize={true}
            options={eventType == 1 ? checkbOptions1 : checkbOptions2}
          />
        </Form.Item>
      )
    }
  ];

  const list3 = [
    {
      content: (
        <Form.Item name="siteConditions" style={{ marginBottom: 0 }}>
          <Checkbox
            style={{ display: 'flex', flexDirection: 'column' }}
            stylize={true}
            options={checkbOptions3}
          />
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
            <Descriptions
              title="执行应急终止行动"
              labelStyle={{ width: 150 }}
              list={list3}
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
                结束
              </Button>
            </Form.Item>
          </div>
        </div>
      </Form>
    </div>
  );
};

export default BianZhiYingJi;
