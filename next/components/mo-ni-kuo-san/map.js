import Cesium from 'cesium';
import cesiumthree from './cesiumthree';

export function cleanViewer(viewer) { 
  viewer.entities.removeAll();
  viewer.dataSources.removeAll(); 
}

// 更改默认初始化显示的位置
export function flyToStartView(viewer) {
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(110, 30, 20000000.0),
    duration: 1,
  });
}

// 小虎岛
export function flyHome(viewer) {
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(113.548282, 22.830674, 20000.0),
    duration: 1,
  });
}

export function windowPositionToCartesian(viewer, position) {
  let scene = viewer.scene;
  let globe = scene.globe;
  let ray = viewer.camera.getPickRay(position);
  let cartesian = globe.pick(ray, scene);

  return (
    cartesian || viewer.camera.pickEllipsoid(position, scene.globe.ellipsoid)
  );
}

export function windowPositionToDegrees(viewer, position) {
  let degrees;
  try {
    let cartesian = windowPositionToCartesian(viewer, position);
    let cartographic = cartesianToCartographic(cartesian);

    degrees = [
      Number(Cesium.Math.toDegrees(cartographic.longitude).toFixed(6)),
      Number(Cesium.Math.toDegrees(cartographic.latitude).toFixed(6)),
      Number(cartographic.height.toFixed(2)),
    ];
  } catch (error) { }

  return degrees;
}

export function cartesianToDegrees(cartesian) {
  let cartographic = cartesianToCartographic(cartesian);

  return [
    Number(Cesium.Math.toDegrees(cartographic.longitude).toFixed(6)),
    Number(Cesium.Math.toDegrees(cartographic.latitude).toFixed(6)),
    Number(cartographic.height.toFixed(2)),
  ];
}

export function cartesianToCartographic(cartesian) {
  let ellipsoid = Cesium.Ellipsoid.WGS84;
  let cartographic = ellipsoid.cartesianToCartographic(cartesian);

  return cartographic;
}

export function cartographicToCartesian(cartographic) {
  let ellipsoid = Cesium.Ellipsoid.WGS84;
  let cartesian = ellipsoid.cartographicToCartesian(cartographic);

  return cartesian;
}

//禁止移动地球
export function enableCameraMotion(viewer, state) {
  viewer.scene.screenSpaceCameraController.enableRotate = state;
  viewer.scene.screenSpaceCameraController.enableZoom = state;
  viewer.scene.screenSpaceCameraController.enableLook = state;
  viewer.scene.screenSpaceCameraController.enableTilt = state;
  viewer.scene.screenSpaceCameraController.enableTranslate = state;
}

// 两点的角度
export function bearing(startPoint, endPoint) {
  let p1 = Cesium.Cartographic.fromDegrees(...startPoint);
  let p2 = Cesium.Cartographic.fromDegrees(...endPoint);
  return Cesium.Math.toDegrees(
    new Cesium.EllipsoidGeodesic(p1, p2).startHeading
  );
}

/*
range Radians
*/
export function circlePosition(center, rotation, length, height) {
  let ellipsoid = Cesium.Ellipsoid.WGS84;
  let theta = Cesium.Math.toRadians(0);
  let rad = Cesium.Math.randomBetween(0, 0);

  let x = Math.cos(theta);
  let y = Math.sin(theta);
  let z = 0;

  let vectorCartesian = new Cesium.Cartesian3();
  Cesium.Cartesian3.fromElements(x, y, z, vectorCartesian);

  // let a = ellipsoid.cartesianToCartographic(vectorCartesian)
  // a.height = height;
  // vectorCartesian = ellipsoid.cartographicToCartesian(a)

  //vectorCartesian = Cesium.Cartesian3.add(center, vectorCartesian, vectorCartesian);

  let p1 = ellipsoid.cartesianToCartographic(center);
  let p2 = ellipsoid.cartesianToCartographic(vectorCartesian);
  p1.height = height;
  p2.height = height;

  let geodesic = new Cesium.EllipsoidGeodesic(p1, p2);
  let result = geodesic.interpolateUsingSurfaceDistance(length);
  result.height = height;
  console.log(Cesium.Math.toDegrees(geodesic.startHeading));

  return ellipsoid.cartographicToCartesian(result);
}

export function circlePoint(position, angle, radius) {
  let radians = Cesium.Math.toRadians(angle);
  let matrix4 = new Cesium.Matrix4();
  let heading = -Cesium.Math.PI_OVER_TWO + radians;
  // console.log(11111111111111, radians, matrix4, heading);
  let pitch = 0.0;
  let roll = 0.0;
  let hpr = new Cesium.HeadingPitchRoll(heading, pitch, roll);
  matrix4 = Cesium.Transforms.headingPitchRollToFixedFrame(position, hpr);
  // 偏移米
  let offset = new Cesium.Cartesian3(radius, 0, 0);
  let finalPos = Cesium.Matrix4.multiplyByPoint(
    matrix4,
    offset,
    new Cesium.Cartesian3()
  );
  return finalPos;
}

