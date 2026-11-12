import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import Title from '@components/common/title';
import { Radio, Button } from '@components/common/controls';
import { getMonitoringWarning, getResponseGrading, getNotification } from '@api/yjxyqd';
import { useNavigate, useLocation } from 'react-router-dom';

const JingQingJieShou = ({ route }) => {
  const location = useLocation();
  // 获取事件
  const [eventData, setEventData] = useState<any>([]);

  const getEvents = async () => {
    let res: any;
    if (location.pathname.includes('jkyj')) {
      res = await getMonitoringWarning();
    } else if (location.pathname.includes('yjxyfj')) {
      res = await getResponseGrading();
    } else {
      res = await getNotification();
    }
    setEventData(
      (res.data?.list || res?.data)
        ?.sort((a, b) => a?.reportId - b?.reportId)
        ?.map((item) => ({
          ...item,
          id: item[Object.keys(item)?.filter((k) => k?.includes('Id'))[0]]
        }))
    );
  };

  useEffect(() => {
    getEvents();
  }, [location]);

  // 选择事件
  const [event, setEvent] = useState<any>();

  const onEvent = (e) => {
    setEvent(eventData?.filter((event: any) => e.target.value === event?.id)[0]);
  };

  // 演示案例事件
  const navigate = useNavigate();

  // 确认
  const onConfirm = () => {
    navigate(route?.parent?.children?.[1]?.path, { state: { ...event } });
    window.sessionStorage.setItem('yjevent', JSON.stringify(event));
  };

  return (
    <div className={style['container']}>
      <Title title="选择事件"></Title>
      <div className={style['events']}>
        {eventData?.length
          ? Array.from(new Set(eventData?.map((event: any) => event?.sceneObject)))?.map(
              (events: any, i) => {
                return (
                  <div className={style['events-item']} key={i}>
                    <div className={style['events-item-icon']}></div>
                    {events}
                    <Radio
                      stylize={true}
                      style={{ marginLeft: 50 }}
                      items={eventData
                        ?.filter((event: any) => event?.sceneObject === events)
                        ?.map((event: any) => ({ id: event?.id, name: event?.eventName }))}
                      onChange={onEvent}
                      value={event?.id}
                    />
                  </div>
                );
              }
            )
          : null}
      </div>
      {event?.eventDetails ? (
        <Fragment>
          <div className={style['event-detail']}>
            <Title type={2} title="事件详情"></Title>
            <div style={{ overflowY: 'auto' }}>{event?.eventDetails || ''}</div>
          </div>
          <Button
            style={{ margin: 'auto auto 0 auto' }}
            type="primary"
            stylize={true}
            onClick={onConfirm}
          >
            确认
          </Button>
        </Fragment>
      ) : null}
    </div>
  );
};

export default JingQingJieShou;
