import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio } from '@components/common/controls';
import { message, Divider } from 'antd';
import Title from '@components/common/title';

// 预警解除
const YuJingJieChu = ({ event, release, action, evolve, onExit }) => {
  // 显示解析
  const [showAnalysis, setShowAnalysis] = useState(false);
  const onShowAnalysis = () => {
    setShowAnalysis(!showAnalysis);
  };

  const onSubmit = () => {
    message.success('解除预警！');
    onExit();
  };

  return (
    <Fragment>
      <div className={style['event-detail']} style={{ paddingBottom: 0 }}>
        <Title title={`已通过 ${release?.join('、') || '...'} 渠道发布警情；`} type={2}></Title>
        <Title title={`已采取 ${action?.join('、') || '...'} 行动；`} type={2}></Title>
        <Title title={`事故进展：${evolve}`} type={2}></Title>
        <Title
          title={`预警级别调整情况：${
            evolve === event?.warningUpgrade
              ? '预警升级'
              : evolve === event?.warningDowngrade
              ? '预警降级'
              : evolve === event?.warningUnchanged
              ? '预警不变'
              : ''
          }`}
          type={2}
        ></Title>
      </div>
      <div className={style['event-detail']}>
        <Title title="预警解除条件" type={2}></Title>
        {event?.conditionRelease}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <Button stylize={true} onClick={onShowAnalysis}>
          解析
        </Button>
        {showAnalysis ? (
          <div
            className={style['analysis']}
            dangerouslySetInnerHTML={{
              __html: event?.cancellationAnalysis?.replace(/\n/g, '<br/>')
            }}
          ></div>
        ) : null}
      </div>
      <Button
        stylize={true}
        type="primary"
        style={{ margin: '16px auto 0 auto' }}
        onClick={onSubmit}
        popconfirm={{ title: `是否解除预警？` }}
      >
        预警解除
      </Button>
    </Fragment>
  );
};

export default YuJingJieChu;
