import { CloseOutlined, DragOutlined, PauseOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { fetchLatest, fetchLatestDataByAllStation, fetchSLABModel } from '@api/index';
import NavigationIcon from '@material-ui/icons/Navigation';
import TWEEN from '@tweenjs/tween.js';
import { Button, DatePicker, Form, Input, InputNumber, message, Select, Slider, Spin, Tooltip } from 'antd';
import locale from 'antd/es/date-picker/locale/zh_CN';
import cesiumthree from '../mo-ni-kuo-san/cesiumthree';
import { convertUtmToLatLng, toUTM } from '../mo-ni-kuo-san/UTMConvert';
import { circleCenter } from '../mo-ni-kuo-san/utility';
import { circlePoint } from '../mo-ni-kuo-san/map';
import { cursor } from '../mo-ni-kuo-san/viewer';
import { SkeletonLoading } from '../mo-ni-kuo-san/SkeletonLoading';
import * as Cesium from 'cesium';
import * as maptalks from 'maptalks';
import moment from 'moment';
import React from 'react';
import Draggable from 'react-draggable';
import styles from './diffuse.module.css';
import style from './DiffuseSlider.module.css';

const FormItem = Form.Item;
const Option = Select.Option;
var primitives = null;
var loopInterval = null;
var tweenGroup = [];
var smokeTweenGroup = [];
let redPositions = [];
let orangePositions = [];
let greenPositions = [];
let redPolygon = null;
let orangePolygon = null;
let greenPolygon = null;
let directionArrow = null;
var groupA = new TWEEN.Group();
var smokeBillboards = null;
let index = 0;
var sourcePoint = null;
var polygonLayer = null;
var vectorLayers = [];

class DiffuseModel extends React.Component {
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
  };

  async componentDidMount() {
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

    this.setState({
      monitorsList: temp,
      startTime: moment().format('YYYY-MM-DD HH:mm:ss'),
    });

    setTimeout(() => {
      this.setState({
        initLoading: false,
      });
      this?.form?.current?.setFieldsValue({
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

    }, 500);
  }

  componentWillUnmount() {
    console.log('close');
    this.clearAll();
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
        });

        this?.form?.current?.setFieldsValue({
          Longitude: lon,
          Latitude: lat,
        });
        this.sortStations([lon, lat]);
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
      });

      this?.form?.current?.setFieldsValue({
        Longitude: lon,
        Latitude: lat,
      });
      this.sortStations([lon, lat]);
    }
  }

  async sortStations(coordinate) {
    let result = await fetchLatestDataByAllStation();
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
    this?.form?.current?.setFieldsValue({
      Temperature: Number(k.toFixed(2)),
      // Pressure: weather.ap,
      Humidity: weather.rh,
      WindDirection: weather.wd,
      AnemometerHeight: 20,
      CloudCover: 0,
      AmbientAirDensityInGramsPerCuCm: 0,
      WindSpeed: weather.ws,
      Pressure: 1,
    });
    this.setState({ windDir: weather.wd });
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

  destroy = () => {
    let viewer = cesiumthree.viewerObj;
    cursor(viewer, `default`);
    this.handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    this.handler.destroy();
  };

  clearAll() {
    let viewer = cesiumthree.viewerObj;
    index = 0;

    let map = window.cjMap;
    if (vectorLayers.length > 0) {
      for (let i = 0; i < vectorLayers.length; i++) {
        const layer = vectorLayers[i];
        map.removeLayer(layer);
      }
      vectorLayers = [];
      polygonLayer = null;
      sourcePoint = null;
    }
    if (loopInterval) {
      clearInterval(loopInterval);
    }
    this.setState({
      spinLoading: false,
      center: null,
      disabled: false,
      started: false,
      showTimeLine: false,
      sliderValue: 0,
    });
    redPositions = [];
    orangePositions = [];
    greenPositions = [];
    if (smokeTweenGroup.length >= 1) {
      for (var j = 0; j < smokeTweenGroup.length; j++) {
        if (smokeTweenGroup[j]) {
          smokeTweenGroup[j].stop();
          TWEEN.remove(smokeTweenGroup[j]);
        }
      }
      smokeTweenGroup = [];
    }
    if (tweenGroup.length >= 1) {
      for (var m = 0; m < tweenGroup.length; m++) {
        if (tweenGroup[m]) {
          smokeTweenGroup[j].stop();
          TWEEN.remove(tweenGroup[m]);
        }
      }
      tweenGroup = [];
    }
    if (smokeBillboards) {
      viewer.scene.primitives.remove(smokeBillboards);
      smokeBillboards = null;
    }
  }

  check = async () => {
    this.form.current
      .validateFields()
      .then(async value => {
        if (value) {
          let meteorologyData = {
            Temperature: value.Temperature,
            Pressure: value.Pressure,
            RelativeHumidity: value.RelativeHumidity,
            WindDirection: value.WindDirection,
            AnemometerHeight: value.AnemometerHeight,
            StabilityClassification: value.StabilityClassification,
            StabilityClass: value.StabilityClass,
            InverseMoninObukhovLength: value.InverseMoninObukhovLength,
            SurfaceRoughness: value.SurfaceRoughness,
            CloudCover: value.CloudCover,
            Humidity: value.Humidity,
            WindSpeed: value.WindSpeed,
            AmbientAirDensityInGramsPerCuCm: value.AmbientAirDensityInGramsPerCuCm,
          };
          value.MeteorologyData = meteorologyData;
          value.SpillDate = value.SpillDate.format('YYYY-MM-DD HH:mm:ss');
          value.GMTTimeDifference = parseInt(value.GMTTimeDifference);
          value.IncidentTime = value.IncidentTime.format('YYYY-MM-DD HH:mm:ss');
          this.startDiffuse(value);
        }
      })
      .catch(errorInfo => {
        message.config({
          top: 70,
          maxCount: 1,
        });
        message.warning('参数输入不完整！');
        console.log('Failed:', errorInfo);
      });
  };

  //烟雾动画效果
  createBillboard() {
    let { windDir, center } = this.state;
    let cenEnd = circleCenter(...center, windDir, 1000);
    let startDegrees = center;
    let endDegrees = [cenEnd.lon, cenEnd.lat];
    let viewer = cesiumthree.viewerObj;
    animate();
    function animate(time) {
      requestAnimationFrame(animate);
      groupA.update(time);
    }
    let ellipsoid = Cesium.Ellipsoid.WGS84;
    let startPos = Cesium.Cartographic.fromDegrees(...startDegrees);
    let endPos = Cesium.Cartographic.fromDegrees(...endDegrees);
    let startCartesian = Cesium.Cartesian3.fromDegrees(...startDegrees);

    let geodesic = new Cesium.EllipsoidGeodesic(startPos, endPos);
    let range = 1000;
    let angle = Cesium.Math.toDegrees(geodesic.startHeading);

    smokeBillboards = new Cesium.BillboardCollection();
    viewer.scene.primitives.add(smokeBillboards);

    let positionCarto = geodesic.interpolateUsingSurfaceDistance(10);

    let smokeNum = 60;
    for (let j = 1; j <= smokeNum; j++) {
      let billboard = smokeBillboards.add({
        position: Cesium.Cartesian3.fromRadians(positionCarto.longitude, positionCarto.latitude, startPos.height),
        scaleByDistance: new Cesium.NearFarScalar(3000, 1, 10000, 0),
        // image: require('app-cesium/static/smoke02.png'),
        color: Cesium.Color.WHITE.withAlpha(0),
        height: 100,
        width: 50,
      });
    }
    // console.log(smokeBillboards);

    smokeBillboards._billboards.forEach(billboard => {
      //每次烟雾动画完成所需的时间在10s到15s之间
      let speed = Cesium.Math.randomBetween(5000, 10000);
      let windDir = this.state.windDir;
      //角度
      let toAngle = Cesium.Math.randomBetween(angle - 50, angle - 50);
      //烟雾飘到的高度在300m到400m之间
      let toHeight = Cesium.Math.randomBetween(300, 350);
      let tween = new TWEEN.Tween(
        {
          distance: 0,
          height: startPos.height,
          alpha: 1,
          scale: 0.2,
          windDir,
        },
        groupA
      )
        .to(
          {
            distance: range,
            height: toHeight,
            alpha: 0,
            scale: 1.5,
            windDir,
          },
          speed,
          TWEEN.Easing.Bounce.InOut
        )
        .repeat(Infinity)
        .onUpdate(function ({ distance, height, alpha, scale, windDir }) {
          let pos = circlePoint(startCartesian, windDir + 180, distance);
          let cartographic = ellipsoid.cartesianToCartographic(pos);
          cartographic.height = height;
          billboard.position = ellipsoid.cartographicToCartesian(cartographic);
          billboard.color = billboard.color.withAlpha(alpha);
          billboard.scale = scale;
        })
        .onComplete(() => {
          smokeBillboards.remove(billboard);
          TWEEN.remove(tween);
        })
        .start();
      smokeTweenGroup.push(tween);
    });
  }

  async startDiffuse(value) {
    let map = window.cjMap;
    let center = this.state.center;
    let startTime = this.state.startTime;
    let marks = this.state.marks;
    this.setState({
      started: true,
      spinLoading: true,
    });
    let windD = this.state.windDir;
    value = {
      Longitude: center[0],
      Latitude: center[1],
      Temperature: 300,
      Pressure: 1,
      RelativeHumidity: 80,
      WindDirection: windD,
      AnemometerHeight: 20,
      CloudCover: 0,
      Humidity: 0,
      WindSpeed: 2,
      AmbientAirDensityInGramsPerCuCm: 0,
      matter: '氟甲烷',
      StoragePressure: 33.817,
      StorageTemperature: 297,
      ContainerType: 5,
      ChemicalState: 10,
      IsHoleOnTank: 'false',
      PoolInitialTemp: 0,
      PoolArea: 0,
      GroundTemp: 0,
      HoleDiameter: 0.2,
      PipeDiameter: 0.2,
      DischargeCoefficient: 1,
      RelDuration: 0,
      SolidMedia: 0,
      GMTTimeDifference: 0,
      ContainerDiameter: 4,
      TankHeight: 0,
      PipeMaterial: 0,
      PipeRoughnessCoef: 0,
      vaporPressure: 0,
      ContainerLength: 10,
      TankAGL: 0.1,
      Projection: 0,
      StabilityClassification: 0,
      StabilityClass: 4,
      SurfaceRoughness: 0.03,
      cas: '7664-41-7',
      SpillDate: '2019-08-30 06:45:53',
      IncidentTime: '2019-08-30 10:46:08',
      Mass: 76000,
      InverseMoninObukhovLength: 0,
      HeightBetweenHoleBottomAndTankBottom: 0.02,
      MeteorologyData: {
        Temperature: 297,
        Pressure: 1,
        RelativeHumidity: 80,
        WindDirection: windD,
        AnemometerHeight: 10,
        StabilityClassification: 0,
        StabilityClass: 4,
        InverseMoninObukhovLength: 0,
        SurfaceRoughness: 0.03,
        CloudCover: 0,
        Humidity: 0,
        WindSpeed: 2,
        AmbientAirDensityInGramsPerCuCm: 0,
      },
    };
    let temp = await fetchSLABModel(JSON.stringify(value));
    let data = temp.data;
    var dataArr = [];
    let tempMarks = {};
    for (let i in data) {
      if (i !== 'time') {
        let o = {};
        o[i] = data[i];
        let ts = o[i]._timeStep;
        if (o[i]._timeStep !== 'SteadyState') {
          tempMarks[Number(ts)] = Number(ts);
        } else {
          tempMarks[0] = 0;
          ts = 0;
        }
        let center = this.state.center;
        let cen = toUTM(center[1], center[0], 10);
        let easting = cen.Easting;
        let northing = cen.Northing;
        let zoneLetter = cen.ZoneLetter;
        let zoneNumber = cen.ZoneNumber;
        let high = o[i]._highLocPoints.map(p => {
          let coord = convertUtmToLatLng(p.X + easting, p.Y + northing, zoneNumber, zoneLetter);
          return [coord.lng - 0.0009, coord.lat - 0.0003];
        });
        let middle = o[i]._middleLocPoints.map(p => {
          let coord = convertUtmToLatLng(p.X + easting, p.Y + northing, zoneNumber, zoneLetter);
          return [coord.lng - 0.0009, coord.lat - 0.0003];
        });
        let low = o[i]._lowLocPoints.map(p => {
          let coord = convertUtmToLatLng(p.X + easting, p.Y + northing, zoneNumber, zoneLetter);
          return [coord.lng - 0.0009, coord.lat - 0.0003];
        });
        let obj = {
          highLocPoints: high,
          lowLocPoints: low,
          middleLocPoints: middle,
          safeDistances: o[i]._safeDistances,
          timeStep: Number(ts),
        };
        dataArr.push(obj);
      }
    }

    dataArr.sort((a, b) => {
      return a.timeStep - b.timeStep;
    });
    marks = tempMarks;
    let max = null;
    for (let d = 0; d < dataArr.length; d++) {
      let da = dataArr[d];
      if (d > 0 && da.timeStep < dataArr[d - 1].timeStep) {
        max = dataArr[d - 1].timeStep;
      } else {
        max = da.timeStep;
      }
    }

    this.setState({
      marks: marks,
      showTimeLine: true,
      max: max,
      dataArr: dataArr,
      startAnimation: true,
      spinLoading: false,
    });

    this.startAnimation(dataArr);
    polygonLayer = new maptalks.VectorLayer('diffuseLayer').addTo(map);
    vectorLayers.push(polygonLayer);

    redPolygon = new maptalks.Polygon([[]], {
      visible: true,
      cursor: 'pointer',
      symbol: {
        lineColor: '#34495e',
        lineWidth: 0,
        polygonFill: '#ff0000',
        polygonOpacity: 0.6,
      },
      zIndex: 3,
    }).addTo(polygonLayer);
    orangePolygon = new maptalks.Polygon([[]], {
      visible: true,
      cursor: 'pointer',
      symbol: {
        lineColor: '#34495e',
        lineWidth: 0,
        polygonFill: '#ffc000',
        polygonOpacity: 0.6,
      },
      zIndex: 2,
    }).addTo(polygonLayer);
    greenPolygon = new maptalks.Polygon([[]], {
      visible: true,
      cursor: 'pointer',
      symbol: {
        lineColor: '#34495e',
        lineWidth: 0,
        polygonFill: '#00b050',
        polygonOpacity: 0.6,
      },
      zIndex: 1,
    }).addTo(polygonLayer);
  }

  addSeconds(time, seconds) {
    return Cesium.JulianDate.addSeconds(time, seconds, new Cesium.JulianDate());
  }

  startAnimation(data) {
    this.setState({
      startAnimation: true,
    });
    let { dataArr, startTime, showResultWin } = this.state;
    let center = this.state.center;
    let cen = toUTM(center[1], center[0], 10);
    let easting = cen.Easting;
    let northing = cen.Northing;
    let zoneLetter = cen.ZoneLetter;
    let zoneNumber = cen.ZoneNumber;
    if (!data) {
      data = dataArr;
    }
    loopInterval = setInterval(() => {
      if (data[index]) {
        redPositions = data[index].highLocPoints;
        if (redPolygon) {
          redPolygon.setCoordinates(redPositions);
        }
        orangePositions = data[index].middleLocPoints;
        if (orangePolygon) {
          orangePolygon.setCoordinates(orangePositions);
        }
        greenPositions = data[index].lowLocPoints;
        if (greenPolygon) {
          greenPolygon.setCoordinates(greenPositions);
        }
        let time = moment(startTime).add(Number(data[index].timeStep), 'seconds').format('YYYY-MM-DD HH:mm:ss');
        this.setState({
          sliderValue: data[index].timeStep,
          currentTime: time,
        });
        index++;
      } else {
        if (!showResultWin) {
          this.setState({
            showResultWin: true,
          });
        }
        index = 0;
      }
    }, 1000);
  }
  pauseAnimation() {
    this.setState({
      startAnimation: false,
    });
    if (loopInterval) {
      clearInterval(loopInterval);
    }
  }

  handler1 = msg => {
    let data = JSON.parse(msg.data);
    let weathers = (data.weathers && [].concat(data.weathers)) || [];

    if (weathers.length > 0) {
      if (weathers[0].windDirection) {
        this.setState({ windDir: weathers[0].windDirection });
      } else {
        this.setState({ windDir: 180 });
      }
    } else {
      this.setState({ windDir: 180 });
    }
  };

  drawWavePoint(position) {
    let circleSize = 60;
    let point = primitives.add({
      position: Cesium.Cartesian3.fromDegrees(...position),
      pixelSize: 0,
      outlineWidth: 0.0,
      outlineColor: Cesium.Color.TRANSPARENT,
      color: new Cesium.Color(255, 0, 0, 1),
    });
    function animate() {
      requestAnimationFrame(animate);
      TWEEN.update();
    }
    //动画
    let tween = new TWEEN.Tween({ pixelSize: 0, alpha: 1 })
      .to({ pixelSize: circleSize, alpha: 0 }, 1000, TWEEN.Easing.InOut)
      .onUpdate(function ({ pixelSize, alpha }) {
        point.pixelSize = pixelSize;
        point.color = point.color.withAlpha(alpha);
      })
      .repeat(Infinity)
      .onComplete(function () { })
      .start();
    animate();
    tweenGroup.push(tween);
  }

  async getAltitude(longitude, latitude) {
    let viewer = cesiumthree.viewerObj;
    let cartographics = [Cesium.Cartographic.fromDegrees(longitude, latitude)];
    let updatedPositions = await Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, cartographics);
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

  handleReset = () => {
    this.form.current.resetFields();
    this.clearAll();
  };

  endDiffuse() {
    this.clearAll();
    this?.form?.current?.setFieldsValue({
      Longitude: '',
      Latitude: '',
    });
  }

  handleChangeTime = e => {
    let { startTime, startAnimation } = this.state;
    if (startAnimation) {
      this.setState({
        startAnimation: false,
      });
    }
    if (loopInterval) {
      clearInterval(loopInterval);
    }
    let time = moment(startTime).add(Number(e), 'seconds').format('YYYY-MM-DD HH:mm:ss');
    this.setState({
      sliderValue: e,
      currentTime: time,
    });
    let center = this.state.center;
    let cen = toUTM(center[1], center[0], 10);
    let easting = cen.Easting;
    let northing = cen.Northing;
    let zoneLetter = cen.ZoneLetter;
    let zoneNumber = cen.ZoneNumber;
    let dataArr = this.state.dataArr;
    let data = null;
    for (let d = 0; d < dataArr.length; d++) {
      let da = dataArr[d];
      if (da.timeStep === e) {
        data = da;
        index = d;
      }
    }
    redPositions = data.highLocPoints;
    if (redPolygon) {
      redPolygon.setCoordinates(redPositions);
    }
    orangePositions = data.middleLocPoints;
    if (orangePolygon) {
      orangePolygon.setCoordinates(orangePositions);
    }
    greenPositions = data.lowLocPoints;
    if (greenPolygon) {
      greenPolygon.setCoordinates(greenPositions);
    }
  };

  changeModValue(e) {
    if (e === 2) {
      this?.form?.current?.setFieldsValue({
        Temperature: 288,
        Pressure: 1,
        RelativeHumidity: 67,
        WindDirection: 45,
        AnemometerHeight: 10,
        CloudCover: 0,
        Humidity: 67,
        WindSpeed: 2,
        AmbientAirDensityInGramsPerCuCm: 1.2,
        matter: '甲苯',
        StoragePressure: 1,
        StorageTemperature: 288,
        ContainerType: 5,
        ChemicalState: 4,
        IsHoleOnTank: false,
        PoolInitialTemp: 288,
        PoolArea: 2000,
        GroundTemp: 298,
        HoleDiameter: 0.02,
        PipeDiameter: 0.1,
        DischargeCoefficient: 0.62,
        RelDuration: 300,
        SolidMedia: 0,
        GMTTimeDifference: 0,
        ContainerDiameter: 1,
        TankHeight: 5,
        PipeMaterial: 0,
        PipeRoughnessCoef: 0,
        vaporPressure: 2293,
        ContainerLength: 5,
        TankAGL: 0.5,
        Projection: 0,
        StabilityClassification: 0,
        StabilityClass: 4,
        SurfaceRoughness: 0.03,
        cas: 7664 - 41 - 7,
        SpillDate: moment(new Date(), 'YYYY-MM-DD HH:mm:ss'),
        IncidentTime: moment(new Date(), 'YYYY-MM-DD HH:mm:ss').add(2, 'H'),
        Mass: 1000,
        InverseMoninObukhovLength: 0,
        HeightBetweenHoleBottomAndTankBottom: 0.02,
        MeteorologyData: {
          Temperature: 288,
          Pressure: 1,
          RelativeHumidity: 67,
          WindDirection: 45,
          AnemometerHeight: 10,
          StabilityClassification: 0,
          StabilityClass: 4,
          InverseMoninObukhovLength: 0,
          SurfaceRoughness: 0.03,
          CloudCover: 0,
          Humidity: 67,
          WindSpeed: 2,
          AmbientAirDensityInGramsPerCuCm: 1.2,
        },
      });
      this.setState({
        // windDir: 270,
        center: Object.values(process.env.LOCATION),
      });
      var point = new maptalks.Marker(Object.values(process.env.LOCATION), {
        symbol: {
          markerFile: require('./dest2.png'),
          markerWidth: 38,
          markerHeight: 40,
          markerDx: 0,
          markerDy: 0,
          markerOpacity: 1,
        },
      });
      let map = window.cjMap;
      sourcePoint = new maptalks.VectorLayer('sourcePoint', point).addTo(map);
      vectorLayers.push(sourcePoint);
    } else if (e === 3) {
      this?.form?.current?.setFieldsValue({
        Temperature: 300,
        Pressure: 1,
        RelativeHumidity: 80,
        WindDirection: 270,
        AnemometerHeight: 20,
        CloudCover: 10,
        Humidity: 68,
        WindSpeed: 2,
        AmbientAirDensityInGramsPerCuCm: 0.001293,
        matter: '氨气',
        StoragePressure: 33.817,
        StorageTemperature: 297,
        ContainerType: 5,
        ChemicalState: 4,
        IsHoleOnTank: 'false',
        PoolInitialTemp: 298,
        PoolArea: 100,
        GroundTemp: 280,
        HoleDiameter: 0.2,
        PipeDiameter: 0.2,
        DischargeCoefficient: 1,
        RelDuration: 600,
        SolidMedia: 0,
        GMTTimeDifference: 0,
        ContainerDiameter: 4,
        TankHeight: 6.5,
        PipeMaterial: 0,
        PipeRoughnessCoef: 0,
        vaporPressure: 0.037,
        ContainerLength: 10,
        TankAGL: 1,
        Projection: 0,
        StabilityClassification: 0,
        StabilityClass: 4,
        SurfaceRoughness: 0.03,
        cas: '7664-41-7',
        SpillDate: moment(new Date(), 'YYYY-MM-DD HH:mm:ss'),
        IncidentTime: moment(new Date(), 'YYYY-MM-DD HH:mm:ss').add(2, 'H'),
        Mass: 76000,
        InverseMoninObukhovLength: 0,
        HeightBetweenHoleBottomAndTankBottom: 0.02,
      });
      this.setState({
        monitor: '氨气',
        windDir: 270,
      });
    } else {
      this.form.current.resetFields();
      this?.form?.current?.setFieldsValue({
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
    }
  }

  selectMatter(value) {
    let monitorsList = this.state.monitorsList;
    let selectedMonitor = monitorsList.filter(m => {
      return m.facName === value;
    });
    this?.form?.current?.setFieldsValue({
      cas: selectedMonitor[0].cas || '',
    });
  }

  showResultWin() {
    return (
      <Draggable handle="strong">
        <div className="box no-cursor" style={{ position: 'fixed', top: 130, backgroundColor: 'rgba(42, 50, 78, 0.8)', borderRadius: '7px', right: 100, padding: '5px' }}>
          <strong className="cursor">
            <div style={{ height: '30px', borderBottom: '1px solid #bfbfbf', lineHeight: '30px', paddingLeft: '5px' }}>
              <span style={{ float: 'left', color: '#fff' }}></span>
              <Button
                onClick={() => {
                  this.setState({ showResultWin: false });
                }}
                style={{ color: '#fff', float: 'right', marginTop: '2px' }}
                type="link"
                ghost={true}
                size="small"
                shape="circle"
                icon={<CloseOutlined />}
              />
            </div>
          </strong>
          <span style={{ color: '#fff' }}>
            <p>30min后</p>
            <p>可能影响范围：2公里</p>
            <p>最高浓度：58mg/m3</p>
            <p>影响人数：约800人</p>
          </span>
        </div>
      </Draggable>
    );
  }

  render() {
    let { monitorsList, windDir, started, showTimeLine, max, min, sliderValue, startTime, currentTime, startAnimation, marks, spinLoading, showResultWin } = this.state;
    return this.state.initLoading ? (
      <SkeletonLoading />
    ) : (
      <div className={style.slab}>
        <div style={{ flex: 1, width: '100%', height: '100%', overflowY: 'scroll', overflowX: 'hidden', padding: '0px 0px 10px 20px ' }}>
          <Spin tip="模型计算中..." size="large" spinning={spinLoading} delay={500}>
            <div ref="directionArrow" style={{ position: 'fixed', display: 'none' }}>
              <NavigationIcon
                style={{
                  color: '#ffff00',
                  transform: `rotate(${windDir + 180 || 0}deg)`,
                  transition: 'transform 1s',
                }}
                fontSize="large"
              />
            </div>
            {showTimeLine ? (
              <Draggable handle=".handle">
                <div
                  ref="timeSlider"
                  className={style.container} >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-around',
                    }}>
                    <div
                      style={{
                        width: '50px',
                        height: '100%',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'rgba(42, 50, 78, 0.8)',
                      }}>
                      {startAnimation ? (
                        <PauseOutlined
                          onClick={() => {
                            this.pauseAnimation();
                          }}
                          style={{ color: '#fff', fontSize: '25px', margin: 'auto', cursor: 'pointer' }}
                        />
                      ) : (
                        <PlayCircleOutlined
                          onClick={() => {
                            this.startAnimation();
                          }}
                          style={{ color: '#fff', fontSize: '25px', margin: 'auto', cursor: 'pointer' }}
                        />
                      )}
                    </div>
                  </div>
                  <div className={style.xxx} style={{ display: 'flex', flex: 1, width: '700px', maxWidth: '700px' }}>
                    <div style={{ width: '100px', height: '50px', fontSize: '15px', paddingLeft: '10px', color: '#fff' }}>
                      <span>{currentTime}</span>
                    </div>
                    <Slider
                      className={style.antdSilder}
                      marks={marks}
                      step={null}
                      max={max}
                      min={min}
                      value={sliderValue}
                      onChange={this.handleChangeTime}
                      tipFormatter={e => {
                        let time = moment(startTime).add(Number(e), 'seconds').format('YYYY-MM-DD HH:mm:ss');
                        return time;
                      }}
                    />
                  </div>

                  <div
                    style={{
                      width: '80px',
                      height: '100%',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'rgba(42, 50, 78, 0.8)',
                    }}>
                    <CloseOutlined
                      onClick={() => {
                        this.endDiffuse();
                      }}
                      style={{ color: '#fff', fontSize: '20px', margin: 'auto', cursor: 'pointer' }}
                    />
                    <DragOutlined className="handle" style={{ color: '#fff', fontSize: '20px', margin: 'auto' }} />
                  </div>
                </div>
              </Draggable>
            ) : null}
            <div style={{ display: 'flex', flex: 1, height: '100%' }}>
              <Form ref={this.form} layout="vertical " hideRequiredMark={true} style={{ display: 'flex', flex: 1 }}>
                <div className={styles['form-content']}>
                  <Form.Item style={{ width: '100%' }}>
                    <div style={{ fontSize: '15px', color: '#00d4ff' }}>位置参数：</div>
                  </Form.Item>
                  <FormItem>
                    <span style={{ marginRight: '5px', color: '#fff' }}>经纬度（X/Y）</span>
                  </FormItem>
                  <FormItem
                    name="Longitude"
                    rules={[
                      {
                        required: true,
                        message: <span style={{ position: 'absolute', color: 'red' }}>经度不能为空</span>,
                      },
                    ]}>
                    <InputNumber
                      disabled={true}
                      size="small"
                      style={{ width: '90px' }}
                      onChange={e => {
                        this.changeLon(e);
                      }}
                    />
                  </FormItem>
                  <FormItem
                    name="Latitude"
                    rules={[
                      {
                        required: true,
                        message: <span style={{ position: 'absolute', color: 'red' }}>纬度不能为空</span>,
                      },
                    ]}>
                    <InputNumber
                      disabled={true}
                      size="small"
                      style={{ width: '90px', marginLeft: 10 }}
                      onChange={e => {
                        this.changeLat(e);
                      }}
                    />
                  </FormItem>
                  <FormItem>
                    <Button
                      disabled={started}
                      size="small"
                      style={{ width: '90px', marginLeft: '10px' }}
                      onClick={() => {
                        this.setCenterPos();
                      }}
                      block>
                      拾取坐标
                    </Button>
                  </FormItem>

                  <Form.Item style={{ width: '90%' }}>
                    <div style={{ fontSize: '15px', color: '#00d4ff' }}>气象参数：</div>
                  </Form.Item>

                  <div className={styles['form-item']}>
                    <FormItem
                      name="Temperature"
                      rules={[
                        {
                          required: true,
                          message: '气温不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>气温</div>}>
                      <Input disabled={started} addonAfter="k" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="Pressure"
                      rules={[
                        {
                          required: true,
                          message: '大气压不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>大气压</div>}>
                      <Input disabled={started} addonAfter="atm" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="RelativeHumidity"
                      rules={[
                        {
                          required: true,
                          message: '相对湿度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>相对湿度</div>}>
                      <Input disabled={started} addonAfter="%" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="WindDirection"
                      rules={[
                        {
                          required: true,
                          message: '风向不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>风向</div>}>
                      <InputNumber
                        disabled={started}
                        onChange={value => {
                          this.setState({ windDir: value });
                        }}
                        size="small"
                        min={0}
                        style={{ width: '180px' }}
                      />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="WindSpeed"
                      rules={[
                        {
                          required: true,
                          message: '风速不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>风速</div>}>
                      <Input disabled={started} addonAfter="m/s" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="AnemometerHeight"
                      rules={[
                        {
                          required: true,
                          message: '风速计高度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>风速计高度</div>}>
                      <Input disabled={started} addonAfter="m" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="CloudCover"
                      rules={[
                        {
                          required: true,
                          message: '云量不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>云量</div>}>
                      <InputNumber disabled={started} size="small" min={0} style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="Humidity"
                      rules={[
                        {
                          required: true,
                          message: '湿度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>湿度</div>}>
                      <InputNumber disabled={started} size="small" min={0} style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="AmbientAirDensityInGramsPerCuCm"
                      rules={[
                        {
                          required: true,
                          message: '空气密度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>环境空气密度</div>}>
                      <Input disabled={started} addonAfter="g/cm³" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>

                  <Form.Item style={{ width: '90%' }}>
                    <div style={{ fontSize: '15px', color: '#00d4ff' }}>模型参数：</div>
                  </Form.Item>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="matter"
                      rules={[
                        {
                          required: true,
                          message: '请选择物质',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>物质</div>}>
                      <Select
                        id="fdfasd"
                        disabled={started}
                        size="small"
                        showSearch
                        style={{ width: '180px' }}
                        onChange={value => {
                          this.selectMatter(value);
                        }}
                      >
                        {monitorsList.map(data => {
                          let name = data.facName;
                          return (
                            <Option key={name} value={name}>
                              <Tooltip placement="topLeft" title={name}>
                                {name}
                              </Tooltip>
                            </Option>
                          );
                        })}
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="StoragePressure"
                      rules={[
                        {
                          required: true,
                          message: '储存压力不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>储存压力</div>}>
                      <Input disabled={started} addonAfter="atm" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="StorageTemperature"
                      rules={[
                        {
                          required: true,
                          message: '储存温度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>储存温度</div>}>
                      <Input disabled={started} addonAfter="k" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="ChemicalState"
                      rules={[
                        {
                          required: true,
                          message: '请选择储存状态',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>物质储存状态</div>}>
                      <Select disabled={started} size="small" style={{ width: '180px' }} defaultValue={1}>
                        <Option value={1}>
                          <Tooltip placement="topLeft" title="液化气体（压缩）">
                            液化气体（压缩）
                          </Tooltip>
                        </Option>
                        <Option value={2}>
                          <Tooltip placement="topLeft" title="压缩气体">
                            压缩气体
                          </Tooltip>
                        </Option>
                        <Option value={3}>
                          <Tooltip placement="topLeft" title="液化气体（冷冻）">
                            液化气体（冷冻）
                          </Tooltip>
                        </Option>
                        <Option value={4}>
                          <Tooltip placement="topLeft" title="常温常压下的液体">
                            常温常压下的液体
                          </Tooltip>
                        </Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item2']}>
                    <FormItem
                      name="ContainerType"
                      rules={[
                        {
                          required: true,
                          message: '请选择污染源类型',
                        },
                      ]}
                      className={styles.labelContainer2}
                      label={<div style={{ color: '#fff' }}>污染源类型</div>}>
                      <Select disabled={started} size="small" defaultValue={5} style={{ width: '380px', marginLeft: '15px' }}>
                        <Option value={1}>
                          <Tooltip placement="topLeft" title="管道与一个拥有无限量化学品的排放源相连">
                            管道与一个拥有无限量化学品的排放源相连
                          </Tooltip>
                        </Option>
                        <Option value={3}>球形储罐</Option>
                        <Option value={4}>卧式储罐</Option>
                        <Option value={5}>立式储罐</Option>
                        <Option value={6}>液池</Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item2']}>
                    <FormItem
                      name="IsHoleOnTank"
                      rules={[
                        {
                          required: true,
                          message: '请选择开孔位置',
                        },
                      ]}
                      className={styles.labelContainer2}
                      label={<div style={{ color: '#fff' }}>开孔位置</div>}>
                      <Select disabled={started} size="small" defaultValue={'false'} style={{ width: '380px', marginLeft: '15px' }}>
                        <Option value={'true'}>
                          <Tooltip placement="topLeft" title="泄漏开孔在储罐上">
                            泄漏开孔在储罐上
                          </Tooltip>
                        </Option>
                        <Option value={'false'}>
                          <Tooltip placement="topLeft" title="泄漏开孔在与储罐相连的管道">
                            泄漏开孔在与储罐相连的管道
                          </Tooltip>
                        </Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="PoolInitialTemp"
                      rules={[
                        {
                          required: true,
                          message: '初始温度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>液池初始温度</div>}>
                      <Input disabled={started} addonAfter="k" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="PoolArea"
                      rules={[
                        {
                          required: true,
                          message: '液池面积不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>液池面积</div>}>
                      <Input disabled={started} addonAfter="㎡" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="GroundTemp"
                      rules={[
                        {
                          required: true,
                          message: '地面温度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>地面温度</div>}>
                      <Input disabled={started} addonAfter="k" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <FormItem
                    name="HoleDiameter"
                    rules={[
                      {
                        required: true,
                        message: '孔洞的直径不能为空',
                      },
                    ]}
                    label={<div style={{ color: '#fff' }}>泄漏孔洞直径</div>}>
                    <Input disabled={started} addonAfter="m" size="small" style={{ width: '180px' }} />
                  </FormItem>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="PipeDiameter"
                      rules={[
                        {
                          required: true,
                          message: '管道直径不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>管道直径</div>}>
                      <Input disabled={started} addonAfter="m" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="DischargeCoefficient"
                      rules={[
                        {
                          required: true,
                          message: '泄漏系数不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>泄漏系数：</div>}>
                      <InputNumber disabled={started} size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="RelDuration"
                      rules={[
                        {
                          required: true,
                          message: '持续时间不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>泄露持续时间</div>}>
                      <Input disabled={started} addonAfter="s" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="SolidMedia"
                      rules={[
                        {
                          required: true,
                          message: '请选择地面类型',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>地面类型</div>}>
                      <Select disabled={started} size="small" style={{ width: '180px' }}>
                        <Option value={0}>一般地面</Option>
                        <Option value={1}>
                          <Tooltip placement="topLeft" title="砂土地（干燥）">
                            砂土地（干燥）
                          </Tooltip>
                        </Option>
                        <Option value={2}>
                          <Tooltip placement="topLeft" title="砂土地（湿润）">
                            砂土地（湿润）
                          </Tooltip>
                        </Option>
                        <Option value={3}>森林</Option>
                        <Option value={4}>砂砾地</Option>
                        <Option value={5}>碳钢</Option>
                        <Option value={6}>水泥地</Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="GMTTimeDifference"
                      rules={[
                        {
                          required: true,
                          message: '时差不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>与世界时的时差</div>}>
                      <InputNumber disabled={started} size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="ContainerDiameter"
                      rules={[
                        {
                          required: true,
                          message: '集装箱直径不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>集装箱直径</div>}>
                      <Input disabled={started} addonAfter="m" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="TankHeight"
                      rules={[
                        {
                          required: true,
                          message: '储罐高度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>储罐高度</div>}>
                      <Input disabled={started} addonAfter="k" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="PipeMaterial"
                      rules={[
                        {
                          required: true,
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>管道材质</div>}>
                      <Select disabled={started} size="small" style={{ width: '180px' }}>
                        <Option value={0}>
                          <Tooltip placement="topLeft" title="铆结钢管">
                            铆结钢管
                          </Tooltip>
                        </Option>
                        <Option value={1}>
                          <Tooltip placement="topLeft" title="水泥管">
                            水泥管
                          </Tooltip>
                        </Option>
                        <Option value={2}>
                          <Tooltip placement="topLeft" title="木制管">
                            木制管
                          </Tooltip>
                        </Option>
                        <Option value={3}>
                          <Tooltip placement="topLeft" title="铸铁管">
                            铸铁管
                          </Tooltip>
                        </Option>
                        <Option value={4}>
                          <Tooltip placement="topLeft" title="镀锌铁管">
                            镀锌铁管
                          </Tooltip>
                        </Option>
                        <Option value={5}>
                          <Tooltip placement="topLeft" title="沥青铸铁管">
                            沥青铸铁管
                          </Tooltip>
                        </Option>
                        <Option value={6}>
                          <Tooltip placement="topLeft" title="商用钢或锻钢管">
                            商用钢或锻钢管
                          </Tooltip>
                        </Option>
                        <Option value={7}>
                          <Tooltip placement="topLeft" title="冷拔管">
                            冷拔管
                          </Tooltip>
                        </Option>
                        <Option value={8}>
                          <Tooltip placement="topLeft" title="玻璃">
                            玻璃
                          </Tooltip>
                        </Option>
                        <Option value={9}>
                          <Tooltip placement="topLeft" title="塑料(PVC,ABS,聚乙烯)">
                            塑料(PVC,ABS,聚乙烯)
                          </Tooltip>
                        </Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="PipeRoughnessCoef"
                      rules={[
                        {
                          required: true,
                          message: '管道粗糙系数不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>管道粗糙系数</div>}>
                      <InputNumber disabled={started} size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="vaporPressure"
                      rules={[
                        {
                          required: true,
                          message: '蒸汽压不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>蒸汽压</div>}>
                      <Input disabled={started} addonAfter="atm" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="ContainerLength"
                      rules={[
                        {
                          required: true,
                          message: '容器长度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>容器长度</div>}>
                      <Input disabled={started} addonAfter="m" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="TankAGL"
                      rules={[
                        {
                          required: true,
                          message: '离地高度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>泄漏离地面高度</div>}>
                      <Input disabled={started} addonAfter="atm" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="Projection"
                      rules={[
                        {
                          required: true,
                          message: '请选择坐标类型：',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>坐标类型</div>}>
                      <Select disabled={started} size="small" style={{ width: '180px' }}>
                        <Option value={0}>相对坐标</Option>
                        <Option value={1}>utm坐标</Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="StabilityClassification"
                      rules={[
                        {
                          required: true,
                          message: '请选择稳定度选项：',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>稳定度选项</div>}>
                      <Select disabled={started} size="small" style={{ width: '180px' }}>
                        <Option value={0}>
                          <Tooltip placement="topLeft" title="使用稳定度计算">
                            使用稳定度计算
                          </Tooltip>
                        </Option>
                        <Option value={1}>
                          <Tooltip placement="topLeft" title="使用莫宁-奥布霍夫长度计算">
                            使用莫宁-奥布霍夫长度计算
                          </Tooltip>
                        </Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="StabilityClass"
                      rules={[
                        {
                          required: true,
                          message: '请选择稳定度类别：',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>稳定度类别</div>}>
                      <Select disabled={started} size="small" style={{ width: '180px' }}>
                        <Option value={0}>不计算</Option>
                        <Option value={1}>A</Option>
                        <Option value={2}>B</Option>
                        <Option value={3}>C</Option>
                        <Option value={4}>D</Option>
                        <Option value={5}>D_Night</Option>
                        <Option value={6}>E</Option>
                        <Option value={7}>F</Option>
                      </Select>
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="SurfaceRoughness"
                      rules={[
                        {
                          required: true,
                          message: '表面粗糙度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>表面粗糙度</div>}>
                      <InputNumber disabled={started} size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="cas"
                      rules={[
                        {
                          required: true,
                          message: '物质CAS号不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>物质CAS号</div>}>
                      <Input disabled={started} size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="SpillDate"
                      rules={[
                        {
                          type: 'object',
                          required: true,
                          message: '请选择事故发生时间',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>事故发生时间</div>}>
                      <DatePicker disabled={started} size="small" style={{ width: '180px' }} showTime locale={locale} format="YYYY-MM-DD HH:mm:ss" />
                    </FormItem>
                  </div>
                  <FormItem label=""></FormItem>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="IncidentTime"
                      rules={[
                        {
                          type: 'object',
                          required: true,
                          message: '请选择事故时间',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>事故时间</div>}>
                      <DatePicker disabled={started} size="small" style={{ width: '180px' }} showTime locale={locale} format="YYYY-MM-DD HH:mm:ss" />
                    </FormItem>
                  </div>
                  <div className={styles['form-item']}>
                    <FormItem
                      name="Mass"
                      rules={[
                        {
                          required: true,
                          message: '化学品总质量不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>容器中储存的化学品总质量</div>}>
                      <Input disabled={started} addonAfter="kg" size="small" style={{ width: '180px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item2']}>
                    <FormItem
                      name="InverseMoninObukhovLength"
                      rules={[
                        {
                          required: true,
                          message: '莫宁-奥布霍夫长度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>莫宁-奥布霍夫长度</div>}>
                      <Input disabled={started} addonAfter="m" size="small" style={{ width: '380px' }} />
                    </FormItem>
                  </div>
                  <div className={styles['form-item2']}>
                    <FormItem
                      name="HeightBetweenHoleBottomAndTankBottom"
                      rules={[
                        {
                          required: true,
                          message: '高度不能为空',
                        },
                      ]}
                      label={<div style={{ color: '#fff' }}>泄漏孔底部距离储罐底部的高度</div>}>
                      <Input disabled={started} addonAfter="m" size="small" style={{ width: '380px' }} />
                    </FormItem>
                  </div>
                </div>
              </Form>
            </div>
          </Spin>
        </div>

        <div style={{
          height: 50, width: 450, marginLeft: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
        }}>
          <div style={{ borderBottomStyle: 'dashed', borderBottom: '1px solid rgba(0,0,0,0.1)' }}> </div>
          <div style={{ marginLeft: 20 }}>
            <span style={{ color: '#fff' }}>案例模板：</span>
            <Select
              defaultValue={1}
              disabled={started}
              size="small"
              style={{ width: '110px' }}
              onChange={e => {
                this.changeModValue(e);
              }}>
              <Option key={1} value={1}>
                手动填写
              </Option>
              <Option key={3} value={3}>
                自动填写
              </Option>
            </Select>
            {!started ? (
              <Button style={{ marginTop: 8, marginLeft: 45 }} onClick={this.check}>
                开始计算
              </Button>
            ) : (
              <Button 
                style={{ marginTop: 8, marginLeft: 45 }}
                onClick={() => {
                  this.endDiffuse();
                }}>
                结束模拟
              </Button>
            )}
            <Button disabled={started} style={{ marginLeft: 8, marginTop: 8 }} onClick={this.handleReset}>
              重置参数
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default DiffuseModel; 
