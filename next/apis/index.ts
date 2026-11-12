import axios from '@axios';
import getConfig from 'next/config';

/**
 *
 * @param {
 * options : {
 *      params : {
 *           ...queryString
 *      }
 * }}
 * @returns Promise
 */
//获取应用菜单数据
export const getAppMenu = async () => {
  const { publicRuntimeConfig } = getConfig();

  return await axios.get(
    `${publicRuntimeConfig.authUrl}/menus/tree?page=1&size=16&regexp=false&application=fujian-canjiao`
  );
};

//新 slab模型设置接口
//获取slab化学品列表
export async function getSlabCemicalList() {
  let res = await axios.get(`https://zs.scet.com.cn:1443/api/slab/chemicalList`);
  return res;
}

// 查看全部站点最新物质数据
export async function fetchLatest() {
  let res = await axios.get(`https://gl.scet.com.cn:1443/api/data/latest`);
  return res;
}

export async function fetchSLABModel(value) {
  let res = await axios.get(
    `https://dev.scet.com.cn/gemyujingapi/warning/getSLABModel?data=${value}`
  );
  return res;
}

export async function fetchLatestDataByAllStation() {
  let res = await axios.get(`https://gl.scet.com.cn:1443/api/data/latest`);
  return res;
} 
  
//应急预案分级分类下拉框
export async function getEmergencyPlanDropDown() {
  const res = await axios.get(`/japi/fuJianCanJiao/d-admin/emergency-plan/getDropDown`);
  return res;
}

//应急法律法规下拉框
export async function getEnvironmentalLawDropDown() {
  const res = await axios.get(`/japi/fuJianCanJiao/d-admin/environmental-law/getDropDown`);
  return res;
}

//应急视频会商历史数据下拉框
export async function getMonitoringDropDown() {
  const res = await axios.get(`/japi/fuJianCanJiao/d-admin/monitoring/getDropDown`);
  return res;
}
