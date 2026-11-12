import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio } from '@components/common/controls';
import { message } from 'antd';
import Title from '@components/common/title';

// 预警级别调整
const YuJingJiBieTiaoZheng = ({ event, onExit }) => {
  const [evolve, setEvolve] = useState(event?.responseLevel);

  const radioItems = [
    { id: 'Ⅰ级', name: event?.responseLevelOne },
    { id: 'Ⅱ级', name: event?.responseLevelTwo },
    { id: 'Ⅲ级', name: event?.responseLevelThree },
    { id: 'Ⅳ级', name: event?.responseLevelFour }
  ];

  const onEvolve = (e) => {
    setEvolve(e.target.value);
  };

  const over = () => {
    message.success('结束分级！');
    onExit();
  };

  return (
    <Fragment>
      <Title title="事故进展" type={1}></Title>
      <div style={{ margin: '16px 0 24px 16px' }}>
        <Radio
          stylize={true}
          direction="vertical"
          items={radioItems}
          onChange={onEvolve}
          value={evolve}
        />
      </div>
      <Title title="应急响应级别调整" type={2}></Title>
      <div style={{ marginLeft: 16, color: '#E6FBFF' }}>{evolve}</div>
      <Button
        stylize={true}
        type="primary"
        style={{ margin: '16px auto 0 auto' }}
        onClick={over}
        popconfirm={{ title: `是否结束分级？` }}
      >
        结束分级
      </Button>
    </Fragment>
  );
};

export default YuJingJiBieTiaoZheng;
