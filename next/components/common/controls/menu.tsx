/**
 * 菜单
 * stylize: 是否风格化，不传默认为 false 不风格化
 * items: 菜单项
 */
import React, { useState } from 'react';
import type { MenuProps } from 'antd';
import { Menu } from 'antd';
import antd from '@style/antd.module.css';

const Menus = ({ stylize = false, items, ...props }) => {
  const typeItems: MenuProps['items'] = items;

  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <Menu {...props} items={typeItems} />
    </div>
  );
};

export default Menus;
