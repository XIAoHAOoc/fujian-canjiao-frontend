import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Checkbox } from '@components/common/controls';
import Title from '@components/common/title';

// 预警发布
const YuJingFaBu = ({ event, onFlowSorting, release, setRelease }) => {
  const checkbOptions = ['电视', '互联网', '广播', '短信', '短信'];

  const onChangeCheckedList = (list: string[]) => {
    setRelease(list);
  };

  const onSubmit = () => {
    onFlowSorting(3);
  };

  return (
    <Fragment>
      <div className={style['event-detail']}>
        <Title title="警情发布内容" type={2}></Title>
        {event?.eventDetails}
      </div>
      <Title title="发布渠道" type={2}></Title>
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
        发布
      </Button>
    </Fragment>
  );
};

export default YuJingFaBu;
