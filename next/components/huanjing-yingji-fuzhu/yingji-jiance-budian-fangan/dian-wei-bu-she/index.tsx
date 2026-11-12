import { EnvironmentOutlined } from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  FormInstance,
  Input,
  InputNumber,
  Row,
  Space,
  Table,
  Tabs,
  message
} from 'antd';
import { nanoid } from 'nanoid';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GlobalContext } from '@context/global';
import { isEmpty } from 'lodash';
import { createRoot } from 'react-dom/client';
import * as maptalks from 'maptalks';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useIntercept } from '@hooks/useIntercept';
import StyleLayoutCard from '@components/common/style-layout-card';
import style from './index.module.scss';
import Image from 'next/image';
import getConfig from 'next/config';
import {
  deleteMeasureApi,
  deletePointApi,
  getPointsApi,
  saveMeasureApi,
  saveMeteorolApi,
  savePointsApi
} from '@api/yjjcbdfajsjjc';
import {
  pointOptions,
  useCircle,
  useLayer,
  useMarkers,
  useMeasure,
  useUpdateMeasureList,
  useUpdatePointList
} from './hooks';
import { useGetSearchParams } from '@hooks/routerHooks';

const layerId = 'dianweibushe';

const FjcjYinJiJianceDianweibuShe = (props) => {
  const { publicRuntimeConfig } = getConfig();
  const { eventId } = useGetSearchParams(({ id }) => {
    return {
      eventId: Number(id)
    };
  });

  const { state } = useContext(GlobalContext);

  //  环境监测类型 0 大气 1水
  const [activeKey, setactiveKey] = useState(0);
  // 0 气象参数 1 布点工具
  const [currentMode, setCurrentMode] = useState(1);

  const pointRange = [
    {
      color: '#f5222d',
      radius: 500
    },
    {
      color: '#fa541c',
      radius: 1000
    },
    {
      color: '#fadb14',

      radius: 2000
    },
    {
      color: '#52c41a',

      radius: 3000
    },
    {
      color: '#a0d911',

      radius: 5000
    }
  ];
  const getPoints = (eventId?: number | string, activeKey?: number | string) => {
    getPointsApi({
      eventId,
      typeId: activeKey
    }).then(({ data }: any) => {
      // console.log(data);
      const identpoints =
        data?.eventDots?.map(({ id, lon, lat }: any) => ({
          id,
          x: lon,
          y: lat,
          pointRange: data?.parameter?.direction ? pointRange : []
        })) || [];

      const sensipoints =
        data?.susceptibleDots?.map(({ id, lon, lat }: any) => ({
          id,
          x: lon,
          y: lat
        })) || [];

      const supplementDots =
        data?.supplementDots?.map(({ id, lon, lat }: any) => ({
          id,
          x: lon,
          y: lat
        })) || [];

      const cicles =
        data?.roundDots?.map(({ id, lon, lat, radius }: any) => ({
          id,
          x: lon,
          y: lat,
          radius
        })) || [];
      setIdentPointList(identpoints);
      setsensitivePointList(sensipoints);
      setbdPointList(supplementDots);
      setCiclePointList(cicles);
      setMeasurePointList(data?.lineDots);
      form?.setFieldsValue(data?.parameter);
    });
  };
  useEffect(() => {
    setCurrentMode(activeKey);
    setModeList((pre) => {
      const n = [...pre];
      const target = n.find((p) => p.id === 0);
      target['hidden'] = activeKey === 0 ? false : true;
      return n;
    });

    setshowMinganCard(() => {
      return activeKey === 0 ? false : true;
    });

    getPoints(eventId, activeKey);
  }, [activeKey]);
  const [modeList, setModeList] = useState([
    {
      id: 0,
      label: '智能布点'
    },
    {
      id: 1,
      label: '手动绘制'
    }
  ]);

  const [showMinganCard, setshowMinganCard] = useState(false);

  // #region 事故点标记
  const {
    btnActive: addidentBtnActive,
    setBtnActive: setAddidentBtnActive,
    pointList: identPointList,
    setPointList: setIdentPointList
  } = useUpdatePointList(
    {
      geoSymbol: {
        textName: '事故点',
        textFill: '#FFFFFF',
        markerFile: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／事故点@2x.png`,
        markerWidth: 40,
        markerHeight: 40,
        textVerticalAlignment: 'bottom'
      },
      onAddPoint: (obj: pointOptions) => {
        savePointsApi({
          eventId,
          lon: obj?.x,
          lat: obj?.y,
          monitoringType: activeKey,
          tagType: 0
        }).then(({ data, message: msg }: any) => {
          message.success(msg);
          getPoints(eventId, activeKey);
        });
        return obj;
      }
    },
    [activeKey]
  );

  const identWindowDelBtnClick = (id: string) => {
    deletePointApi({
      id
    }).then(({ data, message: msg }: any) => {
      message.success(msg);

      getPoints(eventId, activeKey);
    });
  };
  useMarkers({
    data: identPointList,
    layerId: 'shigudian',
    markZIndex: 1,
    symbol: {
      textName: '事故点',
      textFill: '#FFFFFF',
      markerFile: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／事故点@2x.png`,
      markerWidth: 40,
      markerHeight: 40,
      textVerticalAlignment: 'bottom'
    },
    afterCreateMark: (mark, item, i, data, layer) => {
      const wrap = document.createElement('div');
      createRoot(wrap)?.render(
        <Button danger size="small" onClick={() => identWindowDelBtnClick(item?.id)}>
          删除
        </Button>
      );
      mark?.setInfoWindow({
        title: '事故点',
        content: wrap
      });

      let list = [];

      if (item?.pointRange) {
        const cicles = item?.pointRange?.map((cicle: any, c: number, arrc: any) => {
          const obj = {
            cicles: null,
            point: []
          };
          obj.cicles = new maptalks.Circle([item?.x, item?.y], cicle?.radius, {
            zIndex: 0,
            symbol: {
              lineColor: cicle?.color,
              lineWidth: 1,
              lineOpacity: 1,
              polygonFill: cicle?.color,
              polygonOpacity: 0.1
            }
          });

          const angle = 45;
          const projection = state?.map.getProjection();
          const coordinate = projection.project(new maptalks.Coordinate([item?.x, item?.y]));
          for (let j = 0; j < 360; j += angle) {
            const computedcenter = new maptalks.Coordinate(
              coordinate.x + Math.cos((j * Math.PI) / 180) * cicle?.radius,
              coordinate.y + Math.sin((j * Math.PI) / 180) * cicle?.radius
            );

            const center = projection.unproject(computedcenter);

            obj.point.push(
              new maptalks.Marker(center, {
                zIndex: 2,
                symbol: {
                  markerType: 'pin',
                  markerFill: '#01b26d',
                  markerFillOpacity: 1,
                  markerLineColor: '#ffffff',
                  markerLineWidth: 1,
                  markerLineOpacity: 1,
                  markerLineDasharray: [],
                  markerWidth: 30,
                  markerHeight: 30,
                  markerDx: 0,
                  markerDy: 0,
                  markerOpacity: 1
                }
              })
            );
          }

          return obj;
        });

        const ciclesRanges = cicles?.map((item: any) => item?.cicles);
        const points = cicles?.map((item: any) => item?.point)?.flat();
        list = [...list, ...ciclesRanges, ...points];
        layer?.addGeometry(list);
      }

      return mark;
    }
  });

  // #endregion

  // #region 气象参数
  const [form] = Form.useForm();
  const onFinish = (vals: any) => {
    saveMeteorolApi({
      eventId,
      ...vals
    }).then(({ data, message: msg }: any) => {
      message.success(msg);
      getPoints(eventId, activeKey);
    });
  };
  // #endregion

  // #region 敏感点信息
  const sensitiveDelBtnClick = (id: string) => {
    deletePointApi({
      id
    }).then(({ data, message: msg }: any) => {
      message.success(msg);
      getPoints(eventId, activeKey);
    });
  };

  const {
    btnActive: addsensitiveBtnActive,
    setBtnActive: setAddsensitiveBtnActive,
    pointList: sensitivePointList,
    setPointList: setsensitivePointList
  } = useUpdatePointList(
    {
      geoSymbol: {
        textName: '敏感点',
        textFill: '#FFFFFF',
        markerFile: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／敏感点@2x.png`,
        markerWidth: 32,
        markerHeight: 32,
        textVerticalAlignment: 'bottom'
      },
      onAddPoint: (obj: pointOptions) => {
        savePointsApi({
          eventId,
          lon: obj?.x,
          lat: obj?.y,
          monitoringType: activeKey,
          tagType: 1
        }).then(({ data, message: msg }: any) => {
          message.success(msg);
          getPoints(eventId, activeKey);
        });
        return obj;
      }
    },
    [activeKey]
  );
  useMarkers({
    data: sensitivePointList,
    layerId: 'mingandian',
    markZIndex: 1,
    symbol: {
      textName: '敏感点',
      textFill: '#FFFFFF',
      markerFile: `${publicRuntimeConfig?.basePath}/环境应急辅助/图层／icon／敏感点@2x.png`,
      markerWidth: 32,
      markerHeight: 32,
      textVerticalAlignment: 'bottom'
    },
    afterCreateMark: (mark, item) => {
      const wrap = document.createElement('div');
      createRoot(wrap)?.render(
        <Button danger size="small" onClick={() => sensitiveDelBtnClick(item?.id)}>
          删除
        </Button>
      );
      mark?.setInfoWindow({
        title: '敏感点',
        content: wrap
      });
      return mark;
    }
  });

  //   #endregion

  // #region 布点工具
  // 补充点标记
  const {
    btnActive: bdBtnActive,
    setBtnActive: setBdBtnActive,
    pointList: bdPointList,
    setPointList: setbdPointList
  } = useUpdatePointList(
    {
      geoSymbol: {
        textName: '补充监测点',
        textFill: '#FFFFFF',
        markerType: 'pin',
        markerFill: '#f5222d',
        markerFillOpacity: 1,
        markerLineColor: '#ffffff',
        markerLineWidth: 3,
        markerLineOpacity: 1,
        markerWidth: 32,
        markerHeight: 32,
        textVerticalAlignment: 'bottom'
      },
      onAddPoint: (obj: pointOptions) => {
        savePointsApi({
          eventId,
          lon: obj?.x,
          lat: obj?.y,
          monitoringType: activeKey,
          tagType: 2
        }).then(({ data, message: msg }: any) => {
          message.success(msg);
          getPoints(eventId, activeKey);
        });
        return obj;
      }
    },
    [activeKey]
  );

  useMarkers({
    data: bdPointList,
    layerId: 'buchongdianwei',
    markZIndex: 1,
    symbol: {
      textName: '补充监测点',
      textFill: '#FFFFFF',
      markerWidth: 32,
      markerHeight: 32,
      textVerticalAlignment: 'bottom'
    },
    afterCreateMark: (mark, item) => {
      const wrap = document.createElement('div');
      createRoot(wrap)?.render(
        <Button danger size="small" onClick={() => sensitiveDelBtnClick(item?.id)}>
          删除
        </Button>
      );
      mark?.setInfoWindow({
        title: '补充监测点',
        content: wrap
      });
      return mark;
    }
  });

  // 圆形
  const {
    btnActive: cicleBtnActive,
    setBtnActive: setCicleBtnActive,
    pointList: ciclePointList,
    setPointList: setCiclePointList
  } = useUpdatePointList(
    {
      drawtoolOptions: {
        mode: 'Circle'
      },
      geoSymbol: {
        lineColor: 'red',
        polygonFill: 'red',
        polygonOpacity: 0.2,
        lineOpacity: 0.8,
        zIndex: 1
      },
      onAddPoint: (obj: pointOptions) => {
        const { _coordinates, _radius } = obj?.pointInfo?.geometry;
        savePointsApi({
          eventId,
          lon: _coordinates?.x,
          lat: _coordinates?.y,
          monitoringType: activeKey,
          tagType: 3,
          radius: _radius
        }).then(({ data, message: msg }: any) => {
          message.success(msg);
          getPoints(eventId, activeKey);
        });
        return obj;
      }
    },
    [activeKey]
  );

  useCircle({
    data: ciclePointList,
    layerId: 'bgtoolcicle',
    zIndex: 1,
    symbol: {
      lineColor: 'red',
      polygonFill: 'red',
      polygonOpacity: 0.2,
      lineOpacity: 0.8,
      zIndex: 0
    },
    afterCreate: (mark, item) => {
      const wrap = document.createElement('div');
      createRoot(wrap)?.render(
        <Button danger size="small" onClick={() => sensitiveDelBtnClick(item?.id)}>
          删除
        </Button>
      );
      mark?.setInfoWindow({
        title: `${item?.radius}m监测范围`,
        content: wrap
      });
      return mark;
    }
  });

  const measureDelBtnClick = (id: string | number) => {
    deleteMeasureApi({
      id
    }).then(({ data, message: msg }: any) => {
      message.success(msg);
      getPoints(eventId, activeKey);
    });
  };
  // 测量
  const {
    btnActive: measureBtnActive,
    setBtnActive: setMeasureBtnActive,
    pointList: measurePointList,
    setPointList: setMeasurePointList
  } = useUpdateMeasureList(
    {
      onAddPoint: (obj: pointOptions) => {
        console.log(obj, 123);

        saveMeasureApi({
          eventId,
          monitoringType: activeKey,
          lineDots: obj?.pointInfo?.geometry?._coordinates?.map(({ x, y }) => ({
            lon: x,
            lat: y
          }))
        }).then(({ data, message: msg }: any) => {
          message.success(msg);
          getPoints(eventId, activeKey);
        });
        return obj;
      }
    },
    [activeKey]
  );
  useMeasure({
    data: measurePointList,
    layerId: 'bdcljl',
    zIndex: 1,
    afterCreate: (mark, item) => {
      const wrap = document.createElement('div');
      createRoot(wrap)?.render(
        <Button danger size="small" onClick={() => measureDelBtnClick(item?.id)}>
          删除
        </Button>
      );
      mark?.setInfoWindow({
        title: `距离`,
        content: wrap
      });
      return mark;
    }
  });

  const navigate = useNavigate();
  const next = () => {
    navigate(`/hjyjfz/yjjcbdfajsjjc/yjjcbdfa/bdfa/jiancepingci?id=${eventId}`);
  };

  const QxForm = () => {
    return (
      <Form
        form={form}
        labelCol={{
          span: 7
        }}
        onFinish={onFinish}
      >
        <Form.Item name="id" hidden>
          <Input></Input>
        </Form.Item>
        <Row gutter={[10, 0]}>
          <Col span={12}>
            <Form.Item label="气象" name="meteorology">
              <Input></Input>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="气温" name="temperature">
              <InputNumber></InputNumber>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="风向"
              name="direction"
              rules={[
                {
                  required: true
                }
              ]}
            >
              <InputNumber min={0} max={360}></InputNumber>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="风速"
              name="speed"
              rules={[
                {
                  required: true
                }
              ]}
            >
              <InputNumber min={0}></InputNumber>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="降水量" name="precipitation">
              <Input></Input>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="湿度" name="humidity">
              <Input></Input>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="可见度" name="visibility">
              <Input></Input>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="气压" name="pressure">
              <Input></Input>
            </Form.Item>
          </Col>
        </Row>

        <Form.Item className="mb-0">
          <Row justify="end">
            <Col>
              <Space>
                <Button htmlType="reset">重置</Button>
                <Button htmlType="submit" type="primary">
                  确定
                </Button>
              </Space>
            </Col>
          </Row>
        </Form.Item>
      </Form>
    );
  };

  const BdTools = () => {
    return (
      <Space>
        <Button
          onClick={() => setBdBtnActive((pre) => !pre)}
          icon={
            <EnvironmentOutlined
              className="cursor-pointer"
              style={{
                lineHeight: '100%',
                fontSize: 20,
                display: 'inline-block',
                color: bdBtnActive ? 'red' : '#fff'
              }}
            />
          }
        >
          新增点
        </Button>
        <Button
          type={cicleBtnActive ? 'primary' : 'default'}
          danger={cicleBtnActive}
          onClick={() => setCicleBtnActive((pre) => !pre)}
        >
          圆形
        </Button>
        <Button onClick={() => setMeasureBtnActive((pre) => !pre)}>测量</Button>
      </Space>
    );
  };

  const [bgfgModal, setBdgfModal] = useState(false);
  return (
    <div className="antd-stylize flex flex-col h-full">
      <Row justify="space-between">
        <Col>
          <Row className="mb-2">
            <Col>
              <StyleLayoutCard
                showClose={false}
                className={`${style['biaojidian-wrap']}`}
                footer={null}
                title={
                  <Space>
                    <Button
                      type={activeKey === 0 ? 'default' : 'link'}
                      className={`${style['btn']}  ${activeKey === 1 ? style['active-btn'] : ''}`}
                      onClick={() => setactiveKey(() => 0)}
                    >
                      大气环境监测
                    </Button>
                    <Button
                      type={activeKey === 1 ? 'default' : 'link'}
                      className={`${style['btn']}   ${activeKey === 2 ? style['active-btn'] : ''}`}
                      onClick={() => setactiveKey(() => 1)}
                    >
                      水环境监测
                    </Button>
                  </Space>
                }
              >
                <Row align="middle">
                  <Col>新增事故点标记</Col>
                  <Col offset={1}>
                    <Button
                      type="primary"
                      onClick={() => setAddidentBtnActive((pre) => !pre)}
                      icon={
                        <EnvironmentOutlined
                          className="cursor-pointer"
                          style={{
                            lineHeight: '100%',
                            fontSize: 20,
                            display: 'inline-block',
                            color: addidentBtnActive ? 'red' : '#fff'
                          }}
                        />
                      }
                    >
                      新增点
                    </Button>
                  </Col>
                </Row>
              </StyleLayoutCard>
            </Col>
          </Row>
          <Row>
            <Col>
              <StyleLayoutCard
                showClose={false}
                footer={null}
                className={`${style['biaojidian-wrap']}`}
                headerExpand={
                  <Row justify="center">
                    <Col>
                      <Space className="p-5 pb-0">
                        {modeList
                          ?.filter((item: any) => item?.hidden !== true)
                          ?.map((mode: any) => {
                            return (
                              <Button
                                type={mode?.id === currentMode ? 'primary' : 'default'}
                                onClick={() => setCurrentMode(mode?.id)}
                              >
                                {mode?.label}
                              </Button>
                            );
                          })}
                      </Space>
                    </Col>
                  </Row>
                }
                title={currentMode === 0 ? '气象参数' : '布点工具'}
              >
                {currentMode === 0 ? QxForm() : BdTools()}
              </StyleLayoutCard>
            </Col>
          </Row>
        </Col>
        <Col>
          <StyleLayoutCard
            className={`${style['biaojidian-wrap']}`}
            title="敏感点信息"
            titleExpandRight={
              <Row justify="end" className="flex-1">
                <Col>
                  <Button onClick={() => setBdgfModal(() => !bgfgModal)}>监测布点规范</Button>
                </Col>
              </Row>
            }
            open={showMinganCard}
            showClose={false}
            footer={null}
          >
            <Row align="middle">
              <Col>新增敏感点标记</Col>
              <Col offset={1}>
                <Button
                  onClick={() => setAddsensitiveBtnActive((pre) => !pre)}
                  icon={
                    <EnvironmentOutlined
                      className="cursor-pointer"
                      style={{
                        lineHeight: '100%',
                        fontSize: 20,
                        display: 'inline-block',
                        color: addsensitiveBtnActive ? 'red' : '#fff'
                      }}
                    />
                  }
                >
                  新增点
                </Button>
              </Col>
            </Row>

            <StyleLayoutCard
              className={`${style['bg-gf']}`}
              title="布点规范"
              open={bgfgModal}
              footer={null}
              onCancel={() => setBdgfModal(() => !bgfgModal)}
            >
              <p>
                根据《重特大突发水环境事件应急监测工作规程》
                (2020年10月)，“对于污染带较长的河流型突发水
                环境事件，结合应急处置工程措施、饮用水水源地等敏
                感点分布情况，一般每10~20公里布设一个控制断
                面。若污染带超过100公里，可适当增加断面间距。
              </p>
            </StyleLayoutCard>
          </StyleLayoutCard>
        </Col>
      </Row>

      <div
        className={`flex justify-end p-4 pointer-events-auto absolute top-[8px] right-0 ${style['control-bg']}`}
      >
        <Space>
          {currentMode === 1 && (
            <Button type="primary" onClick={() => setshowMinganCard((pre) => !pre)}>
              布点优化
            </Button>
          )}
          <Button onClick={() => navigate(-1)}>上一步</Button>
          <Button onClick={() => next()}>下一步</Button>
        </Space>
      </div>
    </div>
  );
};

export default FjcjYinJiJianceDianweibuShe;
