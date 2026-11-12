import { AimOutlined, CloseOutlined, EnvironmentOutlined } from '@ant-design/icons';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import style from './index.module.scss';

import {
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Table,
  Tabs
} from 'antd';
import { first, isEmpty, isNil } from 'lodash';
import { nanoid } from 'nanoid';
import { useContext, useEffect, useState } from 'react';
import * as maptalks from 'maptalks';
import mockData from '@tools/mockData';
import ReactDOMServer from 'react-dom/server';
import { GlobalContext } from '@context/global';
import StyleLayoutCard from '@components/common/style-layout-card';
import { useLayer } from '@hooks/mapHooks';
import { getAssetsApi } from '@api/yjzydd';
import dayjs from 'dayjs';
import getConfig from 'next/config';

const FjcjYinJiZiyuanDiaoDu = (props) => {
  const { state } = useContext(GlobalContext);
  const { publicRuntimeConfig } = getConfig();

  // 资源类型
  const [resourceList, setResourceList] = useState<any>([
    {
      label: '应急设施',
      key: 0,
      value: 0,
      tableColumns: [
        { title: '设施名称', dataIndex: ['name'], render: (_: any) => _ || '-' },
        { title: '设施用途', dataIndex: ['use'], render: (_: any) => _ || '-' },
        { title: '数量', dataIndex: ['num'], render: (_: any) => _ || '-' },
        { title: '距离(km)', dataIndex: ['distance'], render: (_: any) => _ || '-' }
      ],
      pointIcon: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／应急队伍@2x (1).png`
    },
    {
      label: '应急队伍',
      value: 1,
      key: 1,

      tableColumns: [
        { title: '队伍名称', dataIndex: ['name'], render: (_: any) => _ || '-' },
        { title: '专业领域', dataIndex: ['professional'], render: (_: any) => _ || '-' },
        { title: '所属单位', dataIndex: ['belongUnit'], render: (_: any) => _ || '-' },
        { title: '距离(km)', dataIndex: ['distance'], render: (_: any) => _ || '-' }
      ],
      pointIcon: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／应急队伍@2x.png`
    },
    {
      label: '专家资源',
      key: 2,

      value: 2,
      tableColumns: [
        { title: '单位名称', dataIndex: ['name'], render: (_: any) => _ || '-' },
        { title: '详情描述', dataIndex: ['describe'], render: (_: any) => _ || '-' },
        {
          title: '专家数',
          render: (_: any, record: any) => {
            return record?.child?.length || '-';
          }
        },
        { title: '距离(km)', dataIndex: ['distance'], render: (_: any) => _ || '-' }
      ],
      childTableColumns: [
        { title: '序号', render: (_: any, record: any, i: number) => i + 1 },
        { title: '专家名', dataIndex: 'name', render: (_: any) => _ || '-' },
        { title: '专业领域', dataIndex: 'professional', render: (_: any) => _ || '-' },
        { title: '职称、职务', dataIndex: 'office', render: (_: any) => _ || '-' },
        { title: '联系电话', dataIndex: 'phone', render: (_: any) => _ || '-' }
      ],
      pointIcon: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／专家资源@2x.png`
    },
    {
      label: '应急机构',
      key: 3,

      value: 3,
      tableColumns: [
        { title: '机构名称', dataIndex: ['name'], render: (_: any) => _ || '-' },
        { title: '机构类型', dataIndex: ['type'], render: (_: any) => _ || '-' },
        { title: '距离(km)', dataIndex: ['distance'], render: (_: any) => _ || '-' }
      ],
      pointIcon: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／应急机构@2x.png`
    },
    {
      label: '应急避难场所',
      key: 4,

      value: 4,
      tableColumns: [
        { title: '应急避险场所名称', dataIndex: ['name'], render: (_: any) => _ || '-' },
        { title: '容纳人数', dataIndex: ['capacity'], render: (_: any) => _ || '-' },
        { title: '距离(km)', dataIndex: ['distance'], render: (_: any) => _ || '-' }
      ],
      pointIcon: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／应急避难场所@2x.png`
    },
    {
      label: '应急物资库',
      key: 5,
      value: 5,
      tableColumns: [
        { title: '物资库名称', dataIndex: ['name'], render: (_: any) => _ || '-' },
        { title: '物资库类型', dataIndex: ['type'], render: (_: any) => _ || '-' },
        {
          title: '物资数量',
          dataIndex: ['num'],
          render: (_: any, record: any) => {
            return record?.child?.length || '-';
          }
        },
        { title: '距离(km)', dataIndex: ['distance'], render: (_: any) => _ || '-' }
      ],
      childTableColumns: [
        { title: '序号', render: (_: any, record: any, i: number) => i + 1 },
        { title: '物资名称', dataIndex: 'name', render: (_: any) => _ || '-' },
        { title: '物资类型', dataIndex: 'classification', render: (_: any) => _ || '-' },
        { title: '品牌', dataIndex: 'brand', render: (_: any) => _ || '-' },
        { title: '型号', dataIndex: 'model', render: (_: any) => _ || '-' },
        { title: '规格', dataIndex: 'storeUnit', render: (_: any) => _ || '-' },
        { title: '储备量', dataIndex: 'storeNum', render: (_: any) => _ || '-' },
        {
          title: '过期/报废日期',
          dataIndex: 'expirationTime',
          render: (_: any) => dayjs(_)?.format('YYYY-MM-DD') || '-'
        },
        { title: '用途', dataIndex: 'use', render: (_: any) => _ || '-' },
        { title: '联系人', dataIndex: 'contact', render: (_: any) => _ || '-' },
        { title: '联系电话', dataIndex: 'phone', render: (_: any) => _ || '-' }
      ],
      pointIcon: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／应急资源库@2x.png`
    }
  ]);
  // 拾取坐标
  const [chooseCoordIsOpen, setChooseCoordIsOpen] = useState(false);

  // 选择的资源类型
  const [tabsItems, setTabsItems] = useState<any>([]);

  // 当前tab
  const [current, setCurrent] = useState<any>();
  const [data, setData] = useState<any>({});
  const [currentTab, setCurrentTab] = useState<any>({});
  const [list, setList] = useState<any>([]);

  const layer = useLayer('ziyuan');
  const createMapLayer = ({ center, data, radius, tabInfo }: any) => {
    layer?.clear();

    state?.map?.animateTo({ center: center, zoom: 8 }, { duration: 1000 });
    // 选取的位置
    new maptalks.Marker(center, {
      symbol: {
        markerType: 'pin',
        markerFile: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／事故点@2x.png`,
        markerFillOpacity: 1,
        markerLineColor: '#ffffff',
        markerLineWidth: 3,
        markerLineOpacity: 1,
        markerLineDasharray: [],
        markerWidth: 40,
        markerHeight: 40,
        markerDx: 0,
        markerDy: 0,
        markerOpacity: 1
      }
    })?.addTo(layer);
    // 范围
    new maptalks.Circle(center, radius * 1000, {
      symbol: {
        lineColor: '#00D4FF',
        lineWidth: 2,
        lineDasharray: [20, 10],
        polygonFillOpacity: 0
      }
    }).addTo(layer);

    // 资源点位
    const assetsPoint = data?.map(
      ({
        name,
        lon,
        lat,
        distance,
        phone,
        belongUnit,
        contact,
        quantity,
        professional,
        child
      }: any) => {
        const content = ReactDOMServer.renderToStaticMarkup(
          <Descriptions title={name} size="small" column={2} className="min-w-[37.5rem]">
            <Descriptions.Item label="数量">{quantity || '-'}</Descriptions.Item>
            <Descriptions.Item label="专业领域">{professional || '-'}</Descriptions.Item>
            <Descriptions.Item label="所属单位">{belongUnit || '-'}</Descriptions.Item>
            <Descriptions.Item label="联系人">{contact || '-'}</Descriptions.Item>
            <Descriptions.Item label="联系电话">{phone || '-'}</Descriptions.Item>
            <Descriptions.Item label="距离中心点">{distance || '-'} km</Descriptions.Item>

            <Descriptions.Item span={2}>
              {child ? (
                <Table
                  dataSource={child}
                  columns={tabInfo?.childTableColumns}
                  size="small"
                  pagination={false}
                ></Table>
              ) : null}
            </Descriptions.Item>
          </Descriptions>
        );
        return new maptalks.Marker([lon, lat], {
          symbol: {
            markerFile: tabInfo?.pointIcon,
            markerWidth: 30,
            markerHeight: 30,
            textName: tabInfo?.label,
            textAlign: 'center',
            textFill: '#FFFFFF',
            textOpacity: 1,
            textHaloFill: '#00D4FF',
            textHaloRadius: 1,
            markerDx: 0,
            markerDy: -12,
            markerOpacity: 1
          }
        }).setInfoWindow({
          content
        });
      }
    );

    layer?.addGeometry(assetsPoint);
  };
  useEffect(() => {
    if (!layer || isEmpty(data)) return;

    const { lat, lon, radius } = data;
    createMapLayer({
      center: [lon, lat],
      data: list,
      radius,
      tabInfo: currentTab
    });
  }, [data, list, layer]);

  const onFinish = (vals: any) => {
    const { longitude, latitude, radius, resourceType } = vals;

    const tabsItems = resourceType?.map((resId: string | number) => {
      return resourceList?.find((reso: any) => reso?.value === resId);
    });

    setTabsItems(tabsItems);
    setCurrent((first(tabsItems) as any)?.key);
    setData({
      lon: longitude,
      lat: latitude,
      radius
    });
  };

  useEffect(() => {
    if (isNil(current) || isEmpty(data)) return;
    getAssetsApi({
      lon: data?.lon,
      lat: data?.lat,
      radius: data?.radius,
      type: current
    })
      .then(({ data }) => {
        setList(data);
      })
      .finally(() => {
        const currentTab = tabsItems?.find(({ key }) => key === current);
        setCurrentTab(currentTab);
      });
  }, [current, data]);
  const setCursorStyle = (e?: any) => {
    if (chooseCoordIsOpen) {
      state?.map?.setCursor('crosshair');
    } else {
      state?.map?.resetCursor();
    }
  };
  const getMapCoord = (e: any) => {
    if (!chooseCoordIsOpen) return;
    const { x, y } = e?.coordinate;

    form?.setFieldsValue({
      longitude: x,
      latitude: y
    });

    setChooseCoordIsOpen((pre) => !pre);
  };
  const setCursorGrab = () => {
    state?.map?.setCursor('grab');
  };
  useEffect(() => {
    if (isEmpty(state?.map)) return;
    setCursorStyle();
    state?.map?.on('movestart', setCursorGrab);
    state?.map?.on('moveend', setCursorStyle);

    state?.map?.on('click', getMapCoord);

    return () => {
      state?.map?.off('click', getMapCoord);
      state?.map?.off('movestart', setCursorGrab);
      state?.map?.off('moveend', setCursorStyle);
    };
  }, [chooseCoordIsOpen, state?.map]);
  const [form] = Form.useForm();

  return (
    <div className={`flex flex-col h-full items-start relative antd-stylize p-4`}>
      <StyleLayoutCard
        title="资源搜索条件"
        footer={null}
        showClose={false}
        className={`right-2 top-2 ${style['form-card']}`}
      >
        <Form
          validateMessages={{
            required: '${label} 是必选字段'
          }}
          form={form}
          onFinish={onFinish}
          layout="horizontal"
          labelCol={{
            span: 4
          }}
          labelAlign="left"
        >
          <Form.Item label="位置" required>
            <Form.Item
              className="mr-2 mb-0 inline-block"
              name="longitude"
              rules={[{ required: true }]}
            >
              <Input placeholder="经度" allowClear></Input>
            </Form.Item>
            <Form.Item
              className="mr-2 mb-0 inline-block"
              name="latitude"
              rules={[{ required: true }]}
            >
              <Input placeholder="纬度" allowClear></Input>
            </Form.Item>
            <EnvironmentOutlined
              onClick={() => setChooseCoordIsOpen((pre) => !pre)}
              className="cursor-pointer"
              style={{
                lineHeight: '100%',
                fontSize: 20,
                display: 'inline-block',
                color: chooseCoordIsOpen ? 'red' : '#fff'
              }}
            />
          </Form.Item>
          <Form.Item label="半径" name="radius" rules={[{ required: true }]}>
            <InputNumber addonAfter="km" min={0} />
          </Form.Item>
          <Form.Item label="资源类型" name="resourceType" rules={[{ required: true }]}>
            <Select
              mode="multiple"
              allowClear
              style={{ width: '100%' }}
              placeholder="请选择资源类型"
              options={resourceList}
            />
          </Form.Item>

          <Space>
            <Button type="primary" htmlType="submit">
              开始模拟
            </Button>
            <Button type="primary" htmlType="reset">
              重置
            </Button>
          </Space>
        </Form>
      </StyleLayoutCard>

      <StyleLayoutCard
        header={null}
        footer={null}
        className={`w-[37.5rem] left-2 top-2 ${style['form-card']} ${
          !isEmpty(tabsItems) ? '' : 'hidden'
        } `}
      >
        <>
          <Tabs activeKey={current} onChange={(key) => setCurrent(key)} items={tabsItems}></Tabs>
          <Table
            columns={currentTab?.tableColumns}
            dataSource={list}
            size="small"
            pagination={false}
          ></Table>
        </>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjYinJiZiyuanDiaoDu;
