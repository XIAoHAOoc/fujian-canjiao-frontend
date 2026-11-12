import React, { useEffect, useState, useRef } from 'react';
import style from './index.module.css';
import { Button, Input, Select, Tabs, message, Table } from 'antd';
import { fetchKindPlaces } from '@api/geo';
import getConfig from 'next/config';
import * as maptalks from 'maptalks';
import MTDiffuseModel from './MTDiffuseModel';
const { publicRuntimeConfig } = getConfig();

const { TextArea } = Input;

const Textbox = (props) => {
  let { width = 230, hightlight = false } = props;
  let points = `20 0 ${width} 0 ${width - 20} 40 0 40 20 0`;
  let ddd = props.color || '#005A99';
  let color = hightlight ? '#0096ff' : ddd;

  return (
    <svg viewBox={`0 0 ${width} 40`} height={40}>
      <defs>
        <filter id="a" x="-3.5" y="-20" width="107" height="140" name="filter-2">
          <feGaussianBlur result="shadowBlurInner1" stdDeviation="8" in="SourceAlpha" />
          <feOffset result="shadowOffsetInner1" in="shadowBlurInner1" />
          <feComposite
            result="shadowInnerInner1"
            operator="arithmetic"
            k2="-1"
            k3="1"
            in="shadowOffsetInner1"
            in2="SourceAlpha"
          />
          <feColorMatrix
            values="0 0 0 0 0 0 0 0 0 0.59 0 0 0 0 1 0 0 0 1 0"
            in="shadowInnerInner1"
          />
        </filter>
      </defs>
      <polygon
        points={points}
        style={{ fill: color, fillOpacity: 0.30000001192092896, fillRule: 'evenodd' }}
      />
      {hightlight && (
        <g style={{ filter: 'url(#a)' }}>
          <polygon points={points} style={{ fillRule: 'evenodd' }} />
        </g>
      )}
      <path d={`M${points}z`} style={{ fill: 'none', stroke: color }} />
      <text
        x="50%"
        y="50%"
        style={{ dominantBaseline: 'middle', textAnchor: 'middle', fill: '#fff' }}
      >
        {props.text}
      </text>
    </svg>
  );
};

