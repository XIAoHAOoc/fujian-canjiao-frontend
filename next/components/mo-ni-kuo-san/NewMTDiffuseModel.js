import React, { Fragment } from 'react';
import style from './NewMTDiffuseModel.module.css';
import StepOne from './stepOne';
import StepTow from './stepTow';
import StepThree from './stepThree';
import StepThreeByPipe from './stepThreeByPipe';
import StepThreeByLiquid from './stepThreeByLiquid';
import StepFour from './stepFour';
import StepFourByLiquid from './stepFourByLiquid';
import StepFive from './stepFive';
import StepFiveByLiquid from './stepFiveByLiquid';
import StepSix from './stepSix';
import StepSeven from './stepSeven';
import Draggable from 'react-draggable';
import { Select, Slider, Spin } from 'antd';
import { CloseOutlined, DragOutlined, PauseOutlined, PlayCircleOutlined } from '@ant-design/icons';
import * as maptalks from 'maptalks';
import TWEEN from '@tweenjs/tween.js';
import cesiumthree from './cesiumthree';
import { convertUtmToLatLng, toUTM } from './UTMConvert';
import { circleCenter } from './utility';
import { circlePoint } from './map';
import { cursor } from './viewer';
import Cesium from 'cesium';
import moment from 'moment';
import { fetchSLABModel } from '@api/index';
// import { fetchNewSitesStations } from '@api/index';
import styles from './DiffuseSlider.module.css';

const { Option } = Select;
var polygonLayer = null;
var vectorLayers = [];
var primitives = null;
var loopInterval = null;
var tweenGroup = [];
var smokeTweenGroup = [];
let redPositions = [];
let orangePositions = [];
let greenPositions = [];
let index = 0;
let redPolygon = null;
let orangePolygon = null;
let greenPolygon = null;
let directionArrow = null;
var groupA = new TWEEN.Group();
var smokeBillboards = null;
class NewMTDiffuseModel extends React.Component {
  constructor(props) {
    super(props);
    this.StepOne = React.createRef();
  }
  state = {
    stepsIndex: 0, // 步骤
    form: {},
    typeLoading: false,
    soureType: '储罐', //储罐，管道，液池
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

  async componentDidMount() {
    this.setState({
      startTime: moment().format('YYYY-MM-DD HH:mm:ss')
    });
  }

  componentWillReceiveProps(nextProps) {
    if (
      this.props.weather.windDirection != nextProps.weather.windDirection ||
      this.props.weather.weatherWindir != nextProps.weather.weatherWindir
    ) {
      this.props = nextProps;
    }
  }

  componentWillUnmount() {}

  // 上一步
  previous() {
    this.setState({
      stepsIndex: this.state.stepsIndex - 1
    });
  }

  // 下一步
  next() {
    let num = this.state.soureType == '液池' ? 4 : 7;
    if (this.state.stepsIndex < num) {
      this.setState({
        stepsIndex: this.state.stepsIndex + 1
      });
    }
  }

  //切换污染源类型，显示不同的弹框内容
  switchSourceType(value) {
    this.setState({ soureType: value });
  }

  setForm(form) {
    this.setState(
      {
        form: { ...this.state.form, ...form }
      },
      () => {
        console.log(this.state.form);
      }
    );
  }

  //调用模型的方法
  getSlabList() {
    this.check();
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
          scaleByDistance: new Cesium.NearFarScalar(0, 2.0, 30000, 0.01)
        }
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
      sliderValue: 0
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
    let value = this.state.form;
    let { WindDirection, weatherWindir } = this.props.weather;
    let dir = 0;
    if (value) {
      if (weatherWindir == -1) {
        if (WindDirection) {
          dir = WindDirection;
        } else {
          dir = value.WindDirection;
        }
      } else {
        // let res = await fetchNewSitesStations({ stId: weatherWindir, devType: 3 });
        // res.data.map(item => {
        //   if (item.type == 'wd') {
        //     dir = item.value || 0;
        //   }
        // });
      }

      let meteorologyData = {
        Temperature: value.Temperature,
        Pressure: value.Pressure,
        RelativeHumidity: value.RelativeHumidity,
        WindDirection: dir,
        AnemometerHeight: value.AnemometerHeight,
        StabilityClassification: value.StabilityClassification,
        StabilityClass: value.StabilityClass,
        InverseMoninObukhovLength: value.InverseMoninObukhovLength,
        SurfaceRoughness: value.SurfaceRoughness,
        CloudCover: value.CloudCover,
        Humidity: value.Humidity,
        WindSpeed: value.WindSpeed,
        AmbientAirDensityInGramsPerCuCm: value.AmbientAirDensityInGramsPerCuCm
      };
      value.MeteorologyData = meteorologyData;
      value.SpillDate = moment(value.SpillDate).format('YYYY-MM-DD HH:mm:ss');
      value.GMTTimeDifference = parseInt(value.GMTTimeDifference);
      value.IncidentTime = moment(value.IncidentTime).format('YYYY-MM-DD HH:mm:ss');
      this.startDiffuse(value);
    }
  };

