import React, { memo, useContext, useEffect, useMemo, useRef, useState } from 'react';
import style from './index.module.css';
import { useNavigate, Outlet } from 'react-router-dom';
import {
  Empty,
  FloatButton,
  Form,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Tabs,
  Tag,
  message
} from 'antd';
import { Area, AreaConfig } from '@ant-design/charts';
import StyleLayoutCard from '@components/common/style-layout-card';
import { differenceBy, first, isEmpty, last } from 'lodash';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import dayjs from 'dayjs';
import { BorderOutlined, PlusOutlined } from '@ant-design/icons';
import { GlobalContext } from '@context/global';
import {
  getDropDownApi,
  createEventApi,
  getmonitorApi,
  getMonitorListApi,
  getVideosApi,
  getBoatsRouteApi,
  finishEventApi
} from '@api/video-consultation';
import { nanoid } from 'nanoid';
import {
  useAniamteToStartPoint,
  usePointPosition,
  useQsMark,
  useTrackLine
} from '../shi-ping-hui-shan/useZouHang';
import usePolling from '@hooks/usePolling';

import getConfig from 'next/config';
import FlvPlayer from '@components/common/video/flv-player';
import CjVideo from '@components/common/video';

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

const AreaCharts = memo((props: AreaConfig) => {
  return <Area {...props}></Area>;
});

