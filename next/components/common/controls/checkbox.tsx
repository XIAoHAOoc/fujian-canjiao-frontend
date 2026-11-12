/**
 * 多选
 */
import React, { useState, useEffect } from 'react';
import { Checkbox, Divider } from 'antd';
import type { CheckboxChangeEvent } from 'antd/es/checkbox';
import type { CheckboxValueType } from 'antd/es/checkbox/Group';
import antd from '@style/antd.module.css';

const CheckboxGroup = Checkbox.Group;

const Checkboxs = ({ stylize = false, ...props }) => {
  const [checkedList, setCheckedList] = useState<CheckboxValueType[]>(props?.value);
  const [indeterminate, setIndeterminate] = useState(false);
  const [checkAll, setCheckAll] = useState(false);

  useEffect(() => {
    setIndeterminate(!!props?.value?.length && props?.value?.length < props?.options.length);
  }, []);

  const onChange = (list: CheckboxValueType[]) => {
    setCheckedList(list);
    setIndeterminate(!!list.length && list.length < props?.options.length);
    setCheckAll(list.length === props?.options.length);
    props?.onChange(list);
  };

  const onCheckAllChange = (e: CheckboxChangeEvent) => {
    setCheckedList(e.target.checked ? props?.options : []);
    setIndeterminate(false);
    setCheckAll(e.target.checked);
    props?.onChange(e.target.checked ? props?.options : []);
  };

  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <Checkbox indeterminate={indeterminate} onChange={onCheckAllChange} checked={checkAll}>
        全选
      </Checkbox>
      <CheckboxGroup {...props} value={checkedList} onChange={onChange} />
    </div>
  );
};

export default Checkboxs;
