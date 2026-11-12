import { javadownloadFileApi } from '@api/public';
import { getDropDownApi } from '@api/video-consultation';
import { Button, Space, Tag } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { first, last } from 'lodash';
import { useEffect, useRef, useState } from 'react';
import style from './index.module.css';

import SearchMoudle from '../../common/Form';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import { useNavigate } from 'react-router-dom';

const enumstandard = (source: number | string) => {
  switch (source) {
    case 1:
      return 'Ⅰ类';
    case 2:
      return 'Ⅱ类';
    case 3:
      return 'Ⅲ类';
    case 4:
      return 'Ⅳ类';
    case 5:
      return 'Ⅴ类';
    default:
      return '未定义';
  }
};

const Zouhangfenxi = (props: any) => {
  const [searchParams, setSearchParams] = useState<any>({});

  const searchFormRef = useRef(null);

  // 表单控制选项
  const [formControlOptions, setFormControlOptions] = useState({
    formOptions: {
      layout: 'inline',
      wrapperCol: {
        span: 15,
        offset: 1
      },
      onFinish: (value: any) => {
        setSearchParams({
          event: value?.event,
          beginTime: value?.startTime?.format('YYYY-MM-DD HH:mm:ss'),
          endTime: value?.endTime?.format('YYYY-MM-DD HH:mm:ss')
        });
      },
      onReset: () => {
        searchFormRef?.current?.resetFields();
      }
    },
    formList: [
      {
        label: '事件名称',
        type: 'input',
        name: 'event',
        attrs: {
          allowClear: true
        },
        span: 5
      },
      {
        label: '开始时间',
        type: 'datePicker',
        name: 'startTime',
        attrs: {
          allowClear: true,
          showTime: true
        },
        span: 5
      },
      {
        label: '结束时间',
        type: 'datePicker',
        name: 'endTime',
        attrs: {
          allowClear: true,
          showTime: true
        },
        span: 5
      }
    ]
  });

  const navigete = useNavigate();
  const toQsbaogao = (record: any) => {
    navigete(
      `/hjyjjcsphs/zouhangfenxi/qsbaogao?eventId=${record?.id}&eventName=${record?.event}&startTime=${record?.startTime}&endTime=${record?.endTime}`
    );
  };

  const toFxbaogao = (record: any) => {
    navigete(
      `/hjyjjcsphs/zouhangfenxi/fxbaogao?eventId=${record?.id}&eventName=${record?.event}&startTime=${record?.startTime}&endTime=${record?.endTime}`
    );
  };
  return (
    <div className={style['container']}>
      <div className={style['search']}>
        <SearchMoudle options={formControlOptions} formRef={searchFormRef} />
      </div>
      <div className={style['table']}>
        <PaginationTable
          rowSelection={null}
          query={searchParams}
          columnsMap={{
            operation: {
              title: '操作',
              render: (_, record) => {
                return (
                  <Space>
                    <Button type="link" onClick={() => toQsbaogao(record)}>
                      趋势报告
                    </Button>
                    <Button type="link" onClick={() => toFxbaogao(record)}>
                      分析报告
                    </Button>
                    {/* <Button type="link">地图查看</Button> */}
                  </Space>
                );
              }
            }
          }}
          extendColumns={[
            { title: '船舶编号', dataIndex: 'node' },
            { title: '事件名称', dataIndex: 'event' },
            {
              title: '水质标准',
              dataIndex: 'standard',
              render: (_: number) => {
                return enumstandard(_);
              }
            },
            { title: '水体名称', dataIndex: 'water' },
            {
              title: '开始时间',
              dataIndex: 'startTime'
            },
            {
              title: '结束时间',
              dataIndex: 'endTime'
            },
            {
              title: '起点位置',
              render: (_, record: any) => {
                return `${record?.startLon || ''},${record?.startLat || ''}`;
              }
            },
            {
              title: '终点位置',
              render: (_, record: any) => {
                return `${record?.endLon || ''},${record?.endLat || ''}`;
              }
            },
            { title: '监测物质', dataIndex: 'item' }
          ]}
          creatable={false}
          toolbar={false}
          deletable={false}
          {...props}
        ></PaginationTable>
      </div>
    </div>
  );
};

export default Zouhangfenxi;