export function centerRectangle(position, length, width) {
  let pos = Cesium.Cartesian3.fromDegrees(...position);
  let ellipsoid = Cesium.Ellipsoid.WGS84;
  let transform = Cesium.Transforms.eastNorthUpToFixedFrame(pos);

  let offset = new Cesium.Cartesian3(-length / 2, -width / 2, 0);
  let westSouth = Cesium.Matrix4.multiplyByPoint(
    transform,
    offset,
    new Cesium.Cartesian3()
  );
  offset = new Cesium.Cartesian3(length / 2, width / 2, 0);
  let eastNorth = Cesium.Matrix4.multiplyByPoint(
    transform,
    offset,
    new Cesium.Cartesian3()
  );

  westSouth = ellipsoid.cartesianToCartographic(westSouth);
  eastNorth = ellipsoid.cartesianToCartographic(eastNorth);
  console.log(
    westSouth.longitude,
    westSouth.latitude,
    eastNorth.longitude,
    eastNorth.latitude
  );

  return Cesium.Rectangle.fromRadians(
    westSouth.longitude,
    westSouth.latitude,
    eastNorth.longitude,
    eastNorth.latitude
  );
}

// 高度角
export function elevationAngle(startPoint, endPoint) {
  // let startPoint = new Cesium.Cartesian3.fromDegrees(-107, 30, 3000);
  // let endPoint = new Cesium.Cartesian3.fromDegrees(-112, 25, 1000000);

  //Obtain vector by taking difference of the end points
  let scratch = new Cesium.Cartesian3();
  let difference = Cesium.Cartesian3.subtract(startPoint, endPoint, scratch);
  console.log('Difference: ' + difference);

  //Obtain surface normal by normalizing the starting point position
  let surfaceNormal = Cesium.Cartesian3.normalize(startPoint, endPoint);
  console.log('Surface normal: ' + surfaceNormal);

  //Take the dot product of your given vector and the surface normal
  let dotProduct = Cesium.Cartesian3.dot(difference, surfaceNormal);
  console.log('Dot product: ' + dotProduct);

  //Arcos the result
  let angle = Math.acos(dotProduct);
  console.log('Angle: ' + angle);

  return angle;
}

// 获取海拔高度 最准确
export async function getAltitude(viewer, longitude, latitude) {
  let cartographics = [Cesium.Cartographic.fromDegrees(longitude, latitude)];

  let updatedPositions = await Cesium.sampleTerrainMostDetailed(
    viewer.terrainProvider,
    cartographics
  );
  // console.log(updatedPositions);
  return updatedPositions ? updatedPositions[0].height : null;
}

// 获取海拔高度
export function globeGetHeight(viewer, cartesian3) {
  const globe = viewer.scene.globe;
  const cartographic = Cesium.Cartographic.fromCartesian(cartesian3);
  const height = globe.getHeight(cartographic);
  return height;
}

export function cartesian3AddAltitude(viewer, cartesian3, addHeight) {
  const globe = viewer.scene.globe;
  const cartographic = Cesium.Cartographic.fromCartesian(cartesian3);
  console.log(cartographic);
  // const height = globe.getHeight(cartographic);
  if (cartographic.height) {
    cartographic.height = cartographic.height + addHeight;
  }else{
    cartographic.height = 0;
  }
  const result = cartographicToCartesian(cartographic);

  return result;
}

export function getVisualDistance(scene, positon) {
  let camera = scene.camera;
  let distance;
  try {
    //   let ellipsoid = Cesium.Ellipsoid.WGS84;
    let cartesian3 = Cesium.Cartesian3.fromDegrees(...positon);
    //   let cameraCartographic = ellipsoid.cartesianToCartographic(camera.positionWC);
    //  let geodesic = new Cesium.EllipsoidGeodesic();

    distance = Cesium.Cartesian3.distance(cartesian3, camera.positionWC);

    //   geodesic.setEndPoints(cartographic, camera.positionCartographic);

    // distance = Math.round(geodesic.surfaceDistance);
    // console.log(distance);
  } catch (error) {
    //console.error(error)
  }

  return distance;
}

export function getVisualDistance2(scene, positon) {
  let camera = scene.camera;
  let distance;
  try {
    let cartesian3 = new Cesium.Cartesian3(positon.x, positon.y, positon.z);
    distance = Cesium.Cartesian3.distance(cartesian3, camera.positionWC);
  } catch (error) {
    //console.error(error)
  }
  return distance;
}

