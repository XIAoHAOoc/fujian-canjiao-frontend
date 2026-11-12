import jaxios from '@jaxios';

// #region 教学课程创建
// 班级/ 课程 列表
export const getClassCourseListApi = async () => {
  return await jaxios.get('/fuJianCanJiao/d-admin/grader/getDropDown');
};

// 课程案例列表
export const getCourseEventListApi = async () => {
  return await jaxios.get('/fuJianCanJiao/d-admin/course/getCourseEvent');
};

// 新增课程
export const createCourseApi = async (data?: object) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/course/saveOrUpdateCourse', data);
};

// #endregion 教学课程创建

// #region 角色分配与组织体系
// 查询架构图的组别
export const getOrginGroupApi = async (params: any) => {
  return await jaxios.get('/fuJianCanJiao/d-admin/course/findCourseGroup', {
    params
  });
};

export const getOrginGrouppostApi = async (data: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/course/intoCourse', data);
};

// 查询组别列表
export const getGroupListApi = async (params?: any) => {
  return await jaxios.get('/fuJianCanJiao/d-admin/course/findGroupList', {
    params
  });
};

// 查询职责列表
export const getDutyListApi = async () => {
  return await jaxios.get('/fuJianCanJiao/d-admin/course/findDutyList');
};

// 保存架构图信息
export const saveOrginGroupApi = async (data: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/course/createCourseOrg', data);
};
// #endregion 角色分配与组织体系

// #region 任务管理与跟踪
// 生成报告
export const createReportApi = async (data: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/grader/findCourseGrader', data);
};

// 报告导出
export const exportReportApi = async (data: any, ...otherOptions: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/grader/excel', data, ...otherOptions);
};

// 级联选择器数据
export const getCascApi = async (data?: any) => {
  return await jaxios.post('/fuJianCanJiao/d-admin/grader/findRelation', data);
};
// #endregion 任务管理与跟踪

// #region 应急响应闭环程序
// 获取步骤内容
export const getProcessApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/course/courseProcess', data);

// 实操人员操作进度
export const getOpProcessApi = async (data: any, config?: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/course/findOpWindow', data, config);

// 查询实操人员当前题目
export const getOpTitleApi = async (data: any) =>
  await jaxios.post('/fuJianCanJiao/d-admin/course/findStudentTitle', data);
// #endregion
