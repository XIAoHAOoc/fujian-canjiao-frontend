/**
 * 搜索框
 * onChange: 接收输入内容的回调
 * stylize: 是否风格化，不传默认为 false 不风格化
 */

import React, { useEffect, useState, useRef, Fragment } from 'react';
import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import debounce from 'lodash/debounce';
import antd from '@style/antd.module.css';

const Search = ({ onChange, stylize = false, ...props }) => {
  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <Input
        prefix={<SearchOutlined />}
        placeholder="请输入事件关键词"
        allowClear
        onChange={debounce(onChange, 1000)}
        {...props}
      />
    </div>
  );
};

export default Search;