const FjcjSimulatedDiffusionNew = (props) => {
  const [selected, setSelected] = useState(1);
  const [chooseKey, setChooseKey] = useState('1');
  const [initSecondTab, setInitSecondTab] = useState([]);
  const [addType, setAddType] = useState(1);
  const [eventId, setEventId] = useState(0);
  const [eventData, setEventData] = useState([
    {
      name: 'ACH 生成装置区氰化氢泄漏',
      monName: '氰化氢',
      location: '117.62064546, 23.78396298',
      date: '2022年10月20日 18：00',
      scale: '液体泄漏量为 300kg',
      modelType: 'AFTOX',
      risk: 'ACH 装置区氰化氢生产线',
      scene:
        'ACH 装置区氰化氢生产线氢氰酸凝液罐泄漏，氰化氢沸点为 298.85K，设置环境温度为 18℃时，定义事故情景为液池蒸发',
      material:
        '沸点 298.85K，临界温度 456.6K，临界压力 53.2atm，蒸汽定压比热容1444J/kg·K，沸点时液体汽化热 933000J/kg，液体比热容 26.8 J/kg·K，PAC-1为 2.2mg/m3，PAC-2 为 7.8mg/m3，PAC-3 为 17mg/m3',
      environmental:
        '环境气压 1atm 大气压，大气稳定度 D 级，地表粗糙度 3.0cm，环境风速1.47m/s，相对湿度 79.51%，地表类型为水泥',
      basicPollutants:
        '沸点 298.85K，临界温度 456.6K，临界压力 53.2atm，蒸汽定压比热容1444J/kg·K，沸点时液体汽化热 933000J/kg，液体比热容 26.8 J/kg·K，PAC-1为 2.2mg/m3，PAC-2 为 7.8mg/m3，PAC-3 为 17mg/m3',
      leakage:
        '液体泄漏量为 300kg，液池平均深度为 5cm，释放高度为 5m,液池面积 8.83m2，温度环境温度=18℃',
      modelResult:
        '质量蒸发量速率为 4.1743*10-3kg/s，蒸汽团密度为 1.196kg/m3烟团初始密度未大于空气密度，不计算理查德森数。扩散计算建议采用AFTOX 模式。廓线阈值=2.2,7.8,17最大影响距离 PAC-1=630m（≥2.2mg/m3）最大影响距离 PAC-2=240m（≥7.8mg/m3）'
    },
    {
      name: '三氯乙烯成品罐区三氯乙烯泄漏',
      monName: '三氯乙烯',
      location: '117.62340546, 23.79692901',
      date: '2022年10月20日 18：00',
      scale: '液体泄漏量定义为500kg，液池平均深度为 1m。',
      modelType: 'SLAB',
      risk: '三氯乙烯成品罐区管道连接处',
      scene:
        '三氯乙烯成品罐区管道连接处发生法兰泄漏，设置环境温度为 18℃，三氯乙烯沸点为 87.1℃（>环境温度），定义事故情景为液池蒸发',
      material:
        '沸点 87.1℃，临界温度 571K，临界压力 48.4579atm，蒸汽定压比热容666.2236J/kg·K，沸点时液体汽化热 237576.4J/kg，液体比热容 955.5189 J/kg·K，PAC-1 为 700mg/m3，PAC-2 为 2400mg/m3，PAC-3 为 20000mg/m3',
      environmental:
        '环境气压 1atm 大气压，大气稳定度 D 级，地表粗糙度 3.0cm，环境风速1.47m/s，相对湿度 79.51%，地表类型为水泥',
      basicPollutants:
        '沸点 87.1℃，临界温度 571K，临界压力 48.4579atm，蒸汽定压比热容666.2236J/kg·K，沸点时液体汽化热 237576.4J/kg，液体比热容 955.5189 J/kg·K，PAC-1 为 700mg/m3，PAC-2 为 2400mg/m3，PAC-3 为 20000mg/m3',
      leakage: '500kg，液池平均深度为 1m,液池面积 342.47m2，温度环境温度=18℃',
      modelResult:
        '质量蒸发量速率为 173.41kg/s，蒸汽团密度为 5.4976kg/m3 理查德森数 Ri =2.543925，Ri≥1/6，为重质气体。扩散计算建议采用 SLAB模式。廓线阈值=700,2400,20000 最大影响距离 PAC-1=4680（≥700mg/m3） 最大影响距离 PAC-2=2450m（≥2400mg/m3） 最大影响距离 PAC-3=760m（≥20000mg/m3）'
    }
  ]);

  useEffect(() => {
    choiceModules(1);
  }, [addType]);

  const menusItems = [
    { id: 1, name: '事故发生' },
    { id: 2, name: '事故初期' },
    { id: 3, name: '事故中期' },
    { id: 4, name: '事故后期' },
    { id: 5, name: '模型调用' }
  ];

  const dataSource = [
    {
      key: '1',
      name: '甲醇',
      value: '10mg/m3'
    },
    {
      key: '2',
      name: '乙醇',
      value: '8.8mg/m3'
    },
    {
      key: '3',
      name: '乙苯',
      value: '13mg/m3'
    }
  ];

  const columns = [
    {
      title: '序号',
      dataIndex: 'key',
      key: 'key'
    },
    {
      title: '物质名',
      dataIndex: 'name',
      key: 'name'
    },
    {
      title: '浓度值',
      dataIndex: 'value',
      key: 'value'
    }
  ];

  useEffect(() => {
    choiceModules(selected);
  }, [selected]);

  useEffect(() => {
    const cleanup = () => {
      window.layer.clear();
    };

    return () => {
      cleanup();
    };
  }, []);

  useEffect(() => {
    choiceModules(selected);
  }, [eventId]);

  const choiceModules = (type: number) => {
    setSelected(() => type);
    let list = [];
    if (type == 1) {
      setChooseKey('1');
      list = [{ id: 1, name: '事故参数', children: accidentParams() }];
    } else if (type == 2) {
      list = [
        { id: 2, name: '模型选择', children: modelSelection() },
        { id: 3, name: '模型参数', children: modelParams() },
        { id: 4, name: '模型结果', children: modelResult() },
        { id: 5, name: '处理建议', children: handlingSuggest() }
      ];
      setChooseKey('2');
    } else if (type == 3) {
      list = [
        { id: 6, name: '模型选择', children: modelSelection() },
        { id: 7, name: '模型参数', children: modelParams() },
        { id: 8, name: '模型结果', children: modelResult() },
        { id: 9, name: '污染程度', children: pollutionDegree() },
        { id: 10, name: '处理建议', children: handlingSuggest() }
      ];
      setChooseKey('6');
    } else if (type == 4) {
      list = [
        { id: 11, name: '模型选择', children: modelSelection() },
        { id: 12, name: '模型参数', children: modelParams() },
        { id: 13, name: '模型结果', children: modelResult() },
        { id: 14, name: '污染程度', children: pollutionDegree() },
        { id: 15, name: '处理建议', children: handlingSuggest() }
      ];
      setChooseKey('11');
    } else if (type == 5) {
      list = [{ id: 16, name: '模型参数', children: SlabModel() }];
      setChooseKey('16');
    }
    setInitSecondTab(list);
  };

  const handleChange = (value: number) => {
    setEventId(() => value);
    drawKml('清除', 888, 1);
  };

  const drawKml = async (name, id, clear) => {
    const layer = window.cjMap.getLayer('main');
    const res = await fetchKindPlaces(id);
    const data = res?.data;
    const list = data?.list;
    let geometry;

    list?.forEach(({ geoJSON }, i) => {
      if (geoJSON) {
        let id = name + i;
        geometry = layer.getGeometryById(id);
        if (!geometry) {
          geometry = maptalks.GeoJSON.toGeometry({ ...geoJSON, id });

          if (geoJSON.geometry.type === 'Point') {
            geometry.setSymbol({
              textFaceName: 'sans-serif',
              textName: geoJSON.properties.name,
              textFill: '#fff',
              textSize: 14,
              textHaloFill: '#000',
              textHaloRadius: 1.1,
              textDy: -23,
              textHorizontalAlignment: 'center',
              textVerticalAlignment: 'top',
              markerWidth: 24,
              markerHeight: 24,
              markerFile: `${publicRuntimeConfig.basePath}/marker/risk.png`
            });
          } else if (geoJSON.geometry.type === 'Polygon') {
            geometry.setSymbol({
              polygonFill: 'red',
              lineColor: '#FF671A',
              lineWidth: 2,
              polygonOpacity: 0.2
            });
          } else if (geoJSON.geometry.type === 'LineString') {
            geometry.setSymbol({
              lineColor: '#FABE01',
              lineWidth: 2,
              lineJoin: 'round',
              lineCap: 'round',
              lineDasharray: null,
              lineOpacity: 1
            });
          }
          geometry.addTo(layer);
        } else {
          geometry.show();
        }
      }
    });

    // 移动到添加的位置
    if (geometry) {
      let coordinates = geometry.getCoordinates();
      if (geometry.type === 'Polygon' || geometry.type === 'LineString') {
        coordinates = geometry.getFirstCoordinate();
      }

      if (coordinates) {
        window.cjMap.animateTo(
          {
            center: Object.values(coordinates)
          },
          {
            duration: 3000
          }
        );
      }
    }
    if (clear == 1) {
      if (layer) {
        layer.clear();
      }
    }
  };

  const accidentParams = () => {
    return (
      <div className={style.eventParams}>
        {addType === 1 ? (
          <div className={style.eventInfo}>
            <div className={style.info}>
              <span className={style.word}>事故选择：</span>
              <Select
                defaultValue={eventId}
                style={{ width: 280 }}
                onChange={handleChange}
                options={[
                  { value: 0, label: '氰化氢泄漏案例' },
                  { value: 1, label: '三氯乙烯案例' }
                ]}
              />
              <Button
                className={style.addBtn}
                onClick={() => {
                  setAddType(() => 2);
                }}
              >
                新增事件
              </Button>
            </div>
            <div className={style.info}>
              <span className={style.word}>事件名称：</span>
              <span>{eventData[eventId].name}</span>
            </div>
            <div className={style.info}>
              <span className={style.word}>污染物：</span>
              <span>{eventData[eventId].monName}</span>
            </div>
            <div className={style.info}>
              <span className={style.word}>事故点位：</span>
              <span>{eventData[eventId].location}</span>
            </div>
            <div className={style.info}>
              <span className={style.word}>发生时间：</span>
              <span>{eventData[eventId].date}</span>
            </div>
            <div className={style.info}>
              <span className={style.word}>规模：</span>
              <span>{eventData[eventId].scale}</span>
            </div>
          </div>
        ) : (
          <div className={style.eventInfo}>
            <div className={style.info}>
              <span className={style.word}>事故选择：</span>
              <Select
                defaultValue={eventId}
                style={{ width: 280 }}
                onChange={handleChange}
                options={[
                  { value: '泄漏事件A', label: '泄漏事件A' },
                  { value: '泄漏事件B', label: '泄漏事件B' },
                  { value: '泄漏事件C', label: '泄漏事件C' }
                ]}
              />
            </div>
            <div className={style.info}>
              <span className={style.word}>事件名称：</span>
              <span>
                <Input placeholder="请输入参数" style={{ width: 280 }}></Input>
              </span>
            </div>
            <div className={style.info}>
              <span className={style.word}>污染物：</span>
              <span>
                <Select
                  defaultValue={'甲醇'}
                  style={{ width: 280 }}
                  options={[
                    { value: '甲醇', label: '甲醇' },
                    { value: '乙醇', label: '乙醇' },
                    { value: '乙苯', label: '乙苯' }
                  ]}
                />
              </span>
            </div>
            <div className={style.info}>
              <span className={style.word}>事故点位：</span>
              <span>
                <Input placeholder="请输入参数" style={{ width: 280 }}></Input>
              </span>
            </div>
            <div className={style.info}>
              <span className={style.word}>发生时间：</span>
              <span>
                <Input placeholder="请输入参数" style={{ width: 280 }}></Input>
              </span>
            </div>
            <div className={style.info}>
              <span className={style.word}>规模：</span>
              <span>
                <Input placeholder="请输入参数" style={{ width: 280 }}></Input>
              </span>
            </div>
          </div>
        )}
        {addType === 1 ? (
          <div className={style.btnSubmit}>
            <Button
              onClick={() => {
                setAddType(() => 2);
              }}
              className={style.updateBtn}
            >
              修改
            </Button>
            <Button
              className={style.enterBtn}
              onClick={() => {
                choiceModules(2);
              }}
            >
              进入事件
            </Button>
          </div>
        ) : (
          <div className={style.btnSubmit}>
            <Button
              onClick={() => {
                choiceModules(2);
              }}
              className={style.updateBtn}
            >
              确定
            </Button>
            <Button
              className={style.enterBtn}
              onClick={() => {
                setAddType(() => 1);
              }}
            >
              取消
            </Button>
          </div>
        )}
      </div>
    );
  };

  const modelSelection = () => {
    return (
      <div className={style.eventParams}>
        <div className={style.eventInfo}>
          <div className={style.info}>
            <span className={style.word}>大气：</span>
            <Select
              defaultValue={eventData[eventId].modelType}
              style={{ width: 280 }}
              options={[
                { value: 'SLAB', label: 'SLAB' },
                { value: 'AFTOX', label: 'AFTOX' },
                { value: '不使用', label: '不使用' }
              ]}
            />
          </div>
          <div className={style.info}>
            <span className={style.word}>水：</span>
            <Select
              defaultValue={'不使用'}
              style={{ width: 280 }}
              options={[
                { value: 'WASP', label: 'WASP' },
                { value: 'QUAL2E', label: 'QUAL2E' },
                { value: 'EFDC', label: 'EFDC' },
                { value: '不使用', label: '不使用' }
              ]}
            />
          </div>
        </div>
        <div className={style.btnSubmit}>
          {selected > 2 ? (
            <Button
              onClick={() => {
                if (selected == 2) {
                  setChooseKey('3');
                } else if (selected == 3) {
                  setChooseKey('7');
                } else if (selected == 4) {
                  setChooseKey('12');
                }
              }}
              className={style.updateBtn}
            >
              沿用事故{selected == 3 ? '初期' : '中期'}模型
            </Button>
          ) : null}
          <Button
            onClick={() => {
              if (selected == 2) {
                setChooseKey('3');
              } else if (selected == 3) {
                setChooseKey('7');
              } else if (selected == 4) {
                setChooseKey('12');
              }
            }}
            className={style.updateBtn}
          >
            确定
          </Button>
          <Button
            className={style.enterBtn}
            onClick={() => {
              choiceModules(1);
            }}
          >
            取消
          </Button>
        </div>
      </div>
    );
  };

  const SlabModel = () => {
    return (
      <div>
        <div style={{ height: '600px' }}>
          <MTDiffuseModel />
        </div>
      </div>
    );
  };

  const modelParams = () => {
    return (
      <div className={style.eventParams}>
        <div className={style.eventInfo}>
          <div className={style.info}>
            <span className={style.word}>风险源：</span>
            <span>
              <Input defaultValue={eventData[eventId].risk} style={{ width: 380 }}></Input>
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>泄漏情景：</span>
            <span>
              <TextArea
                defaultValue={eventData[eventId].scene}
                style={{ height: 80, width: 380 }}
              />
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>物质性质：</span>
            <span>
              <TextArea
                defaultValue={eventData[eventId].material}
                style={{ height: 80, width: 380 }}
              />
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>环境参数：</span>
            <span>
              <TextArea
                defaultValue={eventData[eventId].environmental}
                style={{ height: 80, width: 380 }}
              />
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>污染物基本参数：</span>
            <span>
              <TextArea
                defaultValue={eventData[eventId].basicPollutants}
                style={{ height: 80, width: 380 }}
              />
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>泄漏参数：</span>
            <span>
              <TextArea
                defaultValue={eventData[eventId].leakage}
                style={{ height: 80, width: 380 }}
              />
            </span>
          </div>
        </div>
        <div className={style.btnSubmit}>
          {selected > 2 ? (
            <Button
              onClick={() => {
                if (selected == 3) {
                  setChooseKey('8');
                } else if (selected == 4) {
                  setChooseKey('13');
                }

                drawKml('案例' + eventId, eventId == 0 ? 13 : 14, 0);
              }}
              className={style.updateBtn}
            >
              沿用事故{selected == 3 ? '初期' : '中期'}模型参数
            </Button>
          ) : null}
          <Button
            onClick={() => {
              if (selected == 2) {
                setChooseKey('4');
              } else if (selected == 3) {
                setChooseKey('8');
              } else if (selected == 4) {
                setChooseKey('13');
              }
              drawKml('案例' + eventId, eventId == 0 ? 13 : 14, 0);
            }}
            className={style.updateBtn}
          >
            确定
          </Button>
          <Button
            className={style.enterBtn}
            onClick={() => {
              if (selected == 2) {
                setChooseKey('2');
              } else if (selected == 3) {
                setChooseKey('6');
              } else if (selected == 4) {
                setChooseKey('11');
              }
            }}
          >
            取消
          </Button>
        </div>
      </div>
    );
  };

  const modelResult = () => {
    return (
      <div className={style.eventParams}>
        <div className={style.eventInfo}>
          <div className={style.info}>
            <span className={style.word}>结果文件：</span>
            <span>
              <TextArea
                defaultValue={eventData[eventId].modelResult}
                style={{ height: 500, width: 380, marginBottom: 24 }}
              />
            </span>
          </div>
        </div>
        <div className={style.btnSubmit}>
          {selected > 2 ? (
            <Button
              onClick={() => {
                if (selected == 3) {
                  setChooseKey('9');
                } else if (selected == 4) {
                  setChooseKey('14');
                }
              }}
              className={style.updateBtn}
            >
              沿用事故{selected == 3 ? '初期' : '中期'}模型结果
            </Button>
          ) : null}
          {addType == 2 ? (
            <Button
              onClick={() => {
                setChooseKey('5');
              }}
              className={style.updateBtn}
            >
              在地图绘制结果
            </Button>
          ) : null}

          <Button
            className={style.updateBtn}
            onClick={() => {
              if (selected == 2) {
                setChooseKey('5');
              } else if (selected == 3) {
                setChooseKey('9');
              } else if (selected == 4) {
                setChooseKey('14');
              }
            }}
          >
            确定
          </Button>
          <Button
            className={style.enterBtn}
            onClick={() => {
              if (selected == 2) {
                setChooseKey('3');
              } else if (selected == 3) {
                setChooseKey('7');
              } else if (selected == 4) {
                setChooseKey('12');
              }
            }}
          >
            取消
          </Button>
        </div>
      </div>
    );
  };

  const handlingSuggest = () => {
    return (
      <div className={style.eventParams}>
        <div className={style.eventInfo}>
          <div className={style.info}>
            <span className={style.word}>疏散建议：</span>
            <span>
              <TextArea defaultValue="" style={{ height: 130, width: 380, marginBottom: 24 }} />
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>监测建议：</span>
            <span>
              <TextArea defaultValue="" style={{ height: 130, width: 380, marginBottom: 24 }} />
            </span>
          </div>
          <div className={style.info}>
            <span className={style.word}>处置建议：</span>
            <span>
              <TextArea defaultValue="" style={{ height: 130, width: 380, marginBottom: 24 }} />
            </span>
          </div>
        </div>
        <div className={style.btnSubmit}>
          <Button
            onClick={() => {
              if (selected == 2) {
                message.success('事故初期处理建议提交成功！');
                choiceModules(3);
              } else if (selected == 3) {
                message.success('事故中期处理建议提交成功！');
                choiceModules(4);
              } else if (selected == 4) {
                message.success('事故后期处理建议提交成功！事件结束！');
              }
            }}
            className={style.updateBtn}
          >
            确定
          </Button>
          <Button
            className={style.enterBtn}
            onClick={() => {
              if (selected == 2) {
                setChooseKey('4');
              } else if (selected == 3) {
                setChooseKey('9');
              } else if (selected == 4) {
                setChooseKey('14');
              }
            }}
          >
            取消
          </Button>
        </div>
      </div>
    );
  };

  const pollutionDegree = () => {
    return (
      <div className={style.eventParams}>
        <div className={style.eventInfo}>
          {selected == 3 ? (
            <div className={style.info}>
              <span className={style.word}>消防水污染区域：</span>
              <span>
                <TextArea defaultValue="" style={{ height: 130, width: 380, marginBottom: 24 }} />
              </span>
            </div>
          ) : (
            <div className={style.info}>
              <span className={style.word}>污染监测数据：</span>
              <span>
                <Table
                  style={{ width: 380 }}
                  pagination={false}
                  dataSource={dataSource}
                  columns={columns}
                />
              </span>
            </div>
          )}

          <div className={style.info}>
            <span className={style.word}>周边污染程度：</span>
            <span>
              <TextArea defaultValue="" style={{ height: 130, width: 380, marginBottom: 24 }} />
            </span>
          </div>
        </div>
        <div className={style.btnSubmit}>
          {addType == 2 ? (
            <div>
              {selected == 3 ? (
                <Button
                  onClick={() => {
                    setChooseKey('10');
                  }}
                  className={style.updateBtn}
                >
                  导入Kml文件
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setChooseKey('15');
                  }}
                  className={style.updateBtn}
                >
                  导入监测文档
                </Button>
              )}
            </div>
          ) : null}

          <Button
            onClick={() => {
              if (selected == 3) {
                setChooseKey('10');
              } else if (selected == 4) {
                setChooseKey('15');
              }
            }}
            className={style.updateBtn}
          >
            确定
          </Button>
          <Button
            className={style.enterBtn}
            onClick={() => {
              if (selected == 3) {
                setChooseKey('8');
              } else if (selected == 4) {
                setChooseKey('13');
              }
            }}
          >
            取消
          </Button>
        </div>
      </div>
    );
  };

  const tabRouter = (key: any) => {
    setChooseKey(key);
  };

  return (
    <div className={style['container']}>
      <div className={style['change-button']}>
        {menusItems.map((item) => (
          <div
            key={item.id}
            onClick={(e) => {
              choiceModules(item.id);
            }}
            className={style['dataLayers']}
          >
            <Textbox width={150} text={`${item.name}`} hightlight={selected === item.id} />
          </div>
        ))}
      </div>
      <div className={style['change-content']}>
        <Tabs
          defaultActiveKey={chooseKey}
          type="card"
          size={'large'}
          activeKey={chooseKey}
          onChange={tabRouter}
          items={initSecondTab.map((item) => {
            return {
              label: item.name,
              key: String(item.id),
              children: item.children
            };
          })}
        />
      </div>
    </div>
  );
};

export default FjcjSimulatedDiffusionNew;
