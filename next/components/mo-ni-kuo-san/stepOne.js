import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio, message, Checkbox, Spin, Slider } from 'antd';
import * as maptalks from 'maptalks';
import cesiumthree from './cesiumthree';
import Cesium from 'cesium';
import moment from 'moment';
import { fetchLatest } from '@api/index';

const { Option } = Select;

var sourcePoint = null;
var vectorLayers = [];
let directionArrow = null;
class stepOne extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      addAndDelete: ['创建一个新污染源', '修改现有污染源', '删除现有污染源', '查看现有污染源结果'], // 选择增删改查
      sourcesPollution: ['污染源A', '污染源B', '污染源C', '污染源D', '污染源E'], // 选择现有污染源
      linkValue: '创建一个新污染源',
      coordinatesX: 0,
      coordinatesY: 0,
      stepOneForm: {
        addAndDelete: '创建一个新污染源',
        sourcesPollution: '',
        sourceName: '',
        describe: '',
        coordinatesX: 0,
        coordinatesY: 0,
        solution: '',
        correction: '',
      },
      started: false,
      monitorsList: [],
      windDir: 360,
      monitor: '氯乙烯',
      center: [],
      tipsModal: false,
      disabled: false,
      started: false,
      showTimeLine: false,
      spinLoading: false,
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
      form: {}
    };
  }

  async componentDidMount() {
    this.setState({
      startTime: moment().format('YYYY-MM-DD HH:mm:ss'),
    });
  }

  componentWillUnmount() { }

  onFinish(values) {
    this.props.setForm(values);
  }

  setLinkValue(e) {
    this.setState({ linkValue: e.target.value });
  }

  setCenterPos(type = 1) {
    let map = window.cjMap;
    if (sourcePoint) {
      map.removeLayer(sourcePoint);
    }
    if (type == 1) {
      message.config({
        top: 70,
        maxCount: 1,
      });
      message.info('请选取模拟起点！', 2);
      map.setCursor('crosshair');
      map.once('click', param => {
        let lon = Number(param.coordinate.x.toFixed(6));
        let lat = Number(param.coordinate.y.toFixed(6));
        var point = new maptalks.Marker([lon, lat], {
          visible: true,
          editable: true,
          cursor: 'pointer',
          shadowBlur: 0,
          draggable: false,
          dragShadow: false,
          drawOnAxis: null,
        });
        sourcePoint = new maptalks.VectorLayer('sourcePoint', point).addTo(map);
        vectorLayers.push(sourcePoint);
        map.resetCursor();
        this.setState({
          center: [lon, lat],
          coordinatesX: lon,
          coordinatesY: lat,
        });
      });
    } else {
      let { data } = this.props;
      let lon = Number(data.longitude.toFixed(6));
      let lat = Number(data.latitude.toFixed(6));
      var point = new maptalks.Marker([lon, lat], {
        visible: true,
        editable: true,
        cursor: 'pointer',
        shadowBlur: 0,
        draggable: false,
        dragShadow: false,
        drawOnAxis: null,
      });
      sourcePoint = new maptalks.VectorLayer('sourcePoint', point).addTo(map);
      vectorLayers.push(sourcePoint);
      map.resetCursor();
      this.setState({
        center: [lon, lat],
        form: {
          Longitude: lon,
          Latitude: lat,
        }
      });

      this.sortStations([lon, lat]);
    }
  }

  async sortStations(coordinate) {
    let result = await fetchLatest();
    let stations = result.data;
    let newStations = [];
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      let coord = [s.longitude, s.latitude];
      let startCartographic = Cesium.Cartographic.fromDegrees(...coordinate);
      let geodesic = new Cesium.EllipsoidGeodesic();
      let endCartographic = Cesium.Cartographic.fromDegrees(...coord);
      geodesic.setEndPoints(startCartographic, endCartographic);
      let lenInMeters = Math.round(geodesic.surfaceDistance).toFixed(2);
      s.distance = Number(lenInMeters);
      if (s.factors.length > 0) {
        if (s.factors[0].weather) {
          newStations.push(s);
        }
      }
    }
    newStations.sort((a, b) => {
      return a.distance - b.distance;
    });
    let weather = newStations[0].factors[0].weather;
    let k = Number(weather.temp) + 273.15;
    this.setState({
      windDir: weather.wd,
      form: {
        Temperature: Number(k.toFixed(2)),
        Humidity: weather.rh,
        WindDirection: weather.wd,
        AnemometerHeight: 20,
        CloudCover: 0,
        AmbientAirDensityInGramsPerCuCm: 0,
        WindSpeed: weather.ws,
        Pressure: 1,
      }
    });
  }

  addOrMoveDirectionArrow(coord) {
    let viewer = cesiumthree.viewerObj;
    if (!directionArrow) {
      directionArrow = viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(...coord),
        point: {
          show: true,
          color: Cesium.Color.SKYBLUE,
          pixelSize: 10,
          outlineColor: Cesium.Color.YELLOW,
          outlineWidth: 3,
          scaleByDistance: new Cesium.NearFarScalar(0, 2.0, 30000, 0.01),
        },
      });
    } else {
      directionArrow.position = Cesium.Cartesian3.fromDegrees(...coord);
    }
  }


  render() {
    const { addAndDelete, sourcesPollution, stepOneForm, started, coordinatesX, coordinatesY, linkValue, } = this.state;
    const { stepsIndex, previous, next } = this.props;
    return (
      <div className={style['form']} style={{ display: stepsIndex === 0 ? 'flex' : 'none' }}>
        <div className={style['form-title']}>
          <span>描述/位置</span>
          <span style={{ color: '#C5D6E6', fontSize: 14 }}>· 输入源的坐标和说明</span>
        </div>
        <Form
          naem="stepOne"
          colon={false}
          initialValues={stepOneForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <Form.Item name="addAndDelete">
            <Radio.Group value={linkValue}>
              {addAndDelete.map((item, index) => {
                return (
                  <Radio onChange={e => { this.setLinkValue(e); }} key={index} value={item}>
                    {item}
                  </Radio>
                );
              })}
            </Radio.Group>
          </Form.Item>
          <Form.Item style={{ display: linkValue !== '创建一个新污染源' ? 'flex' : 'none' }} name="sourcesPollution" label="选择现有污染源">
            <Select suffixIcon={<span className={style['suffixIcon']} style={{ background: 'rgba(175,190,204,0.2)' }} />}>
              {sourcesPollution.map((item, index) => {
                return (
                  <Option key={index} value={item}>
                    {item}
                  </Option>
                );
              })}
            </Select>
          </Form.Item>
          <Form.Item name="sourceName" label="源名称">
            <Input />
          </Form.Item>
          <Form.Item name="describe" label="描述">
            <Input />
          </Form.Item>
          <Form.Item label="横坐标/X坐标">
            <Input value={coordinatesX} />
          </Form.Item>
          <Form.Item label="纵坐标/Y坐标">
            <Input value={coordinatesY} />
          </Form.Item>
          <Form.Item name="solution">
            <Checkbox>是否是溶液？</Checkbox>
            <Button
              disabled={started}
              size="small"
              style={{ width: '90px', float: 'right' }}
              onClick={() => {
                this.setCenterPos();
              }}
              block>
              拾取坐标
            </Button>
          </Form.Item>
          <Form.Item name="correction">
            <Checkbox>进行高挥发性修正？</Checkbox>
          </Form.Item>
          <div className={style['btn']}>
            <Button
              style={{ marginRight: 8, display: stepsIndex === 0 ? 'none' : 'inline-block' }}
              onClick={() => {
                previous();
              }}>
              上一步
            </Button>
            <Form.Item>
              <Button
                type="primary"
                style={{ marginRight: 8 }}
                onClick={() => {
                  next();
                }}
                htmlType="submit">
                下一步
              </Button>
            </Form.Item>
            <Button
              onClick={() => {
                this.props.data.getCancelCount();
              }}>
              取消
            </Button>
          </div>
        </Form>
      </div>
    );
  }
}

export default stepOne;
