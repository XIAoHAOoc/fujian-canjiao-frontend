import React, { useEffect, useState, useRef, Fragment, useMemo } from 'react';
import style from './index.module.css';
import type { MenuProps } from 'antd';
import { Layout, Menu } from 'antd';
import { useNavigate, NavLink } from 'react-router-dom';
import Image from 'next/image';
import User from '../user/index';
import { getAppMenu } from '@api/index';
import getConfig from 'next/config';
import Nav from './nav';

const { Header } = Layout;
const { publicRuntimeConfig } = getConfig();

const AppMenu = ({ routes, changeSelectedKeys, selectedKeys }) => {
  // 应用系统菜单
  const [appMenu, setAppMenu] = useState([]);

  useEffect(() => {
    getAppMenu().then((res) => {
      const list = res?.data?.list[0];
      if (list) {
        setAppMenu(list.children);
      }
    });
  }, []);

  const { publicRuntimeConfig } = getConfig();

  return (
    <Fragment>
      {appMenu?.map((item) => {
        return (
          <div className={style['app-menu-info']} key={item?.name}>
            <div className={style['app-menu-title']}>
              <div className={style['app-menu-title-icon']} />
              <div>{item?.title}</div>
            </div>
            <div className={style['app-menu-items']}>
              {item?.children?.map((route) => {
                return (
                  <NavLink
                    className={
                      selectedKeys === route?.path
                        ? style['app-menu-item-active']
                        : style['app-menu-item']
                    }
                    key={route?.path}
                    to={route?.path}
                    onClick={() => {
                      changeSelectedKeys({
                        key: route?.path
                      });
                    }}
                  >
                    <div style={{ marginBottom: 6 }}></div>
                    <Image
                      src={`${publicRuntimeConfig.basePath}${route.icon}`}
                      alt=""
                      width={24}
                      height={24}
                    ></Image>
                    <div style={{ marginBottom: 6 }}></div>
                    <div className={style['app-menu-item-label']}> {route?.title}</div>
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </Fragment>
  );
};

const Headers = ({ route, routes }) => {
  //  主菜单切换
  const [selectedKeys, setSelectedKeys] = useState(
    window.sessionStorage.getItem('headerMenuSelectedKeys') || route?.id
  );
  const changeSelectedKeys = (value: { key: string }) => {
    if (value?.key?.includes('/')) value.key = value?.key.split('/')?.[1];
    setSelectedKeys(value?.key);
    window.sessionStorage.setItem('headerMenuSelectedKeys', value?.key);
  };

  // 主菜单
  const items: MenuProps['items'] = routes?.map((route) => {
    if (!route?.properties?.appType || route?.properties?.allHave) {
      return {
        key: route?.id,
        label: <NavLink to={route?.path}>{route?.title}</NavLink>
      };
    }
  });

  // 应用系统菜单开关
  const [appMenuShowState, setAppMenuShowState] = useState(false);
  const showAppMenu = (state: boolean) => {
    setAppMenuShowState(state);
  };
  const navRoutes = useMemo(() => {
    return routes?.filter(({ properties }) => !properties?.appType || properties?.allHave);
  }, [routes]);
  return (
    <div className={style['header']}>
      <Header>
        <div className={style['logo']}>
          <div className={style['logo-icon']}></div>
          <div className={style['logo-title']}>环境应急监测产教融合系统</div>
        </div>
        <div className={style['menu']}>
          <Nav routes={navRoutes}></Nav>
        </div>
        <div
          className={style['app-menu-switch']}
          onMouseOver={() => {
            showAppMenu(true);
          }}
        >
          <div
            className={style['app-menu']}
            style={{ display: appMenuShowState ? 'flex' : 'none' }}
            onMouseOut={() => {
              showAppMenu(false);
            }}
          >
            <AppMenu
              routes={routes}
              changeSelectedKeys={changeSelectedKeys}
              selectedKeys={selectedKeys}
            />
          </div>
        </div>
        <User />
      </Header>
    </div>
  );
};

export default Headers;
