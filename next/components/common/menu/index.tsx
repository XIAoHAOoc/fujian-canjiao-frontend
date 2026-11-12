import { CaretLeftOutlined, CaretRightOutlined } from '@ant-design/icons';
import { GlobalContext } from '@context/global';
import { Breadcrumb, Layout, Menu, MenuProps, Tooltip } from 'antd';
import Sider from 'antd/es/layout/Sider';
import { Content, Header } from 'antd/es/layout/layout';
import getConfig from 'next/config';
import Image from 'next/image';
import { useContext, useEffect, useMemo, useState } from 'react';
import { Outlet, matchRoutes, useLocation, useNavigate } from 'react-router-dom';
import style from './index.module.scss';
import useFilterRoutes from './useFilterRoutes';
type MenuItem = Required<MenuProps>['items'][number];

const LeftMenus = ({ route, routes }: any) => {
  const { state } = useContext(GlobalContext);
  const { publicRuntimeConfig } = getConfig();
  const [selectedKeys, setSelectedKeys] = useState([]);
  const location = useLocation();
  const [breadItems, setbreadItems] = useState([]);
  const resRoutes = useFilterRoutes(routes);
  useEffect(() => {
    // console.log(routes, location);
    const matches = matchRoutes(routes, location);
    const currentSelectKeys = matches?.map(({ route }: any) => {
      return route?.levels as string;
    });

    const matchBreadRoutes = matchRoutes(state?.routes, location)?.slice(1);
    const breadItems = matchBreadRoutes?.map(({ route }: any) => ({
      key: route?.levels,
      title: route?.title
    }));

    if (!currentSelectKeys) return;
    setSelectedKeys(currentSelectKeys);
    setopenkeys(currentSelectKeys);
    setbreadItems(breadItems);
  }, [location]);

  const navigete = useNavigate();
  const getItems = (routes: any) => {
    return routes?.map(({ levels, title, children, redirect, path, properties, icon }: any) => {
      return {
        key: levels,
        icon: icon ? (
          <Image
            src={
              selectedKeys?.includes(levels)
                ? `${publicRuntimeConfig.basePath}/icon/${icon}-active.png`
                : `${publicRuntimeConfig.basePath}/icon/${icon}.png`
            }
            alt=""
            width={24}
            height={24}
          ></Image>
        ) : null,
        label: (
          <Tooltip title={title} placement="right">
            {title}
          </Tooltip>
        ),
        path,
        redirect,
        children: getItems(children)
      };
    });
  };
  const items: MenuItem[] = useMemo(() => {
    return getItems(resRoutes);
  }, [resRoutes, selectedKeys]);

  const onclick = ({ item, keyPath }) => {
    const { path, redirect } = item?.props;

    navigete(redirect || path);
  };
  const [openkeys, setopenkeys] = useState([]);

  const onOpenChange: MenuProps['onOpenChange'] = (keys) => {
    setopenkeys(keys);
  };

  const [showMenu, setShowMenu] = useState(true);

  const isnoStylize = useMemo(() => {
    let routers = (matchRoutes(routes, location) as any)?.[0]?.route;
    let stylize = '';
    //子级路由的情况
    routers?.children?.forEach((item) => {
      if (location.pathname?.indexOf(item?.path) > -1) {
        stylize = item?.properties?.stylize;
      }
    });

    let b = routers?.properties?.stylize;
    let a = (b != undefined ? b : stylize) === false;
    return a;
  }, [location]);
  return (
    <Layout className={`overflow-hidden w-full h-full ${style['container']}  z-[2]`}>
      <Sider
        className={`pointer-events-auto bg-slate-500  overflow-hidden ${style['sider']} ${
          !showMenu ? style['siden-hidden'] : ''
        }`}
      >
        <Menu
          mode="inline"
          items={items}
          onClick={onclick}
          selectedKeys={selectedKeys}
          openKeys={openkeys}
          onOpenChange={onOpenChange}
        ></Menu>
      </Sider>
      <Layout className="bg-transparent max-w-full max-h-full overflow-hidden">
        <div className={`${style['control-btn']}`} onClick={() => setShowMenu(!showMenu)}>
          {showMenu ? (
            <CaretLeftOutlined style={{ color: '#1accff' }} />
          ) : (
            <CaretRightOutlined style={{ color: '#1accff' }} />
          )}
        </div>
        <Header
          className={`bg-transparent ${style['header']} ${
            isnoStylize ? '' : `antd-stylize ${style['theme-bg']}`
          }`}
        >
          <Breadcrumb items={breadItems}></Breadcrumb>
        </Header>
        <Content className="w-full h-full bg-transparent overflow-hidden">
          <Outlet></Outlet>
        </Content>
      </Layout>
    </Layout>
  );
};

export default LeftMenus;