//度分秒转换
export function degreeToDMS(fd) {
  //度转度分秒
  let fDegree = parseFloat(fd).toFixed(20);
  let nDegree, nMin, fSec;
  if (fDegree === 0) {
    nDegree = nMin = 0;
    fSec = 0.0;
  }
  nDegree = parseInt(fDegree); //度值
  let fMin = parseFloat(fDegree - nDegree).toFixed(20);
  nMin = parseInt(fMin * 60.0); //分值
  fSec = parseFloat((fMin * 60.0 - nMin) * 60.0).toFixed(0); //秒值

  return [Math.abs(nDegree), Math.abs(nMin), Math.abs(fSec)]; //nDegree+'°'+nMin+'’'+fSec+'”';
}

//转换经度度分秒
export function fDeE(fd) {
  let [deg, min, sec] = degreeToDMS(fd);
  return `${deg}°${min}’${sec}”${fd > 0 ? 'E' : 'W'}`;
}

//转换纬度度分秒
export function fDeN(fd) {
  let [deg, min, sec] = degreeToDMS(fd);
  return `${deg}°${min}’${sec}”${fd > 0 ? 'N' : 'S'}`;
}

//获取视角中心坐标
export function getViewCenterPoint(viewer) {
  let { canvas } = viewer.scene;
  let center = new Cesium.Cartesian2(
    canvas.clientWidth / 2,
    canvas.clientHeight / 2
  );
  let r = viewer.camera.computeViewRectangle(Cesium.Ellipsoid.WGS84);
  let ssss = Cesium.BoundingSphere.fromRectangle2D(r);

  let ray = viewer.camera.getPickRay(center);
  let intersection = Cesium.IntersectionTests.rayEllipsoid(
    ray,
    Cesium.Ellipsoid.WGS84
  );
  let point = Cesium.Ray.getPoint(ray, intersection.start.toFixed(7));
  let result2 = viewer.camera.worldToCameraCoordinatesPoint(point);
  let result11 = viewer.scene.globe.ellipsoid.cartographicToCartesian(
    viewer.scene.mapProjection.unproject(result2, new Cesium.Cartographic())
  );

  let rayScratch = new Cesium.Ray();
  rayScratch.origin = viewer.camera.positionWC;
  rayScratch.direction = viewer.camera.directionWC;
  let intersection2 = Cesium.IntersectionTests.rayEllipsoid(
    ray,
    Cesium.Ellipsoid.WGS84
  );
  let point2 = Cesium.Ray.getPoint(rayScratch, intersection2.start.toFixed(7));
  let ray2 = viewer.scene.pick(center);
  //let intersection2 = Cesium.IntersectionTests.rayEllipsoid(ray, Cesium.Ellipsoid.WGS84);
  // let point2 = Cesium.Ray.getPoint(ray2, intersection2.start);

  // console.log(result2, result11, ray2);
  return cartesianToDegrees(result11);
}

// 多边形中心点
export function centroid(positions, ellipsoid) {
  let points = Cesium.Cartesian3.fromDegreesArray([99, 41, 99, 42, 99, 45]);

  console.log(
    new Cesium.PolygonGraphics({ hierarchy: points }).hierarchy.getValue()
  );

  let center = Cesium.BoundingSphere.fromPoints(positions).center;
  ellipsoid.scaleToGeodeticSurface(center, center);
  console.log(ellipsoid.cartesianToCartographic(center));
  return center;
}

// 镜头中心点
export function getCameraFocus(terria, inWorldCoordinates, result) {
  let unprojectedScratch = new Cesium.Cartographic();
  let rayScratch = new Cesium.Ray();

  let scene = terria.scene;
  let camera = scene.camera;

  if (scene.mode == Cesium.SceneMode.MORPHING) {
    return undefined;
  }

  if (!Cesium.defined(result)) {
    result = new Cesium.Cartesian3();
  }

  // TODO bug when tracking: if entity moves the current position should be used and not only the one when starting orbiting/rotating
  // TODO bug when tracking: reset should reset to default view of tracked entity

  if (Cesium.defined(terria.trackedEntity)) {
    result = terria.trackedEntity.position.getValue(
      terria.clock.currentTime,
      result
    );
  } else {
    rayScratch.origin = camera.positionWC;
    rayScratch.direction = camera.directionWC;
    result = scene.globe.pick(rayScratch, scene, result);
  }

  if (!Cesium.defined(result)) {
    return undefined;
  }

  if (
    scene.mode == Cesium.SceneMode.SCENE2D ||
    scene.mode == Cesium.SceneMode.COLUMBUS_VIEW
  ) {
    result = camera.worldToCameraCoordinatesPoint(result, result);

    if (inWorldCoordinates) {
      result = scene.globe.ellipsoid.cartographicToCartesian(
        scene.mapProjection.unproject(result, unprojectedScratch),
        result
      );
    }
  } else {
    if (!inWorldCoordinates) {
      result = camera.worldToCameraCoordinatesPoint(result, result);
    }
  }

  return result;
}

