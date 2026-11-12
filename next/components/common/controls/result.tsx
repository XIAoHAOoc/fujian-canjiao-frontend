/**
 * 结果
 * stylize: 是否风格化，不传默认为 false 不风格化
 * show: 显示隐藏
 * onConfirm: 确认事件
 * onEeit: 取消事件
 */
import React, { useState, useEffect } from 'react';
import { Button, Result } from 'antd';
import antd from '@style/antd.module.css';

const Results = ({ stylize = false, show, onConfirm, onEeit, ...props }) => {
  const [shows, setShow] = useState(false);

  useEffect(() => {
    setShow(show);
  }, [show]);

  const onConfirms = () => {
    onConfirm();
    setShow(false);
  };

  const onEeits = () => {
    onEeit();
    setShow(false);
  };

  return shows ? (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <div className={stylize ? antd['result-stylize'] : antd['result']}>
        <Result
          {...props}
          extra={[
            <Button type="primary" key="console" onClick={onConfirms}>
              确认
            </Button>,
            <Button key="buy" onClick={onEeits}>
              取消
            </Button>
          ]}
        />
      </div>
    </div>
  ) : null;
};

export default Results;
