import React, { useEffect, useState, Fragment, useContext } from 'react';
import style from './index.module.css';
// import Image from 'next/image';
import Box from './components/box';
import { TypewriterEffect } from '@components/common/utils';
import emulationData from './emulation.json';
import * as maptalks from 'maptalks';
import getConfig from 'next/config';
import paicha from 'public/marker/paicha.png';
import qi1 from 'public/marker/qi1.png';
import qi2 from 'public/marker/qi2.png';
import qi3 from 'public/marker/qi3.png';
import shui1 from 'public/marker/shui1.png';
import shui2 from 'public/marker/shui2.png';
import shui3 from 'public/marker/shui3.png';
import liner from 'public/marker/liner.png';
import lineo from 'public/marker/lineo.png';
import zhCN from 'antd/es/locale/zh_CN';
import { Carousel, message, Image, ConfigProvider } from 'antd';
import { Checkbox } from '@components/common/controls';
import { Button } from '@components/common/controls';
import { createRoot } from 'react-dom/client';
import { getEmulationBoByEmulationTextQuery } from '@api/fzjx';
import { GlobalContext } from '@context/global';


import Modal from 'antd/lib/modal'; // 引入Ant Design的Modal组件 



const { publicRuntimeConfig } = getConfig();

const imgName = (naem) => {
  return naem.split('/')[naem.split('/').length - 1].split('.')[0];
};

const markerFile = (type) => {
  switch (type) {
    case '排查点':
      return paicha.src;
    case '气布点1':
      return qi1.src;
    case '气布点2':
      return qi2.src;
    case '气布点3':
      return qi3.src;
    case '水布点1':
      return shui1.src;
    case '水布点2':
      return shui2.src;
    case '水布点3':
      return shui3.src;
    default:
      return paicha.src;
  }
};

const distance = (distance) => {
  return Number(distance.replace('km', ''));
};



