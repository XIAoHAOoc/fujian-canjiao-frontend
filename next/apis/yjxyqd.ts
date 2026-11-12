// 应急响应启动
import jaxios from '@jaxios';
import axios from '@axios';

// 应急响应启动
export async function getMonitoringWarning() {
  const res = await axios.get(`/scjx-monitoring-warning/list`);
  return res;
}

// 应急响应分级管理
export async function getResponseGrading() {
  const res = await axios.get(`/scjx-response-grading/list`);
  return res;
}

// 信息报告和通报管理
export async function getNotification() {
  const res = await jaxios.get(`/fuJianCanJiao/d-admin/notification-event/getNotificationEventDTO`);
  return res;
}

// 信息报告和通报管理 接收信息
export async function getNotificationInformation(id) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/notification-event/getNotificationInformationByReportId?reportId=${id}`
  );
  return res;
}

// 信息报告和通报管理 内部通知
export async function getNotificationInform(id) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/notification-event/getNotificationInformByReportId?reportId=${id}`
  );
  return res;
}

// 信息报告和通报管理 初次上报
export async function getNotificationFrist(id) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/notification-frist/getNotificationFristByFristId?reportId=${id}`
  );
  return res;
}

// 信息报告和通报管理 周边通报
export async function getNotificationNotice(id) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/notification-event/getNotificationNoticeByReportId?reportId=${id}`
  );
  return res;
}

// 信息报告和通报管理 事件续报
export async function getNotificationContinue(id) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/notification-event/getNotificationContinueByReportId?reportId=${id}`
  );
  return res;
}

// 信息报告和通报管理 事件终报
export async function getNotificationFinal(id) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/notification-event/getNotificationFinalByReportId?reportId=${id}`
  );
  return res;
}
