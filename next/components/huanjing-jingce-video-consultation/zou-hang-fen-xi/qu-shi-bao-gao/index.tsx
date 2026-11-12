import { Button, Descriptions, Empty, Space } from 'antd';
import style from './index.module.css';
import { memo, useEffect, useState } from 'react';
import { Line, LineConfig } from '@ant-design/charts';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import dayjs from 'dayjs';
import { getTimeProps } from 'antd/es/date-picker/generatePicker';
import { useGetSearchParams } from '@hooks/routerHooks';
import { getQsApi } from '@api/video-consultation';
import { isEmpty } from 'lodash';
import { useNavigate } from 'react-router-dom';
import { javadownloadFileApi } from '@api/public';

const Lines = memo((props: any) => {
  const config: LineConfig = {
    data: props?.data
      ?.sort(
        (a: any, b: any) =>
          dayjs(a?.monitoringTime)?.valueOf() - dayjs(b?.monitoringTime)?.valueOf()
      )
      ?.map(({ itemId, units, cnName, ...others }) => ({
        ...others,
        series: `${itemId}-${cnName}(${units})`
      })),
    autoFit: true,
    xField: 'monitoringTime',
    yField: 'value',
    seriesField: 'series',

    legend: {
      layout: 'vertical',
      flipPage: true,
      position: 'left'
    },

    yAxis: {
      label: {
        // 数值格式化为千分位
        formatter: (v) => `${v}`.replace(/\d{1,3}(?=(\d{3})+$)/g, (s) => `${s},`)
      }
    }
  };

  return isEmpty(props?.data) ? <Empty></Empty> : <Line {...config} />;
});

const Qsbaogao = (props: any) => {
  const navigator = useNavigate();
  const { eventId, eventName, startTime, endTime } = useGetSearchParams(
    ({ eventId, ...others }) => ({
      eventId: Number(eventId),

      ...others
    })
  );
  const [data, setData] = useState([]);

  useEffect(() => {
    getQsApi({
      eventId
    }).then(({ data }) => {
      setData(data);
    });
  }, [eventId]);

  const exportData = () => {
    javadownloadFileApi({
      url: '/fuJianCanJiao/d-admin/monitoring/excelShipEvent',
      params: {
        eventId
      },
      filename: `走船分析-趋势报告-${eventName}.xls`
    });
  };
  return (
    <div className={`${style['container']}`}>
      <div className={`${style['card']} items-center flex mb-2 h-[80px]`}>
        <Descriptions size="small" column={4} contentStyle={{}} className={`${style['descript']}`}>
          <Descriptions.Item label="事件名称">{eventName}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{startTime}</Descriptions.Item>
          <Descriptions.Item label="结束时间">{endTime}</Descriptions.Item>
        </Descriptions>
        <Space>
          <Button onClick={exportData}>导出数据</Button>
          <Button onClick={() => navigator(-1)}>返回事件列表</Button>
        </Space>
      </div>

      <div className={`${style['card']} h-[25rem] flex flex-col justify-center  mb-2 `}>
        <Lines data={data}></Lines>
      </div>

      <div className={`${style['card']} h-full`}>
        <PaginationTable
          query={{
            eventId: eventId
          }}
          extendColumns={[
            {
              title: '时间',
              dataIndex: 'monitoringTime'
            },
            {
              title: '经度',
              dataIndex: 'lon'
            },
            {
              title: '纬度',
              dataIndex: 'lat'
            },
            {
              title: '电导率(mS/cm)',
              dataIndex: '65549'
            },
            {
              title: '电导率(uS/cm)',
              dataIndex: '65548'
            },
            {
              title: '溶解氧(mg/L)',
              dataIndex: '65716'
            },
            {
              title: '溶解氧(mg/L)',
              dataIndex: '65558'
            },
            {
              title: '酸碱度',
              dataIndex: '65542'
            },
            {
              title: '温度( ℃)',
              dataIndex: '65536'
            },
            {
              title: '浊度(NTU)',
              dataIndex: '65702'
            },
            {
              title: '盐度(ppt)',
              dataIndex: '65624'
            },
            {
              title: '化学需氧量(mg/L)',
              dataIndex: '65560'
            },
            {
              title: '氨氮( mg/l-N)',
              dataIndex: '65608'
            },
            {
              title: '氨氮(mg/L)',
              dataIndex: '65564'
            },
            {
              title: '叶绿素(ug/L)',
              dataIndex: '65744'
            }
          ]?.map((item) => ({
            ...item,
            render: (_: any) => (_ ? _ : '-')
          }))}
          exclude={['operation']}
          rowSelection={null}
          creatable={false}
          toolbar={false}
          deletable={false}
          containerStyle={{
            padding: 0
          }}
          {...props}
        ></PaginationTable>
      </div>
    </div>
  );
};

export default Qsbaogao;
