import React from 'react';
import { Layout, Menu } from 'antd';
import style from './LeftMenuLayout.module.css';
import { useNavigate, Outlet } from 'react-router-dom';

function getItem(
  label: React.ReactNode,
  key: React.Key,
  icon?: React.ReactNode,
  children?: any[],
  type?: string
): any {
  return {
    key,
    icon,
    children,
    label,
    type
  } as unknown as any;
}

const LeftMenu = ({ routes, nested }: any) => {
  const navigate = useNavigate();

  const getItems = (items: any[]) =>
    items?.map((item: any) =>
      getItem(
        item.title,
        item.path,
        item.icon,
        item.children && nested ? getItems(item.children) : undefined
      )
    );

  return (
    <Menu
      defaultSelectedKeys={['1']}
      defaultOpenKeys={['sub1']}
      onClick={(e) => {
        try {
          navigate(e.key);
        } catch (error) {
          console.log(error);
        }
      }}
      mode="inline"
      items={getItems(routes)}
    />
  );
};

const LeftMenuLayout = (props) => {
  const { routes, nested = false } = props;

  return (
    <div className={style.container}>
      <Layout.Sider
        theme="light"
        width={210}
        style={{
          borderRight: '1px solid #dcdee2'
        }}
      >
        <LeftMenu routes={routes} nested={nested} />
      </Layout.Sider>
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flex: 1,
          height: '100%',
          background: '#fff',
          overflow: 'hidden'
        }}
      >
        <Outlet />
      </div>
    </div>
  );
};

export default LeftMenuLayout;
