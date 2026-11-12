import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { message } from 'antd';
import Scene from './scene';
import Info from './info';
import Nav from './nav';
import Action from './action';
import data from './scene.json';
import { getEventNameDTO, getEventDTOByEventId, getSceneByEventName } from '@api/fzjx';

const FjcjYanShiAnliShiJian = ({ route }) => {
  const navigate = useNavigate();

  // 事件主页
  const [showScene, setShowScene] = useState(true);

  // 事件信息
  const location = useLocation();
  const [event, setEvent] = useState(
    location?.state || JSON.parse(window.sessionStorage.getItem('event')) || {}
  );

  // 退出事件
  const onExitEvent = () => {
    navigate(route?.parent?.path + '/xzalsj');
  };

  // 幕布信息
  const [sceneActive, setSceneActive] = useState(undefined);
  const getScene = async () => {
    // const res = data; // 请求幕布数据 ({ eventId: event?.eventId })
    const res = await getSceneByEventName({
      eventName: event?.eventName
    });
    const item = res?.data?.list?.[0] || res?.data?.[0];
    setEvent((pre: any) => {
      const newData = { ...pre };
      newData.scene = [
        {
          sort: 1,
          name: '发现事故',
          content: item?.find,
          url: '/jiao-xue/6幕/发现事故.jpg',
          action: [
            { sort: 1, name: '事故状态' },
            { sort: 2, name: '发现状态' },
            { sort: 3, name: '上报事故' }
          ]
        },
        {
          sort: 2,
          name: '控制源头',
          content: item?.control,
          url: '/jiao-xue/6幕/控制源头.jpg',
          action: [
            { sort: 1, name: '队伍入场' },
            { sort: 2, name: '选择物资' },
            { sort: 3, name: '环境排查' },
            { sort: 4, name: '执行源头控制' }
          ]
        },
        {
          sort: 3,
          name: '应急响应',
          content: item?.evacuation,
          url: '/jiao-xue/6幕/应急响应.jpg',
          action: [
            { sort: 1, name: '影响范围分析' },
            { sort: 2, name: '造成危害分析' },
            { sort: 3, name: '调动资源分析' },
            { sort: 4, name: '确定响应级别' }
          ]
        },
        {
          sort: 4,
          name: '疏散撤离',
          content: item?.response,
          url: '/jiao-xue/6幕/疏散撤离.jpg',
          action: [
            { sort: 1, name: '疏散和撤离范围分析' },
            { sort: 2, name: '确定隔离点和疏散路线' },
            { sort: 3, name: '隔离和撤离' }
          ]
        },
        {
          sort: 5,
          name: '现场处置',
          content: item?.site,
          url: '/jiao-xue/6幕/现场处置.jpg',
          action: [
            { sort: 1, name: '制定方案' },
            { sort: 2, name: '调用物资' },
            { sort: 3, name: '开展处置' }
          ]
        },
        {
          sort: 6,
          name: '应急监测',
          content: item?.emergency,
          url: '/jiao-xue/6幕/应急监测.jpg',
          action: [
            { sort: 1, name: '点位布设' },
            { sort: 2, name: '调用设备' },
            { sort: 3, name: '开展监测' }
          ]
        }
      ];
      setSceneActive({
        sort: 1,
        name: '发现事故',
        content: item?.find,
        url: '/jiao-xue/6幕/发现事故.jpg',
        action: [
          { sort: 1, name: '事故状态' },
          { sort: 2, name: '发现状态' },
          { sort: 3, name: '上报事故' }
        ]
      });
      return newData;
    });
  };

  // 动作骤信息
  const [actionActive, setActionActive] = useState(sceneActive?.action?.[0]);

  // 教学信息卡
  const [showInfo, setShowInfo] = useState(false);
  const onShowInfo = () => {
    setShowInfo(!showInfo);
  };

  // 切换幕布
  const onSceneActive = (value: any, timeout) => {
    setSceneActive(value);
    setActionActive(value?.action?.[0]);
    setTimeout(() => {
      setShowScene(false);
      setShowInfo(false);
    }, timeout);
  };

  // 退出幕布
  const onExitScene = () => {
    setShowScene(true);
    setShowInfo(false);
  };

  // 上一步
  const onLastAction = () => {
    if (event?.scene?.[sceneActive?.sort - 1]?.action?.[actionActive.sort - 2]) {
      setActionActive(event?.scene?.[sceneActive?.sort - 1]?.action?.[actionActive.sort - 2]);
    } else if (event?.scene?.[sceneActive?.sort - 2]) {
      setSceneActive(event?.scene?.[sceneActive?.sort - 2]);
      setActionActive(event?.scene?.[sceneActive?.sort]?.action?.[0]);
      setShowScene(true);
    } else {
      setShowScene(true);
    }
    setShowInfo(false);
  };

  // 下一步
  const onNextAction = () => {
    if (event?.scene?.[sceneActive?.sort - 1]?.action?.[actionActive.sort]) {
      setActionActive(event?.scene?.[sceneActive?.sort - 1]?.action?.[actionActive.sort]);
    } else if (event?.scene?.[sceneActive?.sort]) {
      // 当前幕最后一个动作完成后，直接进入下一幕的第一个动作，
      // 不再要求教师返回幕布页再次点击下一幕。
      const nextScene = event?.scene?.[sceneActive?.sort];
      setSceneActive(nextScene);
      setActionActive(nextScene?.action?.[0]);
      setShowScene(false);
      message.success(`第${sceneActive?.sort}幕已完成，进入第${nextScene?.sort}幕`);
    } else {
      message.success('全部幕次演示完成！');
      setShowScene(true);
    }
    setShowInfo(false);
  };

  // 重播幕布
  const onRebroadcast = () => {
    if (sceneActive?.action?.[0]?.sort !== actionActive?.sort) {
      setActionActive(sceneActive?.action?.[0]);
    } else {
      setShowScene(true);
    }
    setShowInfo(false);
  };

  useEffect(() => {
    getScene();
  }, []);

  return (
    <div
      className={style['scene']}
      style={!showScene ? { alignItems: 'flex-start', justifyContent: 'flex-start' } : null}
    >
      <Nav
        event={event}
        showScene={showScene}
        showInfo={showInfo}
        sceneActive={sceneActive}
        actionActive={actionActive}
        onShowInfo={onShowInfo}
        onExit={showScene ? onExitEvent : onExitScene}
        onLastAction={onLastAction}
        onRebroadcast={onRebroadcast}
        onNextAction={onNextAction}
      />
      {showScene ? (
        <Scene event={event} sceneActive={sceneActive} onSceneActive={onSceneActive} />
      ) : (
        <Action
          event={event}
          sceneActive={sceneActive}
          actionActive={actionActive}
          showInfo={showInfo}
        />
      )}
      {showInfo ? (
        <Info event={event} sceneActive={sceneActive} actionActive={actionActive} />
      ) : null}
    </div>
  );
};

export default FjcjYanShiAnliShiJian;
