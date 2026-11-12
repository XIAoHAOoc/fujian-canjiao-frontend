import { fetchLatest, getSlabCemicalList } from '@api/index';
import { Button, Radio, Input, Select, Tabs, Tooltip } from 'antd';
import cesiumthree from './cesiumthree';
import { SkeletonLoading } from './SkeletonLoading';
import Cesium from 'cesium';
import moment from 'moment';
import React from 'react';
import styles from './MTDiffuseModelNew.module.css';
const Option = Select.Option;

const selectAfter = (
  <Select defaultValue="seconds" className="select-after">
    <Option value="seconds">seconds</Option>
    <Option value="minutes">minutes</Option>
  </Select>
);

const selectHighAfter = (
  <Select defaultValue="meters" className="select-after">
    <Option value="meters">meters</Option>
    <Option value="cm">cm</Option>
    <Option value="mm">mm</Option>
  </Select>
);

class DiffuseModelNew extends React.Component {
  constructor(props) {
    super(props);
  }
  form = React.createRef();
  state = {
    monitorsList: [],
    windDir: 360,
    monitor: '氯乙烯',
    spinLoading: false,
    center: [],
    tipsModal: false,
    disabled: false,
    started: false,
    showTimeLine: false,
    min: 0,
    max: 0,
    dataArr: [],
    sliderValue: 0,
    startTime: '',
    currentTime: '',
    startAnimation: false,
    marks: {},
    initLoading: true,
    showAllParameters: false,
    showResultWin: false,
    LOCType: 0,
    classifyList: [
      { id: 0, name: '名称' },
      { id: 1, name: 'CAS号' },
      { id: 2, name: 'ID号' },
    ],
    chooseRadio: 'CAS号',
    chemicalList: [],
    chemicalValue: '',
    chemicalOneList: {},
    MeteorologyData: {
      Temperature: 298.18,
      Pressure: 1,
      RelativeHumidity: 50,
      WindDirection: 270,
      WindSpeed: 1.5,
      AnemometerHeight: 10,
      StabilityClass: 'F',
      SurfaceRoughness: 0.03
    },
    weatherWindir: -1
  };

  async componentDidMount() {
    let { data } = this.props;
    let arr, monitorsList;

    monitorsList = await fetchLatest();
    arr = monitorsList.data;
    let tempMatters = [];
    if (arr?.length > 0) {
      let mattersArray = arr.map(a => {
        return a.factors;
      });

      mattersArray.forEach(m => {
        if (m.length > 0) {
          for (let i = 0; i < m.length; i++) {
            tempMatters.push(m[i]);
          }
        }
      });
      monitorsList = tempMatters;
    }
    var result = [];
    var obj = {};
    for (var i = 0; i < tempMatters.length; i++) {
      if (!obj[tempMatters[i].facId]) {
        result.push(tempMatters[i]);
        obj[tempMatters[i].facId] = true;
      }
    }
    let temp = [];

    result.forEach(m => {
      if (
        m.facName &&
        m.facName !== '温度' &&
        m.facName !== '湿度' &&
        m.facName !== '风向' &&
        m.facName !== '风速' &&
        m.facName !== '气压' &&
        m.facName !== '雨量' &&
        m.facName !== '大气压' &&
        m.facName !== '日照' &&
        m.facName !== '' &&
        m.facName.indexOf('PM') === -1 &&
        m.facName.indexOf('光强') === -1 &&
        m.facName.indexOf('含量') === -1 &&
        m.facName.indexOf('烟气') === -1 &&
        m.facName !== '水蒸气' &&
        m.facName.indexOf('偏差') === -1
      ) {
        temp.unshift(m);
      }
    });
    temp = this.uniq(temp);

    this.getSlabCemicalParams();

    this.setState({
      monitorsList: temp,
      startTime: moment().format('YYYY-MM-DD HH:mm:ss'),
    });

    setTimeout(() => {
      this.setState({
        initLoading: false,
      });
      this.form?.current?.setFieldsValue({
        CloudCover: 0,
        AmbientAirDensityInGramsPerCuCm: 0,
        ContainerType: 5,
        ChemicalState: 2,
        PoolInitialTemp: 0,
        PoolArea: 0,
        GroundTemp: 0,
        DischargeCoefficient: 1,
        RelDuration: 0,
        SolidMedia: 0,
        GMTTimeDifference: 0,
        TankHeight: 0,
        PipeMaterial: 0,
        PipeRoughnessCoef: 0,
        vaporPressure: 0,
        TankAGL: 0.1,
        Projection: 0,
        StabilityClassification: 0,
        StabilityClass: 4,
        SurfaceRoughness: 0.03,
        InverseMoninObukhovLength: 0,
        HeightBetweenHoleBottomAndTankBottom: 0.02,
      });
      if (data?.latitude) {
        this.setCenterPos(0);
      }
    }, 500);
  }

