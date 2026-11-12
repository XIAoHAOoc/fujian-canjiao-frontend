import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import SearchMoudle from '../../common/Form';
import TableMoudle from '../../common/table';
import { Button, Modal } from 'antd';

const FjcjJiaoXueInfoCard = (props) => {
  const [modal1Open, setModal1Open] = useState(false);
  const [eventName, setEventName] = useState('');
  const [newProps, setNewProps] = useState({});
  const [searchEventId, setSearchEventId] = useState(undefined);
  const [searchParams, setSearchParams] = useState({
    eventType: undefined,
    pollutantType: undefined,
    sceneObject: undefined
  });
  // 表单控制选项
  const [formControlOptions, setFormControlOptions] = useState({
    formOptions: {
      layout: 'inline',
      wrapperCol: {
        span: 15,
        offset: 1
      },
      onFinish: (value) => {
        search(value);
      },
      onReset: () => {
        setSearchParams((prev) => {
          return { ...prev, ...searchParams };
        });
      }
    },
    formList: [
      {
        label: '事件类型：',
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
        span: 6,
        optionList: [
          { id: '装卸输送类事件', text: '装卸输送类事件' },
          { id: '生产运行类事件', text: '生产运行类事件' },
          { id: '交通运输类事件', text: '交通运输类事件' },
          { id: '生产储存类事件', text: '生产储存类事件' }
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
        span: 6,
        optionList: [
          { id: '易燃危险品', text: '易燃危险品' },
          { id: '可燃性有机物', text: '可燃性有机物' },
          { id: '易燃液体', text: '易燃液体' },
          { id: '有毒气体', text: '有毒气体' }
        ]
      },
      {
        label: '情景对象：',
        type: 'select',
        name: 'sceneObject',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 6,
        optionList: [
          { id: '企业', text: '企业' },
          { id: '园区（企业）', text: '园区（企业）' },
          { id: '区域（流域）', text: '区域（流域）' },
          { id: '区域（道路）', text: '区域（道路）' }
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

  const cardDetail = (data) => {
    let newUrl = {
      url: props.subPath,
      columnsMap: {
        eventId: { hidden: true },
        cardId: { hidden: true }
      },
      fieldsMap: {
        eventId: { hidden: true }
      }
    };
    setSearchEventId(data.eventId);
    setNewProps(newUrl);
    setEventName(data.eventName + `(导入时需填写事件id,本条事件id： ${data.eventId})`);
    setModal1Open(true);
  };

  return (
    <div className={style['container']}>
      <div className={style['search']}>
        <SearchMoudle options={formControlOptions} />
      </div>
      <div className={style['table']}>
        <div className={style['table-title']}>教学信息卡</div>
        <TableMoudle
          {...props}
          query={searchParams}
          columnsMap={{
            ...props.columnsMap,
            operation: {
              type: 'button',
              items: [
                {
                  type: 'button',
                  text: '教学信息卡',
                  onClick: (item) => {
                    cardDetail(item.record);
                  }
                }
              ]
            }
          }}
        />
      </div>
      <Modal
        title={eventName}       
        bodyStyle={{ height: 600, overflowY: 'auto' }}
        width={1200}
        open={modal1Open}
        onOk={() => setModal1Open(false)}
        onCancel={() => setModal1Open(false)}
        footer={null}
      >
        <TableMoudle
          {...newProps}
          query={{ eventId: searchEventId }}
          defaultValues={{ eventId: searchEventId }}
          scroll={{ y: 400 }}
        />
      </Modal>
    </div>
  );
};

export default FjcjJiaoXueInfoCard;
