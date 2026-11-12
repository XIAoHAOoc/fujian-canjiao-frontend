import Cesium from 'cesium';
import cesiumthree from './cesiumthree';
import {
  point,
  circle,
  lineArc,
  lineString,
  bezierSpline,
  destination
} from '@turf/turf';


//用于比较两个时间点，若两个时间点一致时返回true
export function isEqualsTime(currentTime, nextTime) {
  return Cesium.JulianDate.equals(currentTime, nextTime);
}
//用于设定时间，为time添加seconds秒
export function addSeconds(time, seconds) {
  return Cesium.JulianDate.addSeconds(time, seconds, new Cesium.JulianDate());
}

//当前时间(left)大于等于设定时间(right)，返回true
export function greaterTime(currentTime, setTime) {
  // let setTime = Cesium.JulianDate.fromIso8601(setTimeString);
  let equ = Cesium.JulianDate.greaterThanOrEquals(currentTime, setTime);
  return equ;
}

//当前时间(left)小于于等于设定时间(right)，返回true
export function lessTime(currentTime, setTime) {
  // let setTime = Cesium.JulianDate.fromIso8601(setTimeString);
  let equ = Cesium.JulianDate.lessThanOrEquals(currentTime, setTime);
  return equ;
}

//根据点坐标和风向以及距离，得到该点在此方向和距离的另一个点
export function circleCenter(lon, lat, direction, distance) {
  direction = direction + 180;
  let radians = Cesium.Math.toRadians(direction);
  let dx = distance * Math.sin(radians);
  let dy = distance * Math.cos(radians);
  let delta_longitude = dx / (111320 * Math.cos(lat));
  let delta_latitude = dy / 110540;
  let longitude = lon + delta_longitude;
  let latitude = lat + delta_latitude;
  let pos = {
    lon: longitude,
    lat: latitude,
    direction: direction
  };
  return pos;
}

//根据点坐标和风向以及距离，得到该点在此方向和距离的另一个点 (Turf)
export function circleCenterByTurf(lon, lat, direction, distance) {
  let p = point([Number(lon), Number(lat)]);
  let des = destination(p, distance / 1000, (direction - 90));
  let coord = des.geometry.coordinates;
  return coord;
}

//返回两个点的中间位置
export function findMidPosOfTwoPoints(lon1, lat1, lon2, lat2) {
  let startCartographic = Cesium.Cartographic.fromDegrees(lon1, lat1);
  let endCartographic = Cesium.Cartographic.fromDegrees(lon2, lat2);
  let geodesic = new Cesium.EllipsoidGeodesic();
  let scratch = new Cesium.Cartographic();
  geodesic.setEndPoints(startCartographic, endCartographic);
  //中间点坐标
  let midpointCartographic = geodesic.interpolateUsingFraction(0.5, scratch);
  let midPointPos = Cesium.Cartesian3.fromRadians(
    midpointCartographic.longitude,
    midpointCartographic.latitude
  );
  let lon = (180 / Math.PI) * midpointCartographic.longitude;
  let lat = (180 / Math.PI) * midpointCartographic.latitude;
  return {
    lon: lon,
    lat: lat,
  };
}


//垂直线
export function drawVerticalLine(lon, lat, height, color, sampled) {
  if (!color) {
    color = Cesium.Color.WHITE.withAlpha(0.7);
  }
  if (sampled) {
    color = new Cesium.ColorMaterialProperty(sampled);
  }
  var verticalLine = new Cesium.Entity({
    name: '',
    polyline: {
      positions: Cesium.Cartesian3.fromDegreesArrayHeights([lon, lat, 0,
        lon, lat, height
      ]),
      width: 0.1,
      material: color,
    }
  });
  return verticalLine;
}

//自定义Label标签
export function addCustomerLabel(lon, lat, height, text, scale, color, sample) {
  let font = 'bold 28px san-serif';
  let canvasWidth = textWidth(text, font);
  let canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = 60;
  let context = canvas.getContext('2d');
  context.font = font;
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, 0, canvas.height / 2);
  let sss = new Cesium.Entity({
    name: 'bbb',
    position: Cesium.Cartesian3.fromDegrees(lon, lat, height),
    billboard: {
      image: canvas,
      scale: scale,
      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(
        0,
        1000000.0
      ),
      eyeOffset: new Cesium.ConstantProperty(new Cesium.Cartesian3(0, 0, -100)),
      scaleByDistance: new Cesium.NearFarScalar(0, 2, 15000, 0.1)
    },
  });
  if (sample) {
    sss.billboard.color = sample;
  }
  return sss;
}
//Canvas字体的大小
function textWidth(inputText, font) {
  let canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  ctx.font = font;

  let width = ctx.measureText(inputText).width; // TextMetrics object

  return width;
}

export function sampleColor(startTime, stopTime, color, showTime, disappearTime, alpha, showDur, disappearDur){
  let sample = new Cesium.SampledProperty(Cesium.Color);
  sample.addSample(startTime, Cesium.Color.fromAlpha(color, 0.01));
  sample.addSample(addSeconds(showTime, showDur), Cesium.Color.fromAlpha(color, 0.01));
  sample.addSample(showTime, Cesium.Color.fromAlpha(color, alpha));
  if(disappearTime){
   sample.addSample(addSeconds(disappearTime, disappearDur), Cesium.Color.fromAlpha(color, alpha));
   sample.addSample(disappearTime, Cesium.Color.fromAlpha(color, 0.01));
   sample.addSample(stopTime, Cesium.Color.fromAlpha(color, 0.01));
  }else{
    sample.addSample(stopTime, Cesium.Color.fromAlpha(color, 1));
  }
  return sample;
}

