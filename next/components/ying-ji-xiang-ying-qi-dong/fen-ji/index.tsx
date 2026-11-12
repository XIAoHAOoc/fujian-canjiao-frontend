import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button } from '@components/common/controls';
import { useLocation, useNavigate } from 'react-router-dom';
import Title from '@components/common/title';
import YuJingYanPan from './yan-pan';
import YuJingJiBieTiaoZheng from './ji-bie-tiao-zheng';
import { Popconfirm } from 'antd';

const YuJingLiuCheng = ({ route }) => {
  const navigate = useNavigate();

  const event = useLocation()?.state || JSON.parse(window.sessionStorage.getItem('yjevent')) || {}; // 事件信息
  const [flowSorting, setFlowSorting] = useState(1); // 当前显示流程
  const [levelActive, setLevelActive] = useState(); // 响应级别
  const [analysisBtn, setAnalysisBtn] = useState(false); // 显示解析按钮

  // 退出事件
  const onExit = () => {
    navigate(route?.parent?.path + '/sjxq');
  };

  // 切换流程
  const onFlowSorting = (sorting: number) => {
    setFlowSorting(sorting);
  };

  return (
    <div className={style['container']}>
      <Title title={`${event?.sceneObject}-${event?.eventName}`} style={{ fontSize: 18 }}>
        <Popconfirm
          okText="是"
          cancelText="否"
          onConfirm={onExit}
          title="是否要退出该警情事件流程？"
        >
          <div className={style['exit']}></div>
        </Popconfirm>
      </Title>
      <YuJingYanPan
        key={1}
        event={event}
        onFlowSorting={onFlowSorting}
        levelActive={levelActive}
        setLevelActive={setLevelActive}
        analysisBtn={analysisBtn}
        setAnalysisBtn={setAnalysisBtn}
      />
      {flowSorting == 2 ? <YuJingJiBieTiaoZheng key={4} event={event} onExit={onExit} /> : null}
    </div>
  );
};

export default YuJingLiuCheng;
