import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio, Result } from '@components/common/controls';
import Title from '@components/common/title';

// 预警研判
const YuJingYanPan = ({
  event,
  onFlowSorting,
  levelActive,
  setLevelActive,
  analysisBtn,
  setAnalysisBtn
}) => {
  const [showResult, setShowResult] = useState(false); // 显示结果

  // 选择警情研判
  const onLevelActive = (e) => {
    setLevelActive(e.target.value);
  };

  // 显示解析
  const [showAnalysis, setShowAnalysis] = useState(false);
  const onShowAnalysis = () => {
    setShowAnalysis(!showAnalysis);
  };

  // 单选项
  const radioItems = [
    { id: '蓝色预警', name: '蓝色预警' },
    { id: '黄色预警', name: '黄色预警' },
    { id: '橙色预警', name: '橙色预警' },
    { id: '红色预警', name: '红色预警' }
  ];

  // 确认
  const onSubmit = () => {
    setShowResult(true);
  };

  // 结果确定
  const onConfirm = () => {
    if (levelActive && analysisBtn) onFlowSorting(2);
    setAnalysisBtn(true);
    setShowResult(false);
  };

  // 结果取消
  const onEeit = () => {
    setAnalysisBtn(true);
    setShowResult(false);
  };

  return (
    <Fragment>
      <div className={style['event-detail']}>
        <Title title="警情描述" type={2}></Title>
        {event?.eventDetails}
      </div>
      <Title title="警情研判" type={2}></Title>
      <div style={{ marginLeft: 24 }}>
        <Radio stylize={true} items={radioItems} onChange={onLevelActive} value={levelActive} />
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 24 }}>
          {analysisBtn ? (
            <Button stylize={true} onClick={onShowAnalysis}>
              解析
            </Button>
          ) : null}
          {showAnalysis ? (
            <div
              className={style['analysis']}
              dangerouslySetInnerHTML={{
                __html: event?.levelAnalysis?.replace(/\n/g, '<br/>')
              }}
            ></div>
          ) : null}
        </div>
      </div>
      <Button
        stylize={true}
        type="primary"
        style={{ margin: '16px auto 0 auto' }}
        onClick={onSubmit}
      >
        确定
      </Button>
      <Result
        stylize={true}
        show={showResult}
        onConfirm={onConfirm}
        onEeit={onEeit}
        status={
          levelActive ? (event?.warningLevel === levelActive ? 'success' : 'error') : 'warning'
        }
        title={
          levelActive ? (event?.warningLevel === levelActive ? '答对了！' : '答错了！') : '请答题！'
        }
        subTitle={`正确答案为【 ${event?.warningLevel} 】`}
      />
    </Fragment>
  );
};

export default YuJingYanPan;
