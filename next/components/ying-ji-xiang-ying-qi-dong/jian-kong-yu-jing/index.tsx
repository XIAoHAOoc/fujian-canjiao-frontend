import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { useLocation, useNavigate } from 'react-router-dom';
import Title from '@components/common/title';
import YuJingYanPan from './yan-pan';
import YuJingFaBu from './fa-bu';
import YuJingXingDong from './xing-dong';
import YuJingJiBieTiaoZheng from './ji-bie-tiao-zheng';
import YuJingJieChu from './jie-chu';
import { Popconfirm } from 'antd';

const YuJingLiuCheng = ({ route }) => {
  const navigate = useNavigate();

  const event = useLocation()?.state || JSON.parse(window.sessionStorage.getItem('yjevent')) || {}; // 事件信息
  const [flowSorting, setFlowSorting] = useState(1); // 当前显示流程
  const [levelActive, setLevelActive] = useState(); // 警情研判
  const [release, setRelease] = useState(); // 发布渠道
  const [action, setAction] = useState(); // 预警行动
  const [evolve, setEvolve] = useState(event?.warningUpgrade); // 事故进展
  const [analysisBtn, setAnalysisBtn] = useState(false); // 显示解析按钮

  // 退出事件
  const onExit = () => {
    navigate(route?.parent?.path + '/jqjs');
  };

  // 切换流程
  const onFlowSorting = (sorting: number) => {
    setFlowSorting(sorting);
  };

  // 流程数据
  const flowData = [
    {
      sort: 1,
      name: '预警研判',
      reactDOM: (
        <YuJingYanPan
          key={1}
          event={event}
          onFlowSorting={onFlowSorting}
          levelActive={levelActive}
          setLevelActive={setLevelActive}
          analysisBtn={analysisBtn}
          setAnalysisBtn={setAnalysisBtn}
        />
      )
    },
    {
      sort: 2,
      name: '预警发布',
      reactDOM: (
        <YuJingFaBu
          key={2}
          event={event}
          onFlowSorting={onFlowSorting}
          release={release}
          setRelease={setRelease}
        />
      )
    },
    {
      sort: 3,
      name: '预警行动',
      reactDOM: (
        <YuJingXingDong
          key={3}
          event={event}
          onFlowSorting={onFlowSorting}
          release={release}
          action={action}
          setAction={setAction}
        />
      )
    },
    {
      sort: 4,
      name: '预警级别调整',
      reactDOM: (
        <YuJingJiBieTiaoZheng
          key={4}
          event={event}
          onFlowSorting={onFlowSorting}
          release={release}
          action={action}
          evolve={evolve}
          setEvolve={setEvolve}
        />
      )
    },
    {
      sort: 5,
      name: '预警解除',
      reactDOM: (
        <YuJingJieChu
          key={5}
          event={event}
          release={release}
          action={action}
          evolve={evolve}
          onExit={onExit}
        />
      )
    }
  ];

  return (
    <div className={style['container']}>
      <div className={style['flow-items']}>
        {flowData?.map((item, i) => {
          return (
            <div className={style['flow-item']} key={item?.sort || i}>
              <div
                className={
                  style[flowSorting === item?.sort ? 'flow-item-btn-active' : 'flow-item-btn']
                }
                onClick={() => {
                  onFlowSorting(item?.sort);
                }}
              >
                {item?.name}
              </div>
            </div>
          );
        })}
      </div>
      <div className={style['flow']}>
        <Title title={`${event?.sceneObject}-${event?.eventName}`} style={{ fontSize: 18 }}>
          <Popconfirm
            okText="是"
            cancelText="否"
            onConfirm={onExit}
            title="是否要退出该警情事件流程？"
          >
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {flowSorting != 1 ? (
                <Fragment>
                  预警级别：
                  <span
                    style={{
                      color: event?.warningLevel.includes('红')
                        ? '#ff5f33'
                        : event?.warningLevel.includes('橙')
                        ? '#FF9933'
                        : event?.warningLevel.includes('黄')
                        ? '#ffe433'
                        : '#338fff',
                      marginRight: 16
                    }}
                  >
                    {event?.warningLevel}
                  </span>
                </Fragment>
              ) : null}

              <div className={style['exit']}></div>
            </div>
          </Popconfirm>
        </Title>
        {flowData?.map((item, i) => (flowSorting == item?.sort ? item?.reactDOM : null))}
      </div>
    </div>
  );
};

export default YuJingLiuCheng;
