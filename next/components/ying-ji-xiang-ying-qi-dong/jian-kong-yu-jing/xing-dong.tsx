import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Checkbox } from '@components/common/controls';
import Title from '@components/common/title';

// 预警行动
const YuJingXingDong = ({ event, onFlowSorting, release, action, setAction }) => {
  const checkbOptions = ['事故上报', '前往现场', '应急处置', '事故调查', '发布事故信息'];

  const onChangeCheckedList = (list: string[]) => {
    setAction(list);
  };

  const onSubmit = () => {
    onFlowSorting(4);
  };

  return (
    <Fragment>
      <div className={style['event-detail']} style={{ paddingBottom: 0 }}>
        <Title title={`已通过 ${release?.join('、') || '...'} 渠道发布警情；`} type={2}></Title>
      </div>
      <Title title="预警行动" type={2}></Title>
      <div style={{ marginLeft: 24 }}>
        <Checkbox
          stylize={true}
          options={checkbOptions}
          value={release}
          onChange={onChangeCheckedList}
        />
      </div>
      <Button
        stylize={true}
        type="primary"
        style={{ margin: '16px auto 0 auto' }}
        onClick={onSubmit}
      >
        执行
      </Button>
    </Fragment>
  );
};

export default YuJingXingDong;
