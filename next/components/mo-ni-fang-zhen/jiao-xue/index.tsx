import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Search, Descriptions, Button } from '@components/common/controls';
import Title from '@components/common/title';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';
import data from './event.json';
import { getEtevent } from '@api/fzjx';

// 选择事项列表
const EventList = ({ list, event, onListItem, onSearch }) => {
  return (
    <div className={style['event-list']}>
      <Title title="事件列表" />
      <div style={{ marginBottom: 24 }}>
        <Search stylize={true} onChange={onSearch} />
      </div>
      <div className={style['event-list-items']}>
        {list?.map((item, i) => {
          return (
            <div
              className={
                style[
                  event?.eventId === item?.eventId ? 'event-list-item-active' : 'event-list-item'
                ]
              }
              key={item?.eventId}
              onClick={() => {
                onListItem(item);
              }}
            >
              <span style={{ marginRight: 8 }}>0{i + 1}</span>
              {item?.eventName}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 事项详情信息
const EventDetails = ({ event, route, detailToList }) => {
  const navigate = useNavigate();
  const detailList = [
    { label: '时间', content: event?.eventTime },
    { label: '事故位置', content: event?.eventLocation },
    { label: '事件背景', content: event?.eventBackground },
    {
      label: '造成后果',
      content: (
        <div
          dangerouslySetInnerHTML={{
            __html: event?.consequence?.replace(/\n/g, '<br/>')
          }}
        ></div>
      )
    }
  ];

  // 演示案例事件
  const onYanShi = () => {
    navigate(route?.parent?.path + '/ysalsj', { state: { ...event } });
    window.sessionStorage.setItem('event', JSON.stringify(event));
  };

  return (
    <div className={style['event-detail']}>
      <Title title="事件信息" />
      <Descriptions stylize={true} column={1} list={detailList} />
      <div
        style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'auto', marginBottom: 16 }}
      >
        <Button style={{ marginRight: 16 }} stylize={true} onClick={detailToList}>
          返回
        </Button>
        <Button type="primary" stylize={true} onClick={onYanShi}>
          开始
        </Button>
      </div>
    </div>
  );
};

const FjcjXuanZeAnliShiJian = ({ route }) => {
  const [list, setList] = useState([]);
  const [event, setEvent] = useState(undefined);
  const [searchItem, setSearchItem] = useState();
  const [showDetail, setShowDetail] = useState(false);
  const map = window.cjMap;

  // 获取事件列表
  const getList = async () => {
    const res = await getEtevent({});
    setList((pre) => {
      let newData = [...pre];
      // const res = data; // 请求事件数据
      newData = res?.data?.list || res?.data;
      newData = searchItem
        ? newData.filter((item) => item.eventName?.includes(searchItem))
        : newData;
      setEvent(JSON.parse(window.sessionStorage.getItem('event')) || newData?.[0]);
      return newData;
    });
  };

  useEffect(() => {
    getList();
    return () => {
      map?.animateTo({ center: [119.30845466, 26.02760201], zoom: 16 }, { duration: 1000 });
    };
  }, [searchItem]);

  // 选择事件
  const onListItem = (value: any) => {
    setEvent(value);
    window.sessionStorage.setItem('event', JSON.stringify(value));
    setShowDetail(true);
  };

  // 搜索事件
  const onSearch = (e: any) => {
    setSearchItem(e.target.value?.trim());
  };

  // 查看事件信息
  const detailToList = () => {
    setShowDetail(false);
  };

  return (
    <div className={style['container']}>
      <div className={style['event-select']}>
        <div>{event?.eventName}</div>
      </div>
      {!showDetail ? (
        <EventList list={list} event={event} onListItem={onListItem} onSearch={onSearch} />
      ) : (
        <EventDetails event={event} route={route} detailToList={detailToList} />
      )}
    </div>
  );
};

export default FjcjXuanZeAnliShiJian;
