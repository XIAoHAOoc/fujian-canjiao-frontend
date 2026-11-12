import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import SearchMoudle from '../../common/Form';
import TableMoudle from '../../common/table';
import { Button, Modal } from 'antd';

const FjcjRiskMonitorDatabase = (props) => {
  const [modal1Open, setModal1Open] = useState(false);
  const [searchParams, setSearchParams] = useState({
    eventType: undefined,
    pollutantType: undefined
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
        label: '环境污染类别：',
        type: 'select',
        name: 'eventType',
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
          { id: '大气污染', text: '大气污染' },
          { id: '水体污染', text: '水体污染' },
          { id: '大气污染、水体污染', text: '大气污染、水体污染' }
        ]
      },
      {
        label: '典型污染物类别：',
        type: 'select',
        name: 'pollutantType',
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
          { id: '化学品', text: '化学品' },
          { id: '油类', text: '油类' },
          { id: '重金属', text: '重金属' }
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
      {/* <div className={style['search']}>
        <SearchMoudle options={formControlOptions} />
      </div> */}
      <div className={style['table']}>
        <div className={style['table-title']}>环境风险物质基础数据库</div>
        <TableMoudle
          {...props}
          importable={true}
          exportable={true}
          query={searchParams}
          // assignColumn={(col) => {
          //   if (col.key === 'operation') {
          //     return {
          //       render: (text: string, record: any) => (
          //         <Button
          //           className={style.linkBtn}
          //           type="primary"
          //           size="small"
          //           onClick={() => setModal1Open(true)}
          //         >
          //           教学信息卡
          //         </Button>
          //       )
          //     };
          //   }
          // }}
        />
      </div>
      <Modal
        title=""
        style={{ top: 130 }}
        open={modal1Open}
        onOk={() => setModal1Open(false)}
        onCancel={() => setModal1Open(false)}
      >
        <TableMoudle {...props} toolbar={false} />
      </Modal>
    </div>
  );
};

export default FjcjRiskMonitorDatabase;
