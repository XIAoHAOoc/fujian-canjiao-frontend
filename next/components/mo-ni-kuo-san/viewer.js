import Cesium from 'cesium';
import cesiumthree from './cesiumthree';

// 飞入主场景
export function flyHome(viewer) {
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(94.990915, 36.363442, 17000.0),
    duration: 3,
  });

}

// 改变鼠标样式
export function cursor(viewer, cursor) {
  viewer.container.style.cursor = cursor;
}

// 切换ArcGis在线地图
export function toggleArcGisMap() {
  let layers = this.viewer.scene.imageryLayers;

  if (this.imageryProvider) {
    layers.remove(this.imageryProvider);
    this.imageryProvider = undefined;
  } else {
    this.imageryProvider = layers.addImageryProvider(
      new Cesium.ArcGisMapServerImageryProvider({
        url:
          'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
      })
    );
  }
}