  async getSlabCemicalParams() {
    let arr, monitorsList;
    monitorsList = await getSlabCemicalList(); 
    arr = monitorsList.data;
    this.setState({ chemicalList: arr });
  }

  componentWillUnmount() {
    // this.clearAll();
  }

  selectLOCType(value) {
    this.setState({
      LOCType: value,
    });
  }

  onRadioChange(e) {
    let { chemicalValue, chemicalList } = this.state;
    let selectChemial;
    chemicalList.forEach((item) => {
      for (let key in item) {
        if (item[key] == chemicalValue) {
          selectChemial = item;
        }
      }
    });
    let name = e.target.value === '名称' ? selectChemial.ChemName_Chs : e.target.value === 'CAS号' ? selectChemial.CAS : selectChemial.ChemID;
    this.setState({
      chemicalValue: name ? name : '',
      chooseRadio: e.target.value,

    });
  }

  selectWeatherWindir(value) {
    this.setState({
      weatherWindir: value
    });
  }

  getWindirValue(e) {
    this.setState({
      MeteorologyData: {
        WindDirection: e.target.value
      },
    });
  }

  selectChemial(value) {
    let { chemicalList } = this.state;
    let data;
    chemicalList.forEach((item) => {
      for (let key in item) {
        if (item[key] == value) {
          data = item;
        }
      }
    });

    this.setState({
      chemicalValue: value,
      chemicalOneList: data
    });
  }

  uniq(monitorsList) {
    var temp = [];
    var index = [];
    var l = monitorsList.length;
    for (var i = 0; i < l; i++) {
      for (var j = i + 1; j < l; j++) {
        if (monitorsList[i].CAS === monitorsList[j].CAS) {
          i++;
          j = i;
        }
      }
      if (monitorsList[i].CAS) {
        temp.push(monitorsList[i]);
        index.push(i);
      }
    }
    let tempMattersSort = temp.sort((a, b) => {
      return b.isSource - a.isSource;
    });

    return tempMattersSort;
  }


