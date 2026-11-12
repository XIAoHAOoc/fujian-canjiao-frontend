// 事件报告
import jaxios from '@jaxios';

// 新增事故
export const saveSgApi = async (data?: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/event-report/saveOrUpdateEventReport', data);
};

// 添加事故类型
export const saveEventTypeApi = async (data?: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/event-accessory/customizationType', data);
};

// 添加事故特征
export const saveEventFeatureApi = async (data?: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/event-accessory/customizationFeatures', data);
};

// 删除事件
export const deleteEventApi = async (id: string | number) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/event-report/deleteById', {
    id
  });
};

// 新增报告的报告类型列表
export const getReportTypesApi = async () => {
  return await jaxios.get('/fuJianCanJiao/d-admin/event-report/findTypeList');
};

// 保存报告
export const saveReportApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/event-report/saveOrUpReport', data);
};

// 查询事件报告
export const getReportApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/event-report/findReport', data);
};

// 删除事件报告
export const deleteReportApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/event-report/deleteReport', data);
};
