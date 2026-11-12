// 环境应急监测数据
import jaxios from '@jaxios';
// 新增事故
export const createEventApi = async (data: any) => {
  return jaxios.post('/fuJianCanJiao/d-admin/event-detection/saveOrUpdateEvent', data);
};

// 删除事故
export const deleteEventApi = async (id: string | number) => {
  return jaxios.post('/fuJianCanJiao/d-admin/event-detection/removeDetectionEventById', {
    id
  });
};