  //烟雾动画效果
  createBillboard() {
    let { windDir, center } = this.state;
    let cenEnd = circleCenter(...center, windDir, 1000);
    let startDegrees = center;
    let endDegrees = [cenEnd.lon, cenEnd.lat];
    let viewer = cesiumthree.viewerObj;
    animate();
    // endDegrees = circleCenter(endDegrees[0], endDegrees[1], (45 + 180), 100);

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
        position: Cesium.Cartesian3.fromRadians(
          positionCarto.longitude,
          positionCarto.latitude,
          startPos.height
        ),
        scaleByDistance: new Cesium.NearFarScalar(3000, 1, 10000, 0),
        image: require('./smoke02.png'),
        color: Cesium.Color.WHITE.withAlpha(0),
        height: 100,
        width: 50
      });
    }

    smokeBillboards._billboards.forEach((billboard) => {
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
          windDir
        },
        groupA
      )
        .to(
          {
            distance: range,
            height: toHeight,
            alpha: 0,
            scale: 1.5,
            windDir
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
    let center = this.StepOne.current.state.center;
    let marks = this.state.marks;
    this.setState({
      started: true,
      spinLoading: true
    });
    let windD = this.state.windDir;
    value = {
      Longitude: center[0],
      Latitude: center[1],
      Temperature: 300,
      Pressure: 1,
      RelativeHumidity: 80,
      WindDirection: value?.MeteorologyData?.WindDirection,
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
        WindDirection: value?.MeteorologyData?.WindDirection,
        AnemometerHeight: 10,
        StabilityClassification: 0,
        StabilityClass: 4,
        InverseMoninObukhovLength: 0,
        SurfaceRoughness: 0.03,
        CloudCover: 0,
        Humidity: 0,
        WindSpeed: 2,
        AmbientAirDensityInGramsPerCuCm: 0
      }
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
        let center = this.StepOne.current.state.center;
        let cen = toUTM(center[1], center[0], 10);
        let easting = cen.Easting;
        let northing = cen.Northing;
        let zoneLetter = cen.ZoneLetter;
        let zoneNumber = cen.ZoneNumber;
        let high = o[i]._highLocPoints.map((p) => {
          let coord = convertUtmToLatLng(p.X + easting, p.Y + northing, zoneNumber, zoneLetter);
          return [coord.lng - 0.0009, coord.lat - 0.0003];
        });
        let middle = o[i]._middleLocPoints.map((p) => {
          let coord = convertUtmToLatLng(p.X + easting, p.Y + northing, zoneNumber, zoneLetter);
          return [coord.lng - 0.0009, coord.lat - 0.0003];
        });
        let low = o[i]._lowLocPoints.map((p) => {
          let coord = convertUtmToLatLng(p.X + easting, p.Y + northing, zoneNumber, zoneLetter);
          return [coord.lng - 0.0009, coord.lat - 0.0003];
        });
        let obj = {
          highLocPoints: high,
          lowLocPoints: low,
          middleLocPoints: middle,
          safeDistances: o[i]._safeDistances,
          timeStep: Number(ts)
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
      spinLoading: false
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
        polygonOpacity: 0.6
      },
      zIndex: 3
    }).addTo(polygonLayer);
    orangePolygon = new maptalks.Polygon([[]], {
      visible: true,
      cursor: 'pointer',
      symbol: {
        lineColor: '#34495e',
        lineWidth: 0,
        polygonFill: '#ffc000',
        polygonOpacity: 0.6
      },
      zIndex: 2
    }).addTo(polygonLayer);
    greenPolygon = new maptalks.Polygon([[]], {
      visible: true,
      cursor: 'pointer',
      symbol: {
        lineColor: '#34495e',
        lineWidth: 0,
        polygonFill: '#00b050',
        polygonOpacity: 0.6
      },
      zIndex: 1
    }).addTo(polygonLayer);
  }

  addSeconds(time, seconds) {
    return Cesium.JulianDate.addSeconds(time, seconds, new Cesium.JulianDate());
  }

  startAnimation(data) {
    this.setState({
      startAnimation: true
    });
    let { dataArr, startTime, showResultWin } = this.state;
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
        let time = moment(startTime)
          .add(Number(data[index].timeStep), 'seconds')
          .format('YYYY-MM-DD HH:mm:ss');
        this.setState({
          sliderValue: data[index].timeStep,
          currentTime: time
        });
        index++;
      } else {
        if (!showResultWin) {
          this.setState({
            showResultWin: true
          });
        }
        index = 0;
      }
    }, 1000);
  }

  pauseAnimation() {
    this.setState({
      startAnimation: false
    });
    if (loopInterval) {
      clearInterval(loopInterval);
    }
  }

  handler1 = (msg) => {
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
      color: new Cesium.Color(255, 0, 0, 1)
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
      // .yoyo(true)
      .onComplete(function () {})
      .start();
    animate();
    tweenGroup.push(tween);
  }

  async getAltitude(longitude, latitude) {
    let viewer = cesiumthree.viewerObj;
    let cartographics = [Cesium.Cartographic.fromDegrees(longitude, latitude)];
    let updatedPositions = await Cesium.sampleTerrainMostDetailed(
      viewer.terrainProvider,
      cartographics
    );
    return updatedPositions ? updatedPositions[0].height : null;
  }
  async changeLon(value) {
    let center = this.StepOne.current.state.center;
    let cen = center;
    if (cen && cen[1] !== '') {
      cen[0] = value;
      cen[2] = 0;
    } else {
      cen = [value, '', ''];
    }
    this.setState({
      center: cen
    });
    if (value !== '') {
      this.addOrMoveDirectionArrow(cen);
    }
  }
  async changeLat(value) {
    let center = this.StepOne.current.state.center;
    let cen = center;
    if (cen && cen[0] !== '') {
      cen[1] = value;
      cen[2] = 0;
    } else {
      cen = ['', value, ''];
    }
    this.setState({
      center: cen
    });
    if (value !== '') {
      this.addOrMoveDirectionArrow(cen);
    }
  }

  handleReset = () => {
    this.clearAll();
  };

  endDiffuse() {
    this.clearAll();
    this.setState({
      form: {
        Longitude: '',
        Latitude: ''
      }
    });
  }

  handleChangeTime = (e) => {
    let { startTime, startAnimation } = this.state;
    if (startAnimation) {
      this.setState({
        startAnimation: false
      });
    }
    if (loopInterval) {
      clearInterval(loopInterval);
    }
    let time = moment(startTime).add(Number(e), 'seconds').format('YYYY-MM-DD HH:mm:ss');
    this.setState({
      sliderValue: e,
      currentTime: time
    });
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

  changeModValue() {
    this.setState({
      monitor: '氨气',
      windDir: 270,
      form: {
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
        HeightBetweenHoleBottomAndTankBottom: 0.02
      }
    });
  }

  selectMatter(value) {
    let monitorsList = this.state.monitorsList;
    let selectedMonitor = monitorsList.filter((m) => {
      return m.facName === value;
    });
    this.setState({
      form: {
        cas: selectedMonitor[0].cas || ''
      }
    });
  }

  render() {
    const {
      stepsIndex,
      soureType,
      typeLoading,
      showTimeLine,
      max,
      min,
      sliderValue,
      startTime,
      currentTime,
      startAnimation,
      marks,
      spinLoading
    } = this.state;
    return (
      <div className={style['container']}>
        <Spin
          className={styles['antdSpin']}
          tip="模型计算中..."
          size="large"
          spinning={spinLoading}
          delay={500}
        >
          <div className={style['title']}>源强计算向导</div>
          <div className={style['content']}>
            <div className={style['steps']}>
              <div className={style['state']}>{stepsIndex + 1}</div>
              <div className={style['line']}></div>
              <div className={style['arrow']}></div>
            </div>
            {showTimeLine ? (
              <Draggable handle=".handle">
                <div ref="timeSlider" className={styles.container}>
                  <div
                    style={{
                      // width: '400px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-around'
                    }}
                  >
                    <div
                      style={{
                        width: '50px',
                        height: '100%',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'rgba(42, 50, 78, 0.8)'
                      }}
                    >
                      {startAnimation ? (
                        <PauseOutlined
                          onClick={() => {
                            this.pauseAnimation();
                          }}
                          style={{
                            color: '#fff',
                            fontSize: '25px',
                            margin: 'auto',
                            cursor: 'pointer'
                          }}
                        />
                      ) : (
                        <PlayCircleOutlined
                          onClick={() => {
                            this.startAnimation();
                          }}
                          style={{
                            color: '#fff',
                            fontSize: '25px',
                            margin: 'auto',
                            cursor: 'pointer'
                          }}
                        />
                      )}
                    </div>
                  </div>
                  <div
                    className={styles.xxx}
                    style={{ display: 'flex', flex: 1, width: '700px', maxWidth: '700px' }}
                  >
                    <div
                      style={{
                        width: '100px',
                        height: '50px',
                        fontSize: '15px',
                        paddingLeft: '10px',
                        color: '#fff'
                      }}
                    >
                      <span>{currentTime}</span>
                    </div>
                    <Slider
                      className={styles.antdSilder}
                      marks={marks}
                      step={null}
                      max={max}
                      min={min}
                      value={sliderValue}
                      onChange={this.handleChangeTime}
                      tipFormatter={(e) => {
                        let time = moment(startTime)
                          .add(Number(e), 'seconds')
                          .format('YYYY-MM-DD HH:mm:ss');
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
                      background: 'rgba(42, 50, 78, 0.8)'
                    }}
                  >
                    <CloseOutlined
                      onClick={() => {
                        this.endDiffuse();
                      }}
                      style={{ color: '#fff', fontSize: '20px', margin: 'auto', cursor: 'pointer' }}
                    />
                    <DragOutlined
                      className="handle"
                      style={{ color: '#fff', fontSize: '20px', margin: 'auto' }}
                    />
                  </div>
                </div>
              </Draggable>
            ) : null}
            <StepOne
              ref={this.StepOne}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepTow
              switchSourceType={this.switchSourceType.bind(this)}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepThree
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepThreeByPipe
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepThreeByLiquid
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepFour
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepFourByLiquid
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
              getSlabList={this.getSlabList.bind(this)}
            />
            <StepFive
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            {/* <StepFiveByLiquid soureType={soureType} data={this.props} stepsIndex={stepsIndex} previous={this.previous.bind(this)} next={this.next.bind(this)} setForm={this.setForm.bind(this)} /> */}
            <StepSix
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
            />
            <StepSeven
              typeLoading={typeLoading}
              soureType={soureType}
              data={this.props}
              stepsIndex={stepsIndex}
              previous={this.previous.bind(this)}
              next={this.next.bind(this)}
              setForm={this.setForm.bind(this)}
              getSlabList={this.getSlabList.bind(this)}
            />
            {/* <StepEight soureType={soureType} data={this.props} stepsIndex={stepsIndex} previous={this.previous.bind(this)} next={this.next.bind(this)} setForm={this.setForm.bind(this)} getSlabList={this.getSlabList.bind(this)} /> */}
          </div>
        </Spin>
      </div>
    );
  }
}

export default NewMTDiffuseModel;
