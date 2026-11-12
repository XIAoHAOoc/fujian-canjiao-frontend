import React, { useEffect, useState, Fragment } from 'react';
import style from './ShowCoordinates.module.css';
import { fetchCompanys, fetchKindPlaces, fetchPlaceKinds } from '@api/geo';
import { addPolygon } from './addKml/AddPolygon';
import { AddDistance } from './addKml/MeasuringDistance';
import { addLine } from './addKml/AddLine';
import getConfig from 'next/config';
import axios from '@axios';
import * as maptalks from 'maptalks';
import IconButton from '@material-ui/core/IconButton';
import CloseIcon from '@material-ui/icons/Close';
import { Select, Input, Button, Image, message } from 'antd';
import { useNavigate } from 'react-router-dom';
const { publicRuntimeConfig } = getConfig();

const ShowCoordinates = (props) => {
  const { enterprise, airStand, toxicStand, vocsStand } = props.data;
  const [showCoordinates, setShowCoordinates] = useState(true);
  const [showDraw, setShowDraw] = useState(true);
  const [pointWindow, setPointWindow] = useState(false);
  const [columnList, setColumnList] = useState([]);
  const [basicData, setBasicData] = useState({
    name: '',
    location: '',
    people: '',
    phone: ''
  });
  const navigate = useNavigate();
  const [markerMenu, setMarkerMenu] = useState([
    {
      id: '',
      name: '园区边界',
      type: 1,
      color: '#01D2FA',
      chooseType: 1,
      isOpen: true,
      icon: '/park.png'
    },
    {
      id: '',
      name: '一企一档',
      type: 2,
      color: '#00B0F0',
      chooseType: 2,
      isOpen: true,
      icon: '/point.png',
      path: 'yjzy-company',
      url: '/managed/company'
    },
    {
      id: '',
      name: '其它企业',
      type: 3,
      color: '#FABE01',
      chooseType: 3,
      isOpen: true,
      icon: '/company.png'
    },
    {
      id: '',
      name: '事故地点',
      type: 4,
      color: '',
      chooseType: 4,
      isOpen: true,
      icon: '/accident.png'
    },
    {
      id: '',
      name: '污染源',
      type: 5,
      color: '',
      chooseType: 5,
      isOpen: true,
      icon: '/pollution.png',
      path: 'yjzy-pollution',
      url: '/managed/pollute'
    },
    {
      id: '',
      name: '风险源',
      type: 6,
      color: '#E211E8',
      chooseType: 6,
      isOpen: true,
      icon: '/risk.png',
      path: 'yjzy-risk',
      url: '/managed/risk'
    },
    {
      id: '',
      name: '应急措施',
      type: 7,
      color: '#FFAC00',
      chooseType: 7,
      isOpen: true,
      icon: '/cuoshi.png'
    },
    {
      id: '',
      name: '敏感点',
      type: 8,
      color: '#00B050',
      chooseType: 8,
      isOpen: true,
      icon: '/sensitive.png',
      path: 'yjzy-sensitive-point',
      url: '/sensitivePoint'
    },
    {
      id: '',
      name: '应急机构',
      type: 9,
      color: '#0034AF',
      chooseType: 9,
      isOpen: true,
      icon: '/jigou.png'
    },
    {
      id: '',
      name: '应急池',
      type: 10,
      color: '#AD62F2',
      chooseType: 10,
      isOpen: true,
      icon: '/pool.png'
    },
    {
      id: '',
      name: '公路网',
      type: 11,
      color: '#FFB31A',
      chooseType: 11,
      isOpen: true,
      icon: '/roadline.png'
    },
    {
      id: '',
      name: '5Km范围',
      type: 12,
      color: '#FF671A',
      chooseType: 12,
      isOpen: true,
      icon: '/range.png'
    }
  ]);
  const [drawMenu, setDrawMenu] = useState([
    {
      id: 1,
      name: '测距',
      icon: '/ceju.png'
    },
    {
      id: 2,
      name: '测面积',
      icon: '/cearea.png'
    },
    {
      id: 3,
      name: '手绘路径',
      icon: '/shouhui.png'
    }
  ]);

  const showAllLayer = () => {
    markerMenu?.forEach((menu) => {
      setMarkType(menu.chooseType);
      setMarkerMenu((state) =>
        state.map((obj) => {
          if (menu.type === obj.type) {
            const newObj = {
              ...obj
            };
            getPlacesPoint(newObj);
            return newObj;
          } else {
            return obj;
          }
        })
      );
    });
  };
  const [markType, setMarkType] = useState(0);

  useEffect(() => {
    getData();
    getCompanyList();
    // getPlaceKinds();
    showAllLayer();
  }, []);

  useEffect(() => {
    setColumnList(columnList);
  }, [columnList]);

  useEffect(() => {
    const cleanup = () => {
      AddDistance(null, 1);
      addPolygon(null, 1);
      addLine(null, null, 1);
      window.cjMap.getLayer('main1').clear();
      window.cjMap.getLayer('main').clear();
    };

    return () => {
      cleanup();
    };
  }, []);

  const [pathUrl, setPathUrl] = useState('');
  const [linkUrl, setLinkUrk] = useState('');
  const [formValues, setFormValues] = useState({});
  const [companyList, setCompanyList] = useState([]);
  //点位名和经纬度都是同有的
  const [defaultValues, setDefaultValues] = useState({
    name: '',
    lon: '',
    lat: ''
  });
  const [addStatus, setAddStatus] = useState(false);
  const [btnStatus, setBtnStatus] = useState(true);
  const [judgeStatus, setJudgeStatus] = useState(true);

  const getPlaceKinds = async () => {
    const res = await fetchPlaceKinds();
    const data = res?.data?.list;
    let list = [];
    data.forEach((item) => {
      if (item.id < 13) {
        list.push({
          name: item.name,
          type: item.id,
          color: item.color,
          chooseType: item.id,
          isOpen: true,
          icon: item.icon,
          path:
            item.id == 2
              ? 'yjzy-company'
              : item.id == 5
              ? 'yjzy-pollution'
              : item.id == 6
              ? 'yjzy-risk'
              : item.id == 8
              ? 'yjzy-sensitive-point'
              : '',
          url:
            item.id == 2
              ? '/managed/company'
              : item.id == 5
              ? '/managed/pollute'
              : item.id == 6
              ? '/managed/risk'
              : item.id == 8
              ? '/sensitivePoint'
              : ''
        });
      }
    });
    setMarkerMenu((pre) => {
      return [...pre, ...list];
    });
    console.log('fjjjjjj解决就感觉');
    console.log(data);
  };

  const getCompanyList = async () => {
    setCompanyList([]);
    const res = await fetchCompanys();
    const data = res?.data?.list;
    if (data.length > 0) {
      setCompanyList((pre) => {
        return [...pre, ...data];
      });
    }
  };

  const handleInputChange = (key, value) => {
    setFormValues((prevValues) => ({
      ...prevValues,
      [key]: value
    }));
  };

  const handleSubmit = async () => {
    const submissionData = {
      ...defaultValues,
      ...formValues
    };

    let res = await axios.post(`/${pathUrl}`, submissionData);
    if (res.statusCode == 201 || res.statusCode == 200 || res.message == '成功') {
      message.success('操作成功！');
    } else {
      message.error('操作失败！');
    }
    closeWin();
  };

  const getData = async () => {};

  const getPlacesPoint = async ({ name, type, color, isOpen, icon, path, url }) => {
    const layer = window.cjMap.getLayer('main');
    if (isOpen === false) {
      layer.getGeometries().forEach(function (geometry) {
        // 在这里进行你的操作，例如打印几何对象的坐标
        if (geometry.getId().indexOf(name) >= 0) {
          layer.removeGeometry(geometry);
        }
      });
    } else {
      const res = await fetchKindPlaces(type);
      const data = res?.data;
      const list = data?.list;

      list?.forEach(({ geoJSON }, i) => {
        if (geoJSON) {
          let id = name + i;
          let geometry = layer.getGeometryById(id);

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
                markerFile: `${publicRuntimeConfig.basePath}/marker${icon}`
              });

              geometry.on('click', async () => {
                getCompanyList();
                setFormValues([]);
                setDefaultValues([]);
                setColumnList([]);
                if (url) {
                  setLinkUrk(url);
                }

                if (path) {
                  setJudgeStatus(false);
                  let res = await axios.get(`/${path}/list`);
                  let findName = false;
                  let dataOne = {};

                  if (res?.data?.list.length > 0) {
                    res.data.list.forEach((item) => {
                      if (
                        item.lon == geoJSON.geometry.coordinates[0] &&
                        item.lat == geoJSON.geometry.coordinates[1]
                      ) {
                        findName = true;
                        dataOne = item;
                      }
                    });
                  }

                  if (findName) {
                    //赋予点击时的默认经纬度和单位名
                    setDefaultValues(() => {
                      return dataOne;
                    });
                    setAddStatus(true);
                    setBtnStatus(false);
                  } else {
                    //赋予点击时的默认经纬度和单位名
                    setDefaultValues((pre) => {
                      let a = { ...pre };
                      a.name = geoJSON.properties.name;
                      a.lon = geoJSON.geometry.coordinates[0];
                      a.lat = geoJSON.geometry.coordinates[1];
                      return a;
                    });
                    setAddStatus(false);
                    setBtnStatus(true);
                  }

                  let lists = await axios.get(`/${path}/fields`);
                  setPathUrl((pre) => {
                    return path;
                  });

                  setColumnList((pre) => {
                    return [...pre, ...lists.data];
                  });
                } else {
                  setJudgeStatus(true);
                  let data = {
                    name: geoJSON.properties.name,
                    location:
                      geoJSON.geometry.coordinates[0] + '，' + geoJSON.geometry.coordinates[1],
                    people: randomName(),
                    phone: randomNum()
                  };

                  setBasicData(data);
                }
                setPointWindow(true);
              });
            } else if (geoJSON.geometry.type === 'Polygon') {
              geometry.setSymbol({
                polygonFill: 'rgb(135,196,240)',
                lineColor: color,
                lineWidth: 2,
                lineDasharray: type == 0 ? [10, 10] : false,
                polygonOpacity: 0.2
              });
            } else if (geoJSON.geometry.type === 'LineString') {
              geometry.setSymbol({
                lineColor: color,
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
    }
  };

  const handleShowCoordinates = () => {
    setShowCoordinates(!showCoordinates);
  };

  const randomNum = () => {
    var arr = [];
    for (var i = 0; i < 100; i++) {
      var tel = Math.round(Math.random() * 9);
      arr.push(tel);
      //每次循环都将字符添加到数组中
    }
    //将数组转换成字符串
    var telNumber = arr.toString();
    //去掉字符串中的所有逗号
    var reg = telNumber.replace(/,/g, '');

    /*手机号的正则表达式
    ^1 		   :以1开头
    [3-9]      :第二位是3-9中任意数字
    [0-9]{9}$  :第三位后任意9个数字
    */
    var phoneReg = /1[3-9][0-9]{9}/;
    return phoneReg.exec(reg)[0];
  };

  const randomName = () => {
    let nameList = [
      '赵',
      '钱',
      '孙',
      '李',
      '周',
      '吴',
      '郑',
      '王',
      '冯',
      '陈',
      '褚',
      '卫',
      '蒋',
      '万',
      '王'
    ];
    let i = parseInt(14 * Math.random());
    return nameList[i];
  };

  const handleShowDraw = () => {
    setShowDraw(!showDraw);
  };

  const measurement = () => {
    AddDistance(window.cjMap);
  };

  const measuredArea = () => {
    addPolygon(window.cjMap);
  };

  const addLineDraw = () => {
    addLine(window.cjMap, window.cjMap.getLayer('main1'));
  };

  const clearMark = (id) => {
    if (id == 1) {
      AddDistance(null, 1);
    } else if (id == 2) {
      addPolygon(null, 1);
    } else {
      window.cjMap.getLayer('main1').clear();
      addLine(null, null, 1);
    }
  };

  const closeWin = () => {
    setPointWindow(false);
    setFormValues([]);
    setDefaultValues([]);
  };

  const editorChange = () => {
    setBtnStatus(true);
  };

  return (
    <div>
      <div
        className={style['show-coordinates-draw']}
        style={{
          right: null,
          height: showDraw ? null : '7%'
        }}
      >
        <div
          className={style['show-coordinates-item']}
          style={
            showDraw
              ? {
                  paddingBottom: 4,
                  marginBottom: 10,
                  borderBottom: '1px solid rgba(225,233,250,0.2)'
                }
              : null
          }
        >
          <div className={style['show-coordinates-top-icon1']}></div>
          <div>绘图工具</div>
          <div
            className={style[`show-coordinates-top-icon2-active-${showDraw ? 'yes' : 'no'}`]}
            onClick={() => {
              handleShowDraw();
            }}
          ></div>
        </div>
        {showDraw ? (
          <Fragment>
            {drawMenu.map((item) => {
              return (
                <div
                  className={style['show-coordinates-item-tab']}
                  style={{ color: '#fafeff' }}
                  key={item.id}
                >
                  <div
                    className={style['left-draw']}
                    onClick={() => {
                      if (item.id == 1) {
                        measurement();
                      } else if (item.id == 2) {
                        measuredArea();
                      } else {
                        addLineDraw();
                      }
                    }}
                  >
                    <Image
                      className={style['show-coordinates-icon']}
                      preview={false}
                      id="closeBtn"
                      src={`${publicRuntimeConfig.basePath}/marker${item.icon}`}
                    />
                    <div>{item.name}</div>
                  </div>
                  <div
                    id="closeBtn"
                    onClick={() => {
                      clearMark(item.id);
                    }}
                    className={style['clear']}
                  >
                    清除
                  </div>
                </div>
              );
            })}
          </Fragment>
        ) : null}
      </div>
      <div
        className={style['show-coordinates']}
        style={{
          right: null,
          height: showCoordinates ? null : '7%'
        }}
      >
        <div
          className={style['show-coordinates-item']}
          style={
            showCoordinates
              ? {
                  paddingBottom: 4,
                  marginBottom: 10,
                  borderBottom: '1px solid rgba(225,233,250,0.2)'
                }
              : null
          }
        >
          <div className={style['show-coordinates-top-icon1']}></div>
          <div>图层</div>
          <div
            className={style[`show-coordinates-top-icon2-active-${showCoordinates ? 'yes' : 'no'}`]}
            onClick={() => {
              handleShowCoordinates();
            }}
          ></div>
        </div>
        {showCoordinates ? (
          <Fragment>
            {markerMenu.map((item) => {
              return (
                <div
                  className={style['show-coordinates-item']}
                  style={{ color: '#fafeff' }}
                  onClick={() => {
                    setMarkType(item.chooseType);

                    setMarkerMenu((state) =>
                      state.map((obj) => {
                        if (item.type === obj.type) {
                          const newObj = {
                            ...obj,
                            isOpen: !obj.isOpen
                          };
                          getPlacesPoint(newObj);
                          return newObj;
                        } else {
                          return obj;
                        }
                      })
                    );
                  }}
                >
                  <div
                    className={
                      style[
                        item.isOpen ? 'show-coordinates-active-yes' : 'show-coordinates-active-no'
                      ]
                    }
                  ></div>
                  {/* <div /> */}
                  <Image
                    className={style['show-coordinates-icon']}
                    preview={false}
                    src={`${publicRuntimeConfig.basePath}/marker${item.icon}`}
                  />
                  <div>{item.name}</div>
                </div>
              );
            })}
          </Fragment>
        ) : null}
      </div>
      {pointWindow ? (
        <div
          style={{
            position: 'absolute',
            top: 100,
            left: 900,
            width: 500,
            background: 'rgba(23, 36, 46, 0.7)',
            borderRadius: 6,
            display: 'flex',
            flexDirection: 'column',
            lineHeight: '40px',
            color: '#fff',
            fontSize: 16,
            border: '1px solid',
            padding: '20px 0',
            borderImage:
              'linear-gradient(180deg, rgba(27, 217, 255, 1), rgba(51, 153, 255, 0.1)) 1 1'
          }}
        >
          {judgeStatus ? (
            <div>
              <IconButton
                onClick={(e) => {
                  setPointWindow(false);
                }}
                style={{ position: 'absolute', right: 1, top: 0 }}
              >
                <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
              </IconButton>
              <div style={{ margin: 24 }}>
                <span className={style.titleStyle}>基础信息</span>
              </div>
              <div className={style.tableItem}>
                <span className={style.labelName}>点位名：</span>
                <div className={style.border}>{basicData.name}</div>
              </div>
              <div className={style.tableItem}>
                <span className={style.labelName}>经纬度：</span>
                <div className={style.border}>{basicData.location}</div>
              </div>
              <div className={style.tableItem}>
                <span className={style.labelName}>联系人：</span>
                <div className={style.border}>{basicData.people}先生</div>
              </div>
              <div className={style.tableItem}>
                <span className={style.labelName}>手机号：</span>
                <div className={style.border}>{basicData.phone}</div>
              </div>
            </div>
          ) : (
            <div>
              <IconButton
                onClick={() => closeWin()}
                style={{ position: 'absolute', right: 1, top: 0 }}
              >
                <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
              </IconButton>
              <div
                style={{ margin: '5px 15px', display: 'flex', width: '100%', alignItems: 'center' }}
              >
                <span className={style.titleStyle}>基础信息</span>
                <div className={style.operation} style={{ display: addStatus ? 'flex' : 'none' }}>
                  <div className={style.editor} onClick={editorChange}>
                    编辑
                  </div>
                  <div
                    onClick={() => {
                      navigate(`/hjyjxyscjx/hjyjxyjxsjk/hjyjzyk${linkUrl}`);
                    }}
                    className={style.detail}
                  >
                    详情
                  </div>
                </div>
              </div>
              {columnList.length > 0 &&
                columnList.map((item) => {
                  if (item.key != 'id' && item.key != 'fileUrl') {
                    if (item.type != 'select' && item.type != 'search') {
                      let data = [];
                      for (let item in defaultValues) {
                        data.push(item);
                      }
                      const defaultValue = data.includes(item.key) ? defaultValues[item.key] : '';
                      return (
                        <div className={style['eventInfo']} key={item.id}>
                          <div className={style['info']}>
                            <span className={style['word']}>{item.title || item.label}：</span>
                            <span>
                              <Input
                                defaultValue={defaultValue || formValues[item.key]}
                                onChange={(e) => handleInputChange(item.key, e.target.value)}
                                style={{ width: 280 }}
                                disabled={!btnStatus}
                              ></Input>
                            </span>
                          </div>
                        </div>
                      );
                    } else if (item.type == 'search') {
                      return (
                        <div className={style['eventInfo']} key={item.id}>
                          <div className={style['info']}>
                            <span className={style['word']}>{item.title || item.label}：</span>
                            <span>
                              <Select
                                style={{ width: 280 }}
                                onChange={(value) => handleInputChange(item.key, value)}
                              >
                                {companyList?.map((item) => {
                                  return <Select.Option value={item.id}>{item.name}</Select.Option>;
                                })}
                              </Select>
                            </span>
                          </div>
                        </div>
                      );
                    }
                  }
                })}
              <div className={style['btnSubmit']} style={{ display: btnStatus ? 'flex' : 'none' }}>
                <Button onClick={handleSubmit} className={style['updateBtn']}>
                  确定
                </Button>
                <Button className={style['enterBtn']} onClick={() => closeWin()}>
                  取消
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};

export default ShowCoordinates;
