// 应急资源调度

import jaxios from '@jaxios';

// 资源列表
export const getAssetsApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/emergencies-resource/getResource', data);
