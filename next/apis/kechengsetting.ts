import jaxios from '@tools/requestJava';

export const getListApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/course/findCoursePage', data);

export const deleteCourseApi = async (data?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/course/deleteCourse', data);
