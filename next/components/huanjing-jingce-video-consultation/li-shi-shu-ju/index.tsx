import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import SearchMoudle from '../../common/Form';
import TableMoudle from '../../common/table';
import { getMonitoringDropDown } from '@api/index';
import { getDropDownApi, getHistoryApi } from '@api/video-consultation';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import { first, last } from 'lodash';
import dayjs, { Dayjs } from 'dayjs';
import { Button, Tag } from 'antd';
import { javadownloadFileApi } from '@api/public';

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

const enumLv = (type: any) => {
  switch (type) {
    case true:
      return <Tag color="#f50">超标</Tag>;

    default:
      return <Tag color="#87d068">正常</Tag>;
  }
};
const FjcjDataHistory = (props: any) => {
  const [searchParams, setSearchParams] = useState<any>({
    equipment: 1
  });

  const searchFormRef = useRef(null);

  const exportData = () => {
    javadownloadFileApi({
      url: '/fuJianCanJiao/d-admin/monitoring/excelHistory',
      params: searchParams,
      filename: `视频会商历史数据-${dayjs().format('YYYY-MM-DD HH:mm:ss')}.xls`
    });
  };
  // 表单控制选项
  const [formControlOptions, setFormControlOptions] = useState({
    formOptions: {
      layout: 'inline',
      wrapperCol: {
        span: 15,
        offset: 1
      },
      onFinish: (value: any) => {
        // value.monitoringTime = dayjs(value.monitoringTime).format('YYYY-MM-DD HH:mm:ss');
        setSearchParams({
          equipment: 1,
          event: value?.event,
          itemId: value?.itemId,
          water: value?.water,
          beginTime: (first(value?.times) as Dayjs)?.format('YYYY-MM-DD HH:mm:ss'),
          endTime: (last(value?.times) as Dayjs)?.format('YYYY-MM-DD HH:mm:ss')
        });
      },
      onReset: () => {
        searchFormRef?.current?.resetFields();
      }
    },
    expansionBtn: <Button onClick={exportData}>导出</Button>,
    formList: [
      {
        label: '事件名称',
        type: 'input',
        name: 'event',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 5
      },
      {
        label: '水体名称',
        type: 'input',
        name: 'water',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 5
      },
      {
        label: '监测项目',
        type: 'select',
        name: 'itemId',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 5,
        optionList: []
      },
      {
        label: '监测时间：',
        type: 'rangePicker',
        name: 'times',
        attrs: {
          allowClear: true,
          showTime: true
        },
        span: 5
      }
    ]
  });

  useEffect(() => {
    getDropDownList();
  }, []);

  const getDropDownList = async () => {
    const { data } = await getDropDownApi();
    setFormControlOptions((pre) => {
      let newData = { ...pre };
      newData.formList.find(({ name }) => name === 'itemId').optionList = data?.items?.map(
        ({ value, label }) => ({
          id: value,
          text: label
        })
      );
      return newData;
    });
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
          columns={[
            {
              title: '序号',
              render: (_, data, index) => {
                return index + 1;
              }
            },
            { title: '船舶编号', dataIndex: 'node' },
            { title: '事件名称', dataIndex: 'event' },
            { title: '水体名称', dataIndex: 'water' },
            { title: '经度', dataIndex: 'lon' },
            { title: '纬度', dataIndex: 'lat' },
            { title: '监测时间', dataIndex: 'monitoringTime' },
            { title: '监测项目', dataIndex: 'cnName' },
            { title: '浓度', dataIndex: 'value' },
            { title: '参考限值', dataIndex: 'limitValue' },
            {
              title: '水质标准',
              dataIndex: 'standard',
              render: (_: number) => {
                return enumstandard(_);
              }
            },
            {
              title: '超标警报',
              dataIndex: 'lv',
              render: (_: boolean) => {
                return enumLv(_);
              }
            }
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

export default FjcjDataHistory;
