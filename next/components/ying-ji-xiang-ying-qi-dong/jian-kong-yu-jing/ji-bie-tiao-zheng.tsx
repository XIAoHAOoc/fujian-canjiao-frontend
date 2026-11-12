import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio } from '@components/common/controls';
import Title from '@components/common/title';

// 预警级别调整
const YuJingJiBieTiaoZheng = ({ event, onFlowSorting, release, action, evolve, setEvolve }) => {
  const radioItems = [
    { id: event?.warningUpgrade, name: event?.warningUpgrade },
    { id: event?.warningDowngrade, name: event?.warningDowngrade },
    { id: event?.warningUnchanged, name: event?.warningUnchanged }
  ];

  const onEvolve = (e) => {
    setEvolve(e.target.value);
  };

  const onSubmit = () => {
    onFlowSorting(5);
  };

  return (
    <Fragment>
      <div className={style['event-detail']} style={{ paddingBottom: 0 }}>
        <Title title={`已通过 ${release?.join('、') || '...'} 渠道发布警情；`} type={2}></Title>
        <Title title={`已采取 ${action?.join('、') || '...'} 行动；`} type={2}></Title>
      </div>
      <Title title="事故进展" type={2}></Title>
      <div style={{ marginLeft: 24 }}>
        <Radio
          stylize={true}
          direction="vertical"
          items={radioItems}
          onChange={onEvolve}
          value={evolve}
        />
      </div>
      <Button
        stylize={true}
        type="primary"
        style={{ margin: '16px auto 0 auto' }}
        onClick={onSubmit}
      >
        {evolve === event?.warningUpgrade
          ? '预警升级'
          : evolve === event?.warningDowngrade
          ? '预警降级'
          : evolve === event?.warningUnchanged
          ? '预警不变'
          : ''}
      </Button>
    </Fragment>
  );
};

export default YuJingJiBieTiaoZheng;
