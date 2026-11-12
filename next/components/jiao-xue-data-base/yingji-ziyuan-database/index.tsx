import React, { useEffect, useState } from 'react';
import style from './index.module.css';
import { useNavigate, Outlet } from 'react-router-dom';
import type { RadioChangeEvent } from 'antd';
import { Radio, Tabs } from 'antd';

const FjcjEmergencyResources = (props) => {
  const [radioTab, setRadioTab] = useState(0);
  const [tabActiveKey, setTabActiveKey] = useState('0');
  const [initSecondTab, setInitSecondTab] = useState([]);
  const [radioItems, setRadioItems] = useState([]);
  const [name, setName] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let idx = 0;
    let secIdx = '0';
    props?.routes?.forEach((item, index) => {
      if (item?.children && item?.children?.length > 0) {
        item.children?.forEach((items, idxTwo) => {
          if (window.location.href.indexOf(items.path) > -1) {
            idx = index;
            secIdx = String(idxTwo);
            setName(items.title);
          }
        });
      } else {
        if (window.location.href.indexOf(item.path) > -1) {
          idx = index;
          secIdx = String(idx);
          setName(item.title);
        }
      }
    });

    setRadioTab(idx);
    setTabActiveKey(secIdx);
    getRouters(idx);
  }, []);

  const getRouters = (id) => {
    let list = [];
    let datas = [];

    props?.routes?.forEach((item, index) => {
      list.push({ id: index, name: item.title, url: item.redirect ?? item.path });
    });

    if (props?.routes[id]?.children && props?.routes[id]?.children?.length > 0) {
      props?.routes[id]?.children?.forEach((item, idx) => {
        if (window.location.href.indexOf(item.path) > -1) {
          setName(item.title);
          setTabActiveKey(String(idx));
        }
        datas.push({ id: idx, name: item.title, url: item.path });
      });
    } else {
      props?.routes?.forEach((item, index) => {
        if (window.location.href.indexOf(item.path) > -1) {
          setName(item.title);
          setTabActiveKey(String(index));
        }
      });
    }

    setRadioItems(list);
    setInitSecondTab(datas);
  };

  const onChange = (e: RadioChangeEvent) => {
    setRadioTab(e.target.value);
    navigate(radioItems[e.target.value]?.url || '');
    getRouters(e.target.value);
  };

  const tabRouter = (key: any) => {
    navigate(initSecondTab[key]?.url || '');
    setName(initSecondTab[key]?.name);
    setTabActiveKey(key);
  };

  return (
    <div className={style['container']}>
      <div className={style['table']}>
        <div className={style['radio-tab']}>
          <Radio.Group value={radioTab} onChange={onChange}>
            {radioItems.map((item) => {
              return (
                <Radio.Button value={item.id} key={item.id}>
                  {item.name}
                </Radio.Button>
              );
            })}
          </Radio.Group>
        </div>
        <div className={style['second-tab']}>
          {initSecondTab.length > 0 ? (
            <div>
              <Tabs
                activeKey={tabActiveKey}
                type="card"
                size={'large'}
                onChange={tabRouter}
                items={initSecondTab.map((item) => {
                  const id = String(item.id);
                  return {
                    label: item.name,
                    key: id
                  };
                })}
              />
            </div>
          ) : null}

          <div className={style['table-moudle']}>
            <div className={style['table-title']}>{name}数据库</div>
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FjcjEmergencyResources;
