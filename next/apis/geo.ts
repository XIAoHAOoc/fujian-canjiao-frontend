// 地理数据接口
import axios from '@axios';

export async function fetchParkList() {
  let res = await axios.get(`/parks`);
  return res;
}

export async function fetchRawLayers(collectionId) {
  let res = await axios.get(`/places/rawlayers/${collectionId}`);
  return res;
}

//获取kml文件列表
export async function fetchGeoCollections() {
  let res = await axios.get(`/places/collections`);
  return res;
}

//删除kml文件
export async function fetchDeleteCollections(collectionId) {
  let res = await axios.post(`/places/collection/delete`, { collectionId });
  return res;
}

//保存kml文件
export async function fetchSaveGeometries({
  name,
  fileName,
  data,
  parkId,
  createMode,
  collectionId
}) {
  let res = await axios.post(`/places/save`, {
    name: name || fileName,
    fileName,
    data,
    parkId,
    createMode,
    collectionId
  });
  return res;
}

export async function fetchUpdateCollectionTitle({ name, collectionId }) {
  let res = await axios.post(`/places/collection/title/update`, {
    name,
    collectionId
  });
  return res;
}

export async function fetchFeatureKinds() {
  let res = await axios.get(`/places/kinds`);
  return res;
}

//绑定kml数据
export async function fetchBindGeoKind(geoList, type) {
  let res = await axios.post(`/places/kind/bind`, {
    geoList,
    type
  });
  return res;
}

//删除kml数据
export async function fetchDeleteKmlData(geoList) {
  let res = await axios.post(`/places/collection/deleteMany`, {
    geoList
  });
  return res;
}

export async function fetchSaveGeometries2(data) {
  let res = await axios.post(`/geometries/tree`, data);
  return res;
}

// 雨水管网
export async function fetchRainPipeNetwork() {
  let res = await axios.get(`/geometries/rain`);
  return res;
}

// 获取企业Id
export async function fetchChemicalviews(id) {
  let res = await axios.get(`/company/chemicalviews/enterprise?placeId=${id}`);
  return res;
}

/**获取各类标记详情
 * 0 园区边界
 * 1 一企一档
 * 23 其它企业
 * 24 事故地点
 * 29 污染源
 * 22 风险源
 * 30 应急措施
 * 15 敏感点
 * 25 应急机构
 * 26 应急池
 * 27 公路网
 * 28 5Km范围
 **/
export async function fetchKindPlaces(kind) {
  let res = await axios.get(`/places/list?kind=${kind}`);
  return res;
}

export async function fetchCompanys() {
  let res = await axios.get(`/yjzy-company/list`);
  return res;
}

export async function submitPlaceKinds(params: any) {
  let res = await axios.post(`/place/kinds`, params);
  return res;
}

export async function fetchPlaceKinds() {
  let res = await axios.get(`/place/kinds/list`);
  return res;
}
