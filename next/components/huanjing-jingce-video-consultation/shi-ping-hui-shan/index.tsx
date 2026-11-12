import { Button, Card, Col, Radio, RadioChangeEvent, Row, Segmented, Space, Tag } from 'antd';
import { nanoid } from 'nanoid';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useOutlet, useParams } from 'react-router-dom';
import { Outlet } from 'react-router-dom';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import style from './index.module.scss';
import type { ColumnsType } from 'antd/es/table';
import { Datum, Line, LineConfig } from '@ant-design/charts';
import mockData from '@tools/mockData';
import CjVideo from '@components/common/video';
import getConfig from 'next/config';
import { PlusOutlined } from '@ant-design/icons';
import { GlobalContext } from '@context/global';
import { useAniamteToStartPoint, useQsMark, useTrackLine } from './useZouHang';
import dayjs from 'dayjs';
import { isEmpty } from 'lodash';

const enumLevel = (level) => {
  switch (level) {
    case 1:
      return <Tag color="#87d068">异常</Tag>;
    case 2:
      return <Tag color="#2db7f5">注意</Tag>;

    case 3:
      return <Tag color="#108ee9">警告</Tag>;

    default:
      return <Tag color="#f50">高报</Tag>;
  }
};

const FjcjYinJiShipinHuiShan = (props) => {
  const { publicRuntimeConfig } = getConfig();
  const [currentMode, setCurrentMode] = useState(1);
  const tableRef = useRef<any>();
  const { state } = useContext(GlobalContext);
  // 表格参数
  const [query, setQuery] = useState({
    queryStatus: 0,
    equipmentName: '无人机',
    endTime: dayjs()?.format('YYYY-MM-DD HH:mm:ss'),
    page: null,
    size: null
  });

  // 表格返回数据
  const [tableData, setTableData] = useState([]);

  // 表格数据回调
  const onDataSource = (data: any) => {
    setTableData(data);
  };

  // 当前物质选项
  const [segmentValue, setSegmentValue] = useState<string>('');

  const chartsConfig: LineConfig = useMemo(() => {
    return {
      data: tableData
        ?.filter(({ monitoringItems }) => monitoringItems === segmentValue)
        ?.map((item: any) => ({
          ...item,
          time: dayjs(item?.monitoringTime)?.format('HH:mm'),
          value: Number(item?.concentration?.replace('ppm', '')),
          meta: {
            alias: item?.monitoringItems
          }
        })),
      padding: 'auto',
      xField: 'time',
      yField: 'value',
      tooltip: {
        fields: ['meta', 'value'],
        formatter: (datum: Datum) => {
          return { name: datum?.meta?.alias, value: datum.value + 'ppm' };
        }
      },
      yAxis: {
        title: {
          text: 'ppm',
          style: {
            fill: '#fff'
          },
          position: 'end'
        }
      },
      xAxis: {
        tickCount: 5
      },
      smooth: true
    };
  }, [tableData, segmentValue]);

  // 物质选项
  const segmentOptions = useMemo(() => {
    const wuzhi = tableData?.map((item) => item?.monitoringItems);

    setSegmentValue(wuzhi[0]);
    return [...new Set(wuzhi)]?.map((item: string) => ({
      label: item,
      value: item
    }));
  }, [tableData]);

  // 数据来源选项
  const [options, setOptions] = useState([
    {
      label: '无人机',
      value: nanoid()
    },
    {
      label: '无人船',
      value: nanoid()
    },
    {
      label: '应急监测车',
      value: nanoid()
    }
  ]);
  const [optionsValue, setOptionsValue] = useState(options[0]?.value);
  const radioOnChange = (e: RadioChangeEvent) => {
    setOptionsValue(e?.target?.value);
  };
  useEffect(() => {
    setQuery((pre: any) => {
      return {
        ...pre,
        queryStatus: currentMode,
        equipmentName: options?.find(({ value }) => value === optionsValue)?.label
      };
    });
  }, [currentMode, optionsValue]);

  // 地图数据
  const mapData = useMemo(() => {
    const uniqueData = Object.values(
      tableData.reduce((acc, cur) => {
        if (!acc[cur.monitoringPoint]) {
          acc[cur.monitoringPoint] = cur;
        }
        return acc;
      }, {})
    );

    return uniqueData?.map(
      (
        {
          id,
          monitoringPoint,
          monitoringItems,
          concentration,
          monitoringTime,
          lon,
          lat,
          level
        }: any,
        i: number,
        arr: any
      ) => {
        return {
          id,
          monitoring: {
            name: monitoringPoint,
            project: monitoringItems,
            concentration: Number(concentration?.replace('ppm', '')),
            time: dayjs(monitoringTime)?.format('YYYY-MM-DD HH:mm:ss')
          },
          isStart: i === 0 ? true : false,
          isEnd: i === arr?.length - 1 ? true : false,
          coordinate: {
            longitude: Number(lon),
            latitude: Number(lat)
          },
          warningLevel: level
        };
      }
    );
  }, [tableData]);

  useQsMark(mapData);
  useTrackLine(mapData);
  useAniamteToStartPoint(mapData);

  const [videoList, setVideoList] = useState(props?.videoList);
  const renderVideo = (video: any) => {
    switch (video.type) {
      case 'video':
        return (
          <div className="w-full flex flex-col items-center">
            <CjVideo
              options={{
                poster: `${publicRuntimeConfig.basePath}${video?.poster}`,
                autoplay: video?.autoplay || false,
                sources: [
                  {
                    src: video?.src || null,
                    type: 'video/flv'
                  }
                ],
                ...video?.options
              }}
            ></CjVideo>
            <h3 className="text-[var(--theme-color)] mt-2">{video?.title}</h3>
          </div>
        );
      default:
        return (
          <div className="bg-gray-50 flex justify-center items-center  bg-opacity-25 h-[140px] text-6xl text-[var(--theme-color)]">
            <PlusOutlined className="cursor-pointer hover:text-7xl" />
          </div>
        );
    }
  };
  return (
    <div className={`layout-style-container flex  antd-stylize justify-between`}>
      <Card className="overflow-y-auto w-[640px] pt-4 ">
        <Row justify="end" className="mb-2">
          <Col>
            <Space.Compact>
              <Button
                type={currentMode === 0 ? 'primary' : 'default'}
                onClick={() => setCurrentMode(0)}
              >
                实时监测数据
              </Button>
              <Button
                type={currentMode === 1 ? 'primary' : 'default'}
                onClick={() => setCurrentMode(1)}
              >
                历史监测数据
              </Button>
            </Space.Compact>
          </Col>
        </Row>

        <Row className="mb-2">
          <Col>
            <Radio.Group
              options={options}
              value={optionsValue}
              onChange={radioOnChange}
            ></Radio.Group>
          </Col>
        </Row>

        <Row className="mb-4">
          <Col className="overflow-hidden">
            <PaginationTable
              tableRef={tableRef}
              onDataSource={onDataSource}
              {...props}
              rowKey={(record) => record?.id}
              containerClassName={`${style.tableContainer}`}
              creatable={false}
              scroll={{
                y: 200
              }}
              query={query}
              deletable={false}
              toolbar={false}
              exclude={['rownum', 'operation']}
              pagination={false}
              columnsMap={{
                id: {
                  hidden: true
                },
                detectionPerson: {
                  hidden: true
                },
                dataSource: {
                  hidden: true
                },
                referenceLimit: {
                  hidden: true
                },
                equipmentName: {
                  hidden: true
                },
                analysisTime: {
                  hidden: true
                },
                lon: {
                  hidden: true
                },
                lat: {
                  hidden: true
                },
                level: {
                  render: (_) => {
                    return enumLevel(_);
                  }
                }
              }}
              rowSelection={null}
            ></PaginationTable>
          </Col>
        </Row>

        <Row gutter={[4, 10]}>
          <Col span={24}>
            <h2 className="text-[var(--theme-color)] text-base">数据变化情况</h2>
          </Col>
          <Col span={24} className="mb-4 overflow-auto">
            <Segmented
              block
              options={segmentOptions}
              value={segmentValue}
              onChange={(val: string) => setSegmentValue(val)}
            ></Segmented>
          </Col>
          <Col span={24} className="h-[300px]">
            <Line {...chartsConfig}></Line>
          </Col>
        </Row>
      </Card>
      <div className="max-h-full  w-[300px] flex flex-col overflow-hidden layout-style-card p-0">
        <h2 className="text-[var(--theme-color)] text-base text-center p-2">视频会商</h2>
        <div className="h-full p-4  w-full overflow-y-auto">
          <Space direction="vertical" size="large" className="w-full">
            {videoList?.map((video) => {
              return renderVideo(video);
            })}
          </Space>
        </div>
      </div>
    </div>
  );
};
export default FjcjYinJiShipinHuiShan;