// 演示当前幕布下的当前步骤
const Action = ({ event, sceneActive, actionActive, showInfo }) => {
  const { state } = useContext(GlobalContext);
  const fileBaseUrl = state.appInfo.properties.fileBaseUrl;

  const map = window.cjMap;
  const [action, setAction] = useState<any>({});

  // html
  const uiMarker = (layer, location, symbol, verticalAlignment = 'top') => {
    location = [location[0] - 0.004616, location[1] + 0.0026493];
    const uiMarker = new maptalks.ui.UIMarker(location, symbol).addTo(layer);
    uiMarker.options.verticalAlignment = verticalAlignment;
    layer.layerArr.push(uiMarker);
    return uiMarker;
  };

  // 点
  const marker = (layer, location, symbol, time = 0, opacity = 0.8) => {
    location = [location[0] - 0.004616, location[1] + 0.0026493];
    const marker = new maptalks.Marker(location, symbol);
    layer.addGeometry(marker);
    let isMarkerVisible = true;
    // 闪烁效果
    if (time) {
      setInterval(() => {
        if (isMarkerVisible) {
          marker.setSymbol({
            ...symbol.symbol,
            opacity
          });
          isMarkerVisible = false;
        } else {
          marker.setSymbol({
            ...symbol.symbol,
            opacity: 1
          });
          isMarkerVisible = true;
        }
      }, time);
    }
    return marker;
  };

  // 范围
  const circle = (layer, location, item, symbol) => {
    location = [location[0] - 0.004616, location[1] + 0.0026493];
    const marker = new maptalks.Circle(location, item?.distance * 1000, symbol);
    marker.animate(
      {
        symbol: {
          lineWidth: 1,
          polygonOpacity: 0.2
        }
      },
      {
        duration: 1000,
        easing: 'linear'
      }
    );
    layer.addGeometry(marker);
    location = new maptalks.Coordinate(location);
    const projection = map.getProjection();
    const pCenter = projection.project(location);
    const pTarget = new maptalks.Coordinate(
      pCenter.x - (item?.distance * 1000) / 2 + 500,
      pCenter.y - (item?.distance * 1000) / 2 - 500
    );
    const point1 = projection.unproject(pTarget);
    const content = document.createElement('coordinate');
    createRoot(content).render(
      <div
        className={
          style[
            item?.distance <= 1
              ? 'circle-red'
              : item?.distance <= 3
              ? 'circle-yellow'
              : 'circle-green'
          ]
        }
      >
        {item?.area ? `${item?.area}-${item?.distance}公里` : `${item?.distance}公里`}
      </div>
    );
    const uiMarker = new maptalks.ui.UIMarker(point1, { content }).addTo(layer);
    layer.layerArr.push(uiMarker);
    return marker;
  };

  // 线
  const lineString = (layer, location, symbol, animate = false) => {
    location = location.map((item) => [item[0] - 0.004616, item[1] + 0.0026493]);
    const marker = new maptalks.LineString(location, symbol);
    layer.addGeometry(marker);
    if (animate) {
      marker.hide();
      marker.animateShow({
        duration: 2000,
        easing: 'out'
      });
    }
    return marker;
  };

  // 有坐标
  const addToLayer = (layer, action) => {
    // 材料图片
    if (action?.emulationImageList?.some((item) => item?.lat)) {
      let locations = action?.emulationImageList
        ?.map((item) => {
          if (item?.lon && item?.lat) {
            return [Number(item?.lon), Number(item?.lat)];
          }
        })
        .filter((i) => i);
      locations = Array.from(new Set(locations.map(JSON.stringify)), JSON.parse);

      locations?.forEach((location, i) => {
        const content = document.createElement('actionImage');

    
        createRoot(content).render(
          <div
            className={style[i == 0 ? 'effectImage' : 'actionImage']}
            style={{ width: '10.4167vw', height: '10.4167vw' }}           
          >
           
            <Carousel autoplay>
              {action?.emulationImageList?.map((item, j) => {
                if (location[0] == Number(item?.lon) && location[1] == Number(item?.lat)) {
                 
                  return (   
                                      
                    <ConfigProvider locale={zhCN}>    
                      <div  key={j} className={style['imgAndName']} >
                        <Image src={`${fileBaseUrl}${item?.image}`} alt={imgName(item?.image)} />
                        <div className={style['imgAndName-name']}>{imgName(item?.image)} </div>                      
                      </div>                                      
                  </ConfigProvider> 
                  );
                }
              })}
            </Carousel>
 
          </div>
        );
        setTimeout(
          () => {
            map.animateTo(
              { center: [location[0] - 0.004616, location[1] + 0.0026493], zoom: 15 },
              { duration: 1000 }
            );
            uiMarker(
              layer,
              location,
              {
                content
              },
              i == 0 ? 'top' : 'bottom'
            );
          },
          i == 0 ? 0 : 100
        );
      });
    }

    // 闪点
    action?.emulationPointList?.forEach((item) => {
      marker(
        layer,
        [Number(item?.lon), Number(item?.lat)],
        {
          symbol: {
            markerFile: markerFile(item.pointSpecies),
            markerWidth: item.pointSpecies === '处置点' ? 48 : 40,
            markerHeight: item.pointSpecies === '处置点' ? 60 : 57
          }
        },
        500,
        0.7
      );
      if (actionActive?.name === '开展监测') {
        marker(layer, [Number(item?.lon), Number(item?.lat)], {
          symbol: {
            markerFile: liner.src,
            markerWidth: 24,
            markerHeight: 24
          }
        });
      }
    });
    map.animateTo({ zoom: 15 }, { duration: 1000 });

    // 区域范围
    setTimeout(
      () => {
        action?.emulationAreaList
          ?.sort(
            (a, b) =>
              Number(
                a.distance.includes('km')
                  ? a.distance.replace('km', '')
                  : a.distance.replace('m', '') / 1000
              ) -
              Number(
                b.distance.includes('km')
                  ? b.distance.replace('km', '')
                  : b.distance.replace('m', '') / 1000
              )
          )
          ?.reverse()
          ?.forEach((item) => {
            item.distance = Number(
              item.distance.includes('km')
                ? item.distance.replace('km', '')
                : item.distance.replace('m', '') / 1000
            );
            circle(
              layer,
              [
                Number(action?.emulationImageList?.[0]?.lon),
                Number(action?.emulationImageList?.[0]?.lat)
              ],
              item,
              {
                symbol: {
                  lineColor:
                    item?.distance <= 1 ? '#FF584D' : item?.distance <= 3 ? '#FFE066' : '#7EFF66',
                  lineWidth:
                    actionActive?.name === '影响范围分析' ||
                    actionActive?.name === '疏散和撤离范围分析'
                      ? 0
                      : 1,
                  polygonFill:
                    item?.distance <= 1 ? '#FF6C56' : item?.distance <= 3 ? '#FFE066' : '#7EFF66',
                  polygonOpacity:
                    actionActive?.name === '影响范围分析' ||
                    actionActive?.name === '疏散和撤离范围分析'
                      ? 0
                      : 0.2
                }
              }
            );
          });
      },
      actionActive?.name !== '影响范围分析' && actionActive?.name !== '疏散和撤离范围分析'
        ? 0
        : action?.emulationText?.actionValue?.length * 20
    );

    // 路线
    const lines = {};
    action?.emulationLocList?.forEach((item) => {
      const location = [Number(item?.lon), Number(item?.lat)];
      const itemType = item.routeNumber;
      if (lines[itemType]) {
        lines[itemType].push(location);
      } else {
        lines[itemType] = [location];
      }
    });
    Object.values(lines)?.forEach((line) => {
      const location = line;
      lineString(
        layer,
        location,
        {
          symbol: {
            lineColor: '#00D4FF',
            lineWidth: 6
          }
        },
        actionActive?.name === '确定隔离点和疏散路线' ? true : false
      );
      marker(layer, location[location?.length - 1], {
        symbol: {
          markerFile: lineo.src,
          markerWidth: 52,
          markerHeight: 64
        }
      });
      setTimeout(() => {
        map.animateTo(
          {
            center: [
              location[location?.length - 1][0] - 0.004616,
              location[location?.length - 1][1] + 0.0026493
            ],
            zoom: 15
          },
          { duration: 2000 }
        );
      }, 50);
      if (actionActive?.name === '隔离和撤离') {
        location.forEach((item, i) => {
          if (i == location?.length - 1) return;
          marker(layer, item, {
            symbol: {
              markerFile: liner.src,
              markerWidth: 36,
              markerHeight: 36
            }
          });
        });
      }
    });
  };

  // 无坐标
  const actions = () => {
    // 材料图片
    if (action?.emulationImageList?.some((item) => !item?.lat)) {
      return (
        <Fragment>
          <div style={{ marginTop: 16 }} />
          {actionActive?.name?.includes('物资') ||
          actionActive?.name?.includes('调用设备') ||
          actionActive?.name?.includes('制定方案') ? (
            // 物资
            <Box title={actionActive?.name}>
              {actionActive?.name?.includes('制定方案')
                ? action?.emulationText?.actionValue?.split('。')[1]
                : null}
              <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                {action?.emulationImageList?.map((item, i) => {
                  if (!item.lon || !item.lat)
                    return (
                      <div
                        key={i}
                        className={style['imgAndName']}
                        style={{ alignItems: 'flex-start' }}
                      >
                        <Image
                          src={`${fileBaseUrl}${item?.image}`}
                          alt=""
                          width={100}
                          height={100}
                          style={{ margin: 4 }}
                        />
                        {!item?.eventAction?.includes('制定方案') ? (
                          <div
                            className={style['imgAndName-name']}
                            style={{ display: 'flex', alignItems: 'center' }}
                          >
                            <input type="checkbox" style={{ marginRight: 4 }}></input>
                            {imgName(item?.image)}
                          </div>
                        ) : null}
                      </div>
                    );
                })}
              </div>
              {!actionActive?.name?.includes('制定方案') ? (
                <Button
                  stylize={true}
                  type="primary"
                  style={{ marginLeft: 'auto', marginTop: 10 }}
                  onClick={() => {
                    message.success('完成物资选择');
                  }}
                >
                  确认
                </Button>
              ) : null}
            </Box>
          ) : (
            // 图片
            <Box width={200}>
              <Carousel autoplay>
                {action?.emulationImageList?.map((item, i) => {
                  return (
                    <Image
                      key={i}
                      src={`${fileBaseUrl}${item?.image}`}
                      alt=""
                      width={100}
                      height={100}
                    />
                  );
                })}
              </Carousel>
            </Box>
          )}
        </Fragment>
      );
    }
  };

  // 操作图层
  const setMap = (item) => {
    // 添加图层
    const layer = new maptalks.VectorLayer('action')?.addTo(map);
    layer.layerArr = [];
    addToLayer(layer, item);
  };

  // 获取动作数据
  const getAction = async () => {
    const res = await getEmulationBoByEmulationTextQuery({
      eventId: event?.eventId,
      eventLink: sceneActive?.name,
      eventAction: actionActive?.name
    });
    if (actionActive?.name === '隔离和撤离') {
      const res1 = await getEmulationBoByEmulationTextQuery({
        eventId: event?.eventId,
        eventLink: sceneActive?.name,
        eventAction: '确定隔离点和疏散路线'
      });
      res.data = { ...res1.data, emulationText: res.data.emulationText };
      console.log(res.data);
    }
    setMap(res?.data);
    setAction(res?.data);
  };

  useEffect(() => {
    getAction();

    // 销毁图层
    return () => {
      map?.getLayer('action')?.layerArr.map((a) => a.remove());
      map?.getLayer('action')?.remove?.();
    };
  }, [event?.eventId, sceneActive?.name, actionActive?.name]);

  return (
    <Fragment>
      <Box title={actionActive ? actionActive?.name : ''} type={2}>
        <TypewriterEffect text={action?.emulationText?.actionValue} speed={20} />
      </Box>
      {/* 添加无坐标的材料 */}
      {actions()}
      {/* 调动资源分析 */}
      {actionActive?.name === '调动资源分析' ? (
        <Fragment>
          <div style={{ marginTop: 16 }} />
          <Box title="资源调动选择">
            <Checkbox
              style={{ display: 'flex', flexDirection: 'column' }}
              stylize={true}
              options={action?.emulationResourceList?.map((item) => item?.resourceValue)}
            />
            {/* <div style={{ color: '#00D4FF' }}>根据所选物资：需启用上一级政府资源库进行援助。</div> */}
            <Button
              stylize={true}
              type="primary"
              style={{ marginLeft: 'auto', marginTop: 10 }}
              onClick={() => {
                message.success('选择完成');
              }}
            >
              确认
            </Button>
          </Box>
        </Fragment>
      ) : null}
      {/* 确定响应级别 */}
      {actionActive?.name === '确定响应级别' ? (
        <Fragment>
          <div style={{ marginTop: 16 }} />
          <Box title="启动应急响应级别">
            总指挥指示启动应急响应：
            <div style={{ color: '#00D4FF' }}>
              {action?.emulationResponseList?.[0]?.responseValue}
            </div>
          </Box>
        </Fragment>
      ) : null}
    </Fragment>
  );
};

export default Action;