const FjcjDataRealtime = (props: any) => {
  const { publicRuntimeConfig } = getConfig();

  const [open, setOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [form] = Form.useForm();
  const [eventInfo, setEventInfo] = useState({
    eventName: '',
    node: ''
  });
  // 船列表
  const [boats, setBoats] = useState([]);
  // 物质列表
  const [matters, setMatters] = useState([]);
  const [currentMatter, setCurrentMatter] = useState();
  const mattersOnchange = (val: any) => {
    setCurrentMatter(val);
  };
  // 水质标准
  const [stands, setStands] = useState([]);
  useEffect(() => {
    getDropDownApi().then(({ data }) => {
      setBoats(data?.points);
      setMatters(data?.items);
      setCurrentMatter((first(data?.items) as any)?.value);
      setStands(data?.sources);
    });
  }, []);

  // 折线图数据
  const [data, setData] = useState([]);
  const config: AreaConfig = useMemo(() => {
    return {
      data,
      xField: 'monitoringTime',
      yField: 'value',
      xAxis: false,
      tooltip: {
        fields: ['monitoringTime', 'value'],
        formatter: ({ value }) => {
          return { name: '监测值', value };
        }
      },
      animation: {
        enter: false
      },
      areaStyle: () => {
        return {
          fill: 'l(270) 0:#ffffff 0.5:#7ec2f3 1:#1890ff'
        };
      }
    };
  }, [data]);

  const getData = async (params?: any) => {
    try {
      const { data } = await getmonitorApi(params);
      setEventInfo({
        eventName: data?.eventName,
        node: data?.node
      });
      data.data = data?.data?.reverse();
      setData((pre) => {
        if (data?.eventName !== eventInfo?.eventName) {
          pre = [];
        }
        const diffres = differenceBy(data.data, pre, 'id');
        diffres?.forEach((item) => pre?.push(item));

        return pre;
      });
    } catch (err) {}
  };

  useEffect(() => {
    setData((pre) => []);
  }, [currentMatter]);
  usePolling({
    fun: getData,
    funParams: {
      itemId: currentMatter
    },
    times: 5000,

    watchOptions: [currentMatter]
  });

  const onFinish = (vals: any) => {
    setConfirmLoading((pre) => !pre);
    createEventApi({
      ...vals,
      node: last(boats)?.note
    })
      .then(({ data, message: msg }: any) => {
        message.success(msg);
        setOpen(false);
      })
      .finally(() => {
        setConfirmLoading((pre) => !pre);
      });
  };

  const [dataSource, setDataSource] = useState([]);
  const getDataSource = async () => {
    try {
      const { data } = await getMonitorListApi();

      setDataSource(
        data?.map((item: any) => ({
          ...item,
          key: nanoid()
        }))
      );
    } catch (err) {
      console.log(err);
    }
  };

  usePolling({
    fun: getDataSource,
    times: 5000
  });

  const [videoList, setVideoList] = useState([]);
  const getVideoList = async () => {
    try {
      const { data } = await getVideosApi();

      data ? setVideoList([data]?.filter(({ online }) => online === true)) : setVideoList([]);
    } catch (err) {}
  };
  useEffect(() => {
    getVideoList();
  }, []);

  const [boatsRoutes, setBoatsRoutes] = useState<any>([]);
  const getBoatsRoute = async () => {
    try {
      const { data } = await getBoatsRouteApi();
      setBoatsRoutes(data?.reverse());
    } catch (error) {}
  };
  const { state } = useContext(GlobalContext);
  const { map } = state;

  useEffect(() => {
    if (!map) return;
    getBoatsRouteApi()?.then(({ data }) => {
      if (isEmpty(data)) return;
      map?.animateTo(
        {
          center: [(first(data) as any)?.lon, (last(data) as any)?.lat]
        },
        {
          duration: 3000
        }
      );
    });
  }, [map]);

  usePolling({
    fun: getBoatsRoute,
    times: 1000 * 10
  });
  usePointPosition(boatsRoutes);
  useTrackLine(boatsRoutes);

  const finishEvent = () => {
    finishEventApi().then(({ message: msg }: any) => {
      message.success(msg);
    });
  };
  // useAniamteToStartPoint(boatsRoutes);

  return (
    <div className={`antd-stylize flex justify-between h-full overflow-hidden`}>
      <StyleLayoutCard
        style={{
          width: '40rem'
        }}
        title={`事件名称:${eventInfo?.eventName}`}
        titleExpandRight={
          <div className="flex-1 flex  justify-end">船舶编号:{eventInfo?.node}</div>
        }
        footer={null}
        showClose={false}
      >
        <div className="w-full overflow-x-auto py-2">
          {!isEmpty(matters) ? (
            <Segmented options={matters} value={currentMatter} onChange={mattersOnchange} />
          ) : null}
        </div>
        <div className="h-[18.75rem] pt-2">
          {isEmpty(data) ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={<p className="text-[var(--theme-color)]">暂无数据</p>}
            />
          ) : (
            <AreaCharts {...config}></AreaCharts>
          )}
        </div>

        <div className={`h-[20rem] mt-2 overflow-hidden  `}>
          <PaginationTable
            scroll={{
              y: '16rem'
            }}
            toolbar={false}
            creatable={false}
            deletable={false}
            rowSelection={false as any}
            pagination={false}
            dataSource={dataSource}
            columns={[
              {
                title: '水质标准',
                dataIndex: 'standard',
                render: (_: number) => {
                  return enumstandard(_);
                }
              },
              {
                title: '监测时间',
                dataIndex: 'monitoringTime'
              },
              {
                title: '监测项目',
                dataIndex: 'cnName'
              },
              {
                title: '监测值',
                dataIndex: 'value'
              },
              {
                title: '超标警报',
                dataIndex: 'lv',
                render: (_: boolean) => {
                  return enumLv(_);
                }
              }
            ]}
          ></PaginationTable>
        </div>
        <FloatButton
          onClick={() => setOpen(true)}
          icon={<PlusOutlined />}
          type="primary"
          style={{ right: -50, top: 0 }}
        />
        <Popconfirm
          title="提示："
          description="确定结束事件吗？"
          onConfirm={finishEvent}
          okText="确定"
          cancelText="取消"
        >
          <FloatButton
            className={style['float-btn']}
            icon={
              <BorderOutlined
                style={{
                  color: 'white'
                }}
              />
            }
            style={{ right: -50, top: 50 }}
          />
        </Popconfirm>
      </StyleLayoutCard>

      {isEmpty(videoList) ? null : (
        <StyleLayoutCard
          className={`  self-start max-h-full `}
          style={{
            width: '30rem'
          }}
          header={false}
          footer={null}
          showClose={false}
          bodyStyle={{
            paddingTop: 28
          }}
        >
          {videoList?.map(({ flv, hls, url }) => {
            return (
              <div className={`relative w-full   mb-2`} key={hls}>
                <CjVideo
                  className="w-full h-full"
                  options={{
                    sources: [
                      {
                        type: 'video/flv',
                        src: hls
                      }
                    ]
                  }}
                ></CjVideo>
              </div>
            );
          })}
        </StyleLayoutCard>
      )}

      <Modal
        title="新建事件"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={form?.submit}
        confirmLoading={confirmLoading}
        afterClose={form?.resetFields}
      >
        <Form
          form={form}
          onFinish={onFinish}
          validateMessages={{
            required: '${label}是必填字段！'
          }}
        >
          <Form.Item
            label="事件名称"
            name="event"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Input></Input>
          </Form.Item>
          <Form.Item
            label="水质标准"
            name="standard"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Select options={stands}></Select>
          </Form.Item>
          <Form.Item
            label="水体名称"
            name="water"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Input></Input>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default FjcjDataRealtime;
