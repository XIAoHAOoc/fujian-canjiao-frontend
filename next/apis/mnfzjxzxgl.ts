// 模拟仿真教学中心管理
import jaxios from '@jaxios';

// 新增事故
export const saveAlApi = async (data?: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/scene-settings/saveOrUpdateCourseEvent', data);
};

// 删除事故
export const deleteAlApi = async (id?: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/scene-settings/deleteCourseEvent', {
    id
  });
};

// 查题目和答案
export const getTopicAnswerApi = async (data: any) =>
  jaxios.post('/fuJianCanJiao/d-admin/scene-settings/homeContent', data);

// 保存题目和答案
export const saveTopicAnswerApi = async (data: any) =>
  jaxios.post('/fuJianCanJiao/d-admin/scene-settings/saveOrUpTitleAndAnswers', data);
