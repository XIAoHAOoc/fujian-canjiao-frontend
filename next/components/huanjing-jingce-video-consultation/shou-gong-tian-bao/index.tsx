import React, { useState } from 'react';
import style from './index.module.css';
import SearchMoudle from '../../common/Form';
import TableMoudle from '../../common/table';

const FjcjHandFillinge = (props) => {
  const [searchParams, setSearchParams] = useState({
    devType: undefined
  });
  // 表单控制选项
  const [formControlOptions, setFormControlOptions] = useState({
    formOptions: {
      layout: 'inline',
      wrapperCol: {
        span: 14,
        offset: 1
      },
      onFinish: (value) => {
        search(value);
      }
    },
    formList: [
      {
        label: '监测设备名称：',
        type: 'select',
        name: 'devType',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 5,
        optionList: [
          { id: '无人机', text: '无人机' },
          { id: '无人船', text: '无人船' },
          { id: '应急监测车', text: '应急监测车' }
        ]
      }
    ]
  });

  //查询条件查询数据
  const search = (value) => {
    setSearchParams((prev) => {
      return { ...prev, ...value };
    });
  };

  return (
    <div className={style['container']}>
      <div className={style['search']}>
        <SearchMoudle options={formControlOptions} />
      </div>
      <div className={style['table']}>
        <div className={style['table-title']}>手工监测数据</div>
        <TableMoudle
          {...props}
          importable={true}
          exportable={true}
          query={{ ...props.query, ...searchParams }}
        />
      </div>
    </div>
  );
};

export default FjcjHandFillinge;
