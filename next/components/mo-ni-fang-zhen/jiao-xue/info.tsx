import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import Title from '@components/common/title';
import emulationData from './emulation.json';
import { getTitleAndValueByIdAndLinkAndAction } from '@api/fzjx';

// 教学信息卡
const Info = ({ event, sceneActive, actionActive }) => {
  const [action, setAction] = useState<any>({});

  // 获取动作数据
  const getAction = async () => {
    const res = await getTitleAndValueByIdAndLinkAndAction({
      eventId: event?.eventId,
      eventLink: sceneActive?.name,
      eventAction: actionActive?.name
    });
    setAction(res?.data?.[0]);
  };

  useEffect(() => {
    getAction();
  }, [event?.eventId, sceneActive?.name, actionActive?.name]);

  return (
    <div className={style['scene-info-box']}>
      <Title title={action?.cardTitle} />
      <div
        dangerouslySetInnerHTML={{
          __html: action?.cardValue?.replace(/\n/g, '<br/>')
        }}
      ></div>
    </div>
  );
};

export default Info;