  async getAltitude(longitude, latitude) {
    let viewer = cesiumthree.viewerObj;
    let cartographics = [Cesium.Cartographic.fromDegrees(longitude, latitude)];
    let updatedPositions = await Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, cartographics);
    // console.log(updatedPositions);
    return updatedPositions ? updatedPositions[0].height : null;
  }
  async changeLon(value) {
    let center = this.state.center;
    let cen = center;
    if (cen && cen[1] !== '') {
      cen[0] = value;
      cen[2] = 0;
    } else {
      cen = [value, '', ''];
    }
    this.setState({
      center: cen,
    });
    // console.log(cen);
    if (value !== '') {
      this.addOrMoveDirectionArrow(cen);
    }
  }
  async changeLat(value) {
    let center = this.state.center;
    let cen = center;
    if (cen && cen[0] !== '') {
      cen[1] = value;
      cen[2] = 0;
    } else {
      cen = ['', value, ''];
    }
    this.setState({
      center: cen,
    });
    if (value !== '') {
      this.addOrMoveDirectionArrow(cen);
    }
  }

  render() {
    let {
      chooseRadio,
      classifyList,
      LOCType,
      defaultActiveKey,
      chemicalList,
      chemicalValue,
      chemicalOneList,
      MeteorologyData,
      weatherWindir
    } = this.state;
    return this.state.initLoading ? (
      <SkeletonLoading />
    ) : (
      <div className={styles['slab-content']}>
        <div className={styles['basic-param-title']}>
          <div className={styles['title']}>
            <div className={styles['tip']}></div>
            <div className={styles['name']}>基础参数</div>
          </div>
          <div className={styles['source-caculate']}>
            <Button
              size={'large'}
              onClick={() => {
                this.props.getSourceCount();
              }}>
              源强计算
            </Button>
          </div>
        </div>
        <div className={styles['basic-param-content']}>
          <div className={styles['content']}>
            <Tabs
              onTabClick={key => {
                this.setState({ defaultActiveKey: key });
              }}
              activeKey={defaultActiveKey}>
              <Tabs.TabPane tab="坐标体系" key="1">
                <div className={styles['coordinate']}>
                  <div className={styles['coordinate-word']}>给模拟区域设定坐标系统</div>
                  <div className={styles['coordinate-pro']}>
                    <div className={styles['title']}>投影</div>
                    <div className={styles['select']}>
                      <Select size="small" defaultValue={0} style={{ width: '400px', height: '40px' }}>
                        <Option value={0}>相对坐标</Option>
                      </Select>
                    </div>
                  </div>
                </div>
              </Tabs.TabPane>
              <Tabs.TabPane tab="化学品" key="2">
                <div className={styles['coordinate']}>
                  <div className={styles['coordinate-pro']}>
                    <div className={styles['title']} style={{ marginBottom: '6px' }}>
                      分类依
                    </div>
                    <div className={styles['selects']}>
                      <Radio.Group
                        onChange={value => {
                          this.onRadioChange(value);
                        }}
                        value={chooseRadio}>
                        {classifyList.map((item, index) => {
                          return (
                            <Radio key={index} value={item.name}>
                              {item.name}
                            </Radio>
                          );
                        })}
                      </Radio.Group>
                    </div>
                  </div>
                  <div className={styles['coordinate-pro']}>
                    <div className={styles['title']}>化学品</div>
                    <div className={styles['select']}>
                      <Select size="small" value={chemicalValue} onChange={value => {
                        this.selectChemial(value);
                      }} style={{ width: '380px', height: '40px' }}>
                        {chemicalList.map(data => {
                          let name = chooseRadio === '名称' ? data.ChemName_Chs : chooseRadio === 'CAS号' ? data.CAS : data.ChemID;
                          return (
                            <Option key={name} value={name}>
                              <Tooltip placement="topLeft" title={name}>
                                {name}
                              </Tooltip>
                            </Option>
                          );
                        })}
                      </Select>
                    </div>
                  </div>
                  <div className={styles['form-table']}>
                    <div className={styles['form-table-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>参数</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>分子量</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>沸点</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>临界温度</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>临界压强</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>临界体积</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>液体热容</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>汽化热</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>可燃性</div>
                      </div>
                    </div>
                    <div className={styles['form-table-center-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>值</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('MolWght') ? chemicalOneList?.MolWght : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('BoilPnt') ? chemicalOneList?.BoilPnt : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('CritTemp') ? chemicalOneList?.CritTemp : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('CritPres') ? chemicalOneList?.CritPres : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('CritVol') ? chemicalOneList?.CritVol : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('HtCapLiq') ? chemicalOneList?.HtCapLiq : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('HtOfVap') ? chemicalOneList?.HtOfVap : '--'}</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>{chemicalOneList?.hasOwnProperty('FlamFlag') ? (chemicalOneList?.FlamFlag ? 'YES' : 'NO') : '--'}</div>
                      </div>
                    </div>
                    <div className={styles['form-table-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>单位</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>g/g-mole</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>K</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>K</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>atm</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>cm³/g-mole</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>J/kg-K</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>J/kg </div>
                      </div>
                      <div className={styles['body-content']}></div>
                    </div>
                  </div>
                </div>
              </Tabs.TabPane>
              <Tabs.TabPane tab="气象" key="3">
                <div className={styles['coordinate']}>
                  <div className={styles['coordinate-word']}>设定事故发生时的气象条件（不填写均为默认值）</div>
                  <div className={styles['form-table']} style={{ marginTop: '7px' }}>
                    <div className={styles['form-table-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>参数</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>温度</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>大气压</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>相对温度</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>风向</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>风速</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>风速计高度</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>稳定性</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>地表粗糙度</div>
                      </div>
                    </div>
                    <div className={styles['form-table-center-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>值</div>
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.Temperature} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.Pressure} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.RelativeHumidity} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']}
                          onChange={value => {
                            this.getWindirValue(value);
                          }}
                          value={MeteorologyData.WindDirection}
                          defaultValue={MeteorologyData.WindDirection} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.WindSpeed} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.AnemometerHeight} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.StabilityClass} />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value-input']} defaultValue={MeteorologyData.SurfaceRoughness} />
                      </div>
                    </div>
                    <div className={styles['form-table-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>单位</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>K</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>atm</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>%</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>degrees</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>m/s</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>meters</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}></div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>meters</div>
                      </div>
                    </div>
                  </div>
                  <div className={styles['title']}>关联站点气象（选择站点为该站点最新一组数据）：</div>
                  <div className={styles['select']}>
                    <Select
                      size="small"
                      onChange={value => {
                        this.selectWeatherWindir(value);
                      }}
                      defaultValue={-1}
                      value={weatherWindir}
                      style={{ width: '360px', height: '40px' }}>
                      <Option value={-1}>不选择站点气象</Option>
                      <Option value={31}>B2站</Option>
                      <Option value={33}>B4站</Option>
                      <Option value={32}>B5站</Option>
                    </Select>
                  </div>
                </div>
              </Tabs.TabPane>
              <Tabs.TabPane tab="关注限值" key="4">
                <div className={styles['coordinate']}>
                  <div className={styles['coordinate-pro']}>
                    <div className={styles['title']}>LOC type</div>
                    <div className={styles['select']}>
                      <Select
                        size="small"
                        onChange={value => {
                          this.selectLOCType(value);
                        }}
                        value={LOCType}
                        defaultValue={0}
                        style={{ width: '360px', height: '40px' }}>
                        <Option value={0}>毒性</Option>
                        <Option value={1}>超压</Option>
                        <Option value={2}>热辐射</Option>
                      </Select>
                    </div>
                  </div>
                  <div className={styles['form-table']} style={{ height: '220px' }}>
                    <div className={styles['form-table-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>等级</div>
                      </div>
                      <div className={styles['body-content']}></div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>低级</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>中级</div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['body-content-value']}>高级</div>
                      </div>
                    </div>
                    <div className={styles['form-table-center-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>关注限值</div>
                      </div>
                      <div className={styles['body-content']} style={{ display: LOCType == 0 ? 'flex' : 'none' }}>
                        <Select className={styles['body-content-value']} size="small" defaultValue={0} style={{ paddingLeft: '5px' }}>
                          <Option value={0}>ppm</Option>
                          <Option value={1}>mg/m3</Option>
                          <Option value={2}>%(vol)</Option>
                        </Select>
                      </div>
                      <div className={styles['body-content']} style={{ display: LOCType == 1 ? 'flex' : 'none' }}>
                        <Select className={styles['body-content-value']} size="small" defaultValue={0} style={{ paddingLeft: '5px' }}>
                          <Option value={0}>psi(g)</Option>
                          <Option value={1}>bar(g)</Option>
                          <Option value={2}>Pa(g)</Option>
                          <Option value={3}>atm(g)</Option>
                        </Select>
                      </div>
                      <div className={styles['body-content']} style={{ display: LOCType == 2 ? 'flex' : 'none' }}>
                        <Select className={styles['body-content-value']} size="small" defaultValue={0} style={{ paddingLeft: '5px' }}>
                          <Option value={0}>Btu/ft**2 hr</Option>
                          <Option value={1}>Kw/m**2</Option>
                        </Select>
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value']} defaultValue="70" />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value']} defaultValue="500" />
                      </div>
                      <div className={styles['body-content']}>
                        <Input className={styles['body-content-value']} defaultValue="2000" />
                      </div>
                    </div>
                    <div className={styles['form-table-content']}>
                      <div className={styles['form-table-header']}>
                        <div className={styles['header-word']}>颜色</div>
                      </div>
                      <div className={styles['body-content']}></div>
                      <div className={styles['body-content']} style={{ display: LOCType == 0 ? 'flex' : 'none' }}>
                        <div className={styles['background-color-green']}></div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['background-color-yellow']}></div>
                      </div>
                      <div className={styles['body-content']} style={{ display: LOCType != 0 ? 'flex' : 'none' }}>
                        <div className={styles['background-color-orange']}></div>
                      </div>
                      <div className={styles['body-content']}>
                        <div className={styles['background-color-red']}></div>
                      </div>
                    </div>
                  </div>
                  <div className={styles['coordinate-pro']} style={{ display: LOCType == 0 ? 'flex' : 'none', margin: '20px 0' }}>
                    <div className={styles['title']}>平均时间</div>
                    <div className={styles['select']}>
                      <Input style={{ width: '360px', height: '40px' }} addonAfter={selectAfter} defaultValue="260" />
                    </div>
                  </div>
                  <div className={styles['coordinate-pro']} style={{ display: LOCType == 0 ? 'flex' : 'none' }}>
                    <div className={styles['title']}>关注高度已设为</div>
                    <div className={styles['select']}>
                      <Input style={{ width: '300px', height: '40px' }} addonAfter={selectHighAfter} defaultValue="1.5" />
                    </div>
                  </div>
                </div>
              </Tabs.TabPane>
            </Tabs>
          </div>
        </div>
      </div>
    );
  }
}

export default DiffuseModelNew;