export function zoom(viewer, zoomIn, focus, relativeAmount = 2) {
  // viewer.analytics.logEvent('navigation', 'click', 'zoomIn');
  if (zoomIn) {
    // this ensures that zooming in is the inverse of zooming out and vice versa
    // e.g. the camera position remains when zooming in and out
    relativeAmount = 1 / relativeAmount;
  }

  let isActive = true;

  if (Cesium.defined(viewer)) {
    let scene = viewer.scene;

    let sscc = scene.screenSpaceCameraController;
    // do not zoom if it is disabled
    if (!sscc.enableInputs || !sscc.enableZoom) {
      return;
    }
    // TODO
    //            if(scene.mode == Cesium.SceneMode.COLUMBUS_VIEW && !sscc.enableTranslate) {
    //                return;
    //            }

    let camera = scene.camera;
    let orientation;

    switch (scene.mode) {
      case Cesium.SceneMode.MORPHING:
        break;
      case Cesium.SceneMode.SCENE2D:
        camera.zoomIn(
          camera.positionCartographic.height * (1 - relativeAmount)
        );
        break;
      default:
        if (Cesium.defined(viewer.trackedEntity)) {
          focus = new Cesium.Cartesian3();
        } else if (!Cesium.defined(focus)) {
          focus = getCameraFocus(viewer, false);
        }

        if (!Cesium.defined(focus)) {
          // Camera direction is not pointing at the globe, so use the ellipsoid horizon point as
          // the focal point.
          let ray = new Cesium.Ray(
            camera.worldToCameraCoordinatesPoint(
              scene.globe.ellipsoid.cartographicToCartesian(
                camera.positionCartographic
              )
            ),
            camera.directionWC
          );
          focus = Cesium.IntersectionTests.grazingAltitudeLocation(
            ray,
            scene.globe.ellipsoid
          );

          orientation = {
            heading: camera.heading,
            pitch: camera.pitch,
            roll: camera.roll,
          };
        } else {
          orientation = {
            direction: camera.direction,
            up: camera.up,
          };
        }

        let direction = Cesium.Cartesian3.subtract(
          camera.position,
          focus,
          new Cesium.Cartesian3()
        );

        let movementVector = Cesium.Cartesian3.multiplyByScalar(
          direction,
          relativeAmount,
          direction
        );
        let endPosition = Cesium.Cartesian3.add(focus, movementVector, focus);

        if (
          Cesium.defined(viewer.trackedEntity) ||
          scene.mode === Cesium.SceneMode.COLUMBUS_VIEW
        ) {
          // sometimes flyTo does not work (jumps to wrong position) so just set the position without any animation
          // do not use flyTo when tracking an entity because during animatiuon the position of the entity may change
          camera.position = endPosition;
        } else {
          camera.flyTo({
            destination: endPosition,
            orientation: orientation,
            duration: 0.5,
            convert: false,
          });
        }
    }
  }

  // viewer.notifyRepaintRequired();
  isActive = false;
}

// 地图整体向左或向右移动
export function cameraTranslation(len, dir) {
  try {
    if (dir === undefined || dir === null) {
      return;
    }
    let width = window.innerWidth;
    let height = window.innerHeight;
    let centerPostion = windowPositionToCartesian(cesiumthree.viewerObj, {
      x: width / 2,
      y: height / 2,
    });

    let offsetPostion = windowPositionToCartesian(
      cesiumthree.viewerObj,
      new Cesium.Cartesian2(
        dir === 'left' ? width / 2 - len / 2 : width / 2 + len / 2,
        height / 2
      )
    );

    let vectorCartesian = new Cesium.Cartesian3();

    Cesium.Cartesian3.subtract(
      cesiumthree.viewerObj.camera.position,
      centerPostion,
      vectorCartesian
    );
    let resultPostion = Cesium.Cartesian3.add(
      offsetPostion,
      vectorCartesian,
      new Cesium.Cartesian3()
    );

    cesiumthree.viewerObj.camera.setView({
      destination: resultPostion,
      orientation: {
        direction: cesiumthree.viewerObj.camera.direction,
        up: cesiumthree.viewerObj.camera.up,
      },
    });

    // cesiumthree.viewerObj.camera.flyTo({
    //   destination: resultPostion,
    //   orientation: {
    //     direction: cesiumthree.viewerObj.camera.direction,
    //     up: cesiumthree.viewerObj.camera.up,
    //   },
    //   duration: 0.5,
    // });
  } catch (error) {
    console.error(error);
  }
}
