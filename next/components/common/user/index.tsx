import React, { useEffect, useState, useRef, Fragment } from 'react';
import { DownOutlined, SmileOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Dropdown, Space } from 'antd';
import { UserOutlined, FullscreenOutlined, ExportOutlined } from '@ant-design/icons';
import { getPublicUserRoles } from '@api/auth';
import style from './index.module.css';
import getConfig from 'next/config';

const user = getPublicUserRoles();
const User = () => {
  const items: MenuProps['items'] = [
    {
      key: '1',
      label: (
        <Space
          onClick={() => {
            const { publicRuntimeConfig } = getConfig();
            window.location.href = publicRuntimeConfig.basePath + '/user/admin';
          }}
        >
          <UserOutlined />
          用户管理
        </Space>
      )
    },
    {
      key: '2',
      label: (
        <Space
          onClick={() => {
            if (
              document.fullscreenElement ||
              document.fullscreenElement ||
              document.fullscreenElement
            ) {
              if (document.exitFullscreen) {
                document.exitFullscreen();
              } else if (document.exitFullscreen) {
                document.exitFullscreen();
              } else if (document.exitFullscreen) {
                document.exitFullscreen();
              }
            } else {
              if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen();
              } else if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen();
              } else if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen();
              }
            }
          }}
        >
          <FullscreenOutlined />
          全屏模式
        </Space>
      )
    },
    {
      key: '3',
      label: (
        <Space
          onClick={() => {
            const key = window.btoa('token');
            window.localStorage.removeItem(key);
            if (!window.localStorage.getItem(key)) {
              const { publicRuntimeConfig } = getConfig();

              window.location.href = `${publicRuntimeConfig.signinUrl}?redirectUrl=${location.href}`;
            }
          }}
        >
          <ExportOutlined />
          退出登录
        </Space>
      )
    }
  ];

  return (
    <div className={style['user']}>
      <Dropdown menu={{ items }}>
        <a onClick={(e) => e.preventDefault()}>
          <Space>
            <div className={style['user-icon']}></div>
            {user?.nickname}
            <DownOutlined />
          </Space>
        </a>
      </Dropdown>
    </div>
  );
};

export default User;
