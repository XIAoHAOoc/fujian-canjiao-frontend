// 应急监测报告
import jaxios from '@jaxios';
// 新增事故
export const createEventApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/emergency-event/saveOrUpdateEmergencyEvent', data);
};

// 删除事故
export const deleteEventApi = async (id: string | number) => {
  return jaxios.post('/fuJianCanJiao/d-admin/emergency-event/removeByEventId', {
    eventId: id
  });
};

// 报告列表
export const getReportListApi = async (id: any) => {
  return jaxios.get('/fuJianCanJiao/d-admin/emergency-report/getEmergencyReportDTOByEventId', {
    params: {
      eventId: id
    }
  });
};

// 报告详情
export const getReportDetailsApi = async (params: any) => {
  return jaxios.get(
    '/fuJianCanJiao/d-admin/emergency-report/getEmergencyReportResponseByReportId',
    {
      params
    }
  );
};

// 保存报告
export const saveReportApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/emergency-report/saveOrUpdateEmergencyReport', data);
};

// 删除报告
export const deleteReportApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/emergency-report/removeByReportId', data);
};

// 导出报告
export const exportReportApi = async (data: any, ...other: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/emergency-report/exportExcelReport', data, ...other);
};
