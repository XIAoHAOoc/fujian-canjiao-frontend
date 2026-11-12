import { AimOutlined, CloseOutlined, EnvironmentOutlined } from '@ant-design/icons';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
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
  Tabs
} from 'antd';
import { isEmpty } from 'lodash';
import { nanoid } from 'nanoid';
import { useContext, useEffect, useState } from 'react';
import * as maptalks from 'maptalks';
import mockData from '@tools/mockData';
import ReactDOMServer from 'react-dom/server';
import style from './index.module.scss';
import { GlobalContext } from '@context/global';
import StyleLayoutCard from '@components/common/style-layout-card';
import { getMattersApi, getSafetyApi } from '@api/yingjijiancegelishusan';
import { useLayer } from '@hooks/mapHooks';
const FjcjYinJiGeliShusan = (props) => {
  const { state } = useContext(GlobalContext);
  const mapLayerName = 'gelishusan';
  const [form] = Form.useForm();
  // #region 表单数据源
  // 物质列表
  const [sunstanceList, setsunstanceList] = useState<any>([
    {
      value: nanoid(),
      label: '四氧化二氮'
    },
    {
      value: nanoid(),
      label: '三氟化硼'
    },
    {
      value: nanoid(),
      label: '压缩环氧乙烷'
    },
    {
      value: nanoid(),
      label: '甲基氯甲基醚'
    },
    {
      value: nanoid(),
      label: '三甲基氯硅烷（水中碾磨)'
    },
    {
      value: nanoid(),
      label: '氯化苦混合物'
    },
    {
      value: nanoid(),
      label: 'n.o.s.四乙基四磷酸盐和压缩气体混合物'
    },
    {
      value: nanoid(),
      label: '一氧化氮，压缩'
    }
  ]);
  useEffect(() => {
    getMattersApi().then(({ data }) => {
      setsunstanceList(data);
    });
  }, []);
  // 泄露类型
  const [leaktypeList, setleaktypeList] = useState<any>([
    {
      value: 2,
      label: '大型泄露'
    },
    {
      value: 1,
      label: '小型泄露'
    }
  ]);
  // 时间类型
  const [timetypeList, settimetypeList] = useState<any>([
    {
      value: 1,
      label: '日间'
    },
    {
      value: 2,
      label: '夜间'
    }
  ]);
  // 容器
  const [containerList, setcontainerList] = useState<any>([
    {
      value: 1,
      label: '铁路储车'
    },
    {
      value: 2,
      label: '公路槽车'
    },
    {
      value: 3,
      label: '农业储车'
    },
    {
      value: 4,
      label: '多个吨钢瓶'
    },
    {
      value: 5,
      label: '多个小型钢瓶'
    }
  ]);
  // 是否发生火灾
  const [isfiredList, setisfiredList] = useState<any>([
    {
      value: nanoid(),
      label: '是'
    },
    {
      value: nanoid(),
      label: '否'
    }
  ]);
  // #endregion

  const onFinish = ({
    facName,
    leakageType,
    timeType,
    windSpeed,
    container,
    longitude,
    latitude,
    winddirection
  }: any) => {
    getSafetyApi({
      facName,
      leakageType,
      timeType,
      windSpeed,
      container
    }).then(({ data }) => {
      const { isolation, protection } = data;
      createMapLayer({
        center: [Number(longitude), Number(latitude)],
        isolation,
        protection,
        layerName: mapLayerName,
        rotate: winddirection
      });
    });
  };
  // #region  地图操作
  const layer = useLayer(mapLayerName);

  const createMapLayer = ({ center, isolation, protection, rotate, layerName, eventName }: any) => {
    // const layer =
    //   state?.map?.getLayer(layerName) || new maptalks.VectorLayer(layerName)?.addTo(state?.map);

    layer?.clear();
    // 选取的位置 -中心点位

    const content = ReactDOMServer.renderToStaticMarkup(
      <Descriptions title={eventName} size="small" column={1} className="w-96">
        <Descriptions.Item label="火灾疏散距离">{protection}米</Descriptions.Item>
        <Descriptions.Item label="火灾隔离距离">{isolation}米</Descriptions.Item>
      </Descriptions>
    );
    new maptalks.Marker(center, {
      symbol: {
        markerType: 'pin',
        markerFill: '#f5222d',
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
    })
      ?.setInfoWindow({
        content
      })
      ?.addTo(layer);

    // 疏散圈
    const cicle = new maptalks.Circle(center, protection, {
      symbol: {
        lineColor: '#ffc000',
        lineWidth: 3,
        polygonFillOpacity: 0,
        lineOpacity: 0.6
      }
    })?.addTo(layer);
    cicle?.animate(
      {
        symbol: {
          lineOpacity: 1
        },
        radius: protection * 1.1
      },
      {
        duration: 2000,
        easing: 'ease-out',
        repeat: true
      }
    );

    // 隔离圈
    const cicle2 = new maptalks.Circle(center, isolation, {
      symbol: {
        lineColor: '#f5222d',
        lineWidth: 3,
        polygonFillOpacity: 0,
        lineOpacity: 0.6
      }
    })?.addTo(layer);
    cicle2?.animate(
      {
        symbol: {
          lineOpacity: 1
        },
        radius: isolation * 1.1
      },
      {
        duration: 2000,
        easing: 'ease-out',
        repeat: true
      }
    );

    // 坐标转换
    center = new maptalks.Coordinate(center);
    const projection = state.map.getProjection();
    const pCenter = projection.project(center);
    // 风向箭头

    const pTarget = new maptalks.Coordinate(pCenter.x - protection / 2, pCenter.y + protection / 2);
    const pTarget2 = new maptalks.Coordinate(pCenter.x - protection / 2, pCenter.y);
    const point1 = projection.unproject(pTarget);
    const point2 = projection.unproject(pTarget2);

    var line = new maptalks.LineString([point2, point1], {
      arrowStyle: 'classic',
      arrowPlacement: 'vertex-last', // vertex-first, vertex-last, vertex-firstlast, point
      visible: true,
      editable: true,
      cursor: null,
      shadowBlur: 0,
      shadowColor: 'black',
      draggable: false,
      dragShadow: false, // display a shadow during dragging
      drawOnAxis: null, // force dragging stick on a axis, can be: x, y
      symbol: {
        lineColor: '#0958d9',
        lineWidth: 3,
        textName: '下风向',
        textPlacement: 'line',
        textSize: 20,
        textDy: -50,
        textFill: '#fff',
        textHaloFill: '#fff'
      }
    }).addTo(layer);
    var coordinates = line.getCoordinates();
    var newCoordinates = coordinates.map(function (coordinate) {
      var x =
        center.x +
        (coordinate.x - center.x) * Math.cos((rotate * Math.PI) / 180) -
        (coordinate.y - center.y) * Math.sin((rotate * Math.PI) / 180);
      var y =
        center.y +
        (coordinate.x - center.x) * Math.sin((rotate * Math.PI) / 180) +
        (coordinate.y - center.y) * Math.cos((rotate * Math.PI) / 180);
      return new maptalks.Coordinate(x, y);
    });
    line.setCoordinates(newCoordinates);

    // 文字标注
    const textPosition = projection.unproject(
      new maptalks.Coordinate(pCenter.x, pCenter.y + (protection / 1000 + 0.2) * 1000)
    );
    const textPosition2 = projection.unproject(
      new maptalks.Coordinate(pCenter.x, pCenter.y + (isolation / 1000 + 0.2) * 1000)
    );

    new maptalks.Marker(textPosition, {
      properties: {
        name: `${protection} 米火灾疏散圈`
      },
      symbol: {
        textFaceName: 'sans-serif',
        textName: '{name}', //value from name in geometry's properties
        textWeight: 'normal', //'bold', 'bolder'
        textStyle: 'normal', //'italic', 'oblique'
        textSize: 20,
        textFont: null, //same as CanvasRenderingContext2D.font, override textName, textWeight and textStyle
        textFill: '#ffc000',
        textOpacity: 1,
        textHaloRadius: 5,
        textWrapWidth: null,
        textWrapCharacter: '\n',
        textLineSpacing: 0,

        textDx: 0,
        textDy: 0,

        textHorizontalAlignment: 'middle', //left | middle | right | auto
        textVerticalAlignment: 'middle', // top | middle | bottom | auto
        textAlign: 'center' //left | right | center | auto
      }
    }).addTo(layer);

    new maptalks.Marker(textPosition2, {
      properties: {
        name: `${isolation} 米火灾疏散圈`
      },
      symbol: {
        textFaceName: 'sans-serif',
        textName: '{name}', //value from name in geometry's properties
        textWeight: 'normal', //'bold', 'bolder'
        textStyle: 'normal', //'italic', 'oblique'
        textSize: 20,
        textFont: null, //same as CanvasRenderingContext2D.font, override textName, textWeight and textStyle
        textFill: '#f5222d',
        textOpacity: 1,
        textHaloRadius: 5,
        textWrapWidth: null,
        textWrapCharacter: '\n',
        textLineSpacing: 0,

        textDx: 0,
        textDy: 0,

        textHorizontalAlignment: 'middle', //left | middle | right | auto
        textVerticalAlignment: 'middle', // top | middle | bottom | auto
        textAlign: 'center' //left | right | center | auto
      }
    }).addTo(layer);
  };

  // const clearLayer = (mapLayerName: string) => {
  //   state?.map?.removeLayer(mapLayerName);
  // };
  const reset = () => {
    // clearLayer(mapLayerName);
    layer?.clear();
  };
  // useEffect(() => {
  //   return () => {
  //     clearLayer(mapLayerName);
  //   };
  // }, []);
  // 拾取坐标
  const [chooseCoordIsOpen, setChooseCoordIsOpen] = useState(false);
  const getMapCoord = (e: any) => {
    if (!chooseCoordIsOpen) return;
    const { x, y } = e?.coordinate;

    form?.setFieldsValue({
      longitude: x,
      latitude: y
    });
    setChooseCoordIsOpen(false);
  };
  // 地图鼠标样式
  const setCursorGrab = () => {
    state?.map?.setCursor('grab');
  };
  const setCursorStyle = (e?: any) => {
    if (chooseCoordIsOpen) {
      state?.map?.setCursor('crosshair');
    } else {
      state?.map?.resetCursor();
    }
  };
  useEffect(() => {
    setCursorStyle();
    state?.map?.on('movestart', setCursorGrab);
    state?.map?.on('moveend', setCursorStyle);

    state?.map?.on('click', getMapCoord);

    return () => {
      state?.map?.off('click', getMapCoord);
      state?.map?.off('movestart', setCursorGrab);
      state?.map?.off('moveend', setCursorStyle);
    };
  }, [chooseCoordIsOpen]);

  // #endregion

  return (
    <div className={`flex flex-col h-full items-start relative antd-stylize p-4`}>
      <StyleLayoutCard
        title="安全防护隔离范围"
        footer={null}
        showClose={false}
        className={` right-2 top-2 ${style['form-card']}`}
      >
        <Form
          validateMessages={{
            required: '${label} 是必选字段'
          }}
          form={form}
          onFinish={onFinish}
          layout="vertical"
          labelCol={{
            span: 5
          }}
          labelAlign="left"
        >
          <Form.Item label="选择物质" name="facName" rules={[{ required: true }]}>
            <Select
              options={sunstanceList}
              fieldNames={{
                label: 'facName',
                value: 'facName'
              }}
            ></Select>
          </Form.Item>
          <Form.Item label="泄露类型" name="leakageType" rules={[{ required: true }]}>
            <Select options={leaktypeList}></Select>
          </Form.Item>
          <Form.Item label="时间类型" name="timeType" rules={[{ required: true }]}>
            <Select options={timetypeList}></Select>
          </Form.Item>

          <Form.Item label="地理坐标" required>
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
          <Form.Item label="设定风向" name="winddirection" rules={[{ required: true }]}>
            <InputNumber addonAfter="°" min={0} />
          </Form.Item>
          <Form.Item label="设定风速" name="windSpeed" rules={[{ required: true }]}>
            <InputNumber addonAfter="m/s" min={0} />
          </Form.Item>
          {/* <Form.Item label="容器" name="container">
            <Select options={containerList}></Select>
          </Form.Item> */}
          {/* <Form.Item label="是否发生火灾" name="isfired" rules={[{ required: true }]}>
            <Select options={isfiredList}></Select>
          </Form.Item> */}
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                开始计算
              </Button>
              <Button type="primary" htmlType="reset" onClick={reset}>
                重置
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjYinJiGeliShusan;
