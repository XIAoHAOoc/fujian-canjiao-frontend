// 视频会商
import jaxios from '@jaxios';

// 无人船 水质标准 物质列表
export const getDropDownApi = async (params?: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring/getDropDown', { params });

// 创建事件
export const createEventApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/createEvent', data);

//  物质数据
export const getmonitorApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/shipHomeContentMatter', data);

// 监测列表
export const getMonitorListApi = async (params?: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring/shipHomeContentList', { params });

// 视频列表
export const getVideosApi = async (params?: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring-video/homeVideo', { params });

// 无人船路线

export const getBoatsRouteApi = async (params?: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring/shipHomeContentGps', { params });

// 历史数据
export const getHistoryApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/findHistoryMonitoringPage', data);

// 走航分析-趋势
export const getQsApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/findStatement', data);

// 走航分析-分析报告
// 报告列表
export const getReportListApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/findShipReportList', data);
// 报告详情
export const getReportDetailsApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/findShipReport', data);
// 保存报告
export const saveReportApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/saveOrUpdateShipReport', data);
// 删除报告
export const deleteReportApi = async (data?: any) =>
  await jaxios.delete('/fuJianCanJiao/d-admin/monitoring/deleteShipReport', data);

// 结束事件
export const finishEventApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring/endEvent', data);
