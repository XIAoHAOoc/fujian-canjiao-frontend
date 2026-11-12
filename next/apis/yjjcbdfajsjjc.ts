// 应急监测布点方案及数据集成

import jaxios from '@jaxios';

// #region 应急监测布点方案
// 事故类型和特征列表
export const getAccidentTypeAndFeatureApi = async () => {
  return await jaxios.get('/fuJianCanJiao/d-admin/event-accessory/findHomeDropDown');
};

// 新增事故
export const createEventApi = async (data: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdateEvent', data);
};
// 删除事故
export const deleteEventApi = async (id: string | number) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/deleteById', {
    id
  });
};
// #endregion 应急监测布点方案

// #region 点位布设
// 查询点位
export const getPointsApi = async (params: any) => {
  return await jaxios.get('/fuJianCanJiao/d-admin/monitoring-dots/findDots', {
    params
  });
};

// 保存点位
export const savePointsApi = async (data: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdateDot', data);
};

// 删除点位
export const deletePointApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/removeById', data);

// 气象参数
export const saveMeteorolApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdateParameter', data);

// 保存测距
export const saveMeasureApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdateLine', data);

// 删除测距
export const deleteMeasureApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/deleteLine', data);

// #endregion 点位布设

// #region 监测频次
// 查询监测频次
export const getMonitorFrequencyApi = async (params: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring-dots/getFrequencyById', { params });

// 保存监测频次
export const saveMonitorFrequencyApi = async (data: any) =>
  await jaxios.post(
    '/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdateMonitoringDotsFrequency',
    data
  );
//  #endregion

//  #region 监测项目
//  监测调查项
export const getMoitorSurveyApi = async () =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/findMonitoringDotsSurvey');

// 污染物质列表
export const getPollutantApi = async () =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-substances/findSubstances');

// 查询监测项目
export const getMoitorProjectApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/findItems', data);

// 保存监测项目
export const saveMoitorProjectApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdateItems', data);

// #region 监测方法

// 监测方法列表
export const getMoitorMethodsApi = async (params: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring-dots/findItemsWay', {
    params
  });

// 保存监测方法
export const saveMoitorMethodsApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/updateItemsWay', data);

// 根据监测项目查询监测方法
export const getMoitorMethodsByProjectApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/findWay', data);

// 自定义监测方法
export const saveMoitorMethodsByProjectApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/addWay', data);

// #endregion

// #region 监测方案
export const getMoitorOptionApi = async (params: any) =>
  await jaxios.get('/fuJianCanJiao/d-admin/monitoring-dots/findMonitoringDotsPrograms', {
    params
  });

export const saveMoitorOptionApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/monitoring-dots/saveOrUpdatePrograms', data);
// #endregion
