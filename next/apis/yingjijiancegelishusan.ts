// 应急监测隔离疏散
// 应急疏散隔离
import axios from '@axios';

// 物质列表
export const getMattersApi = async () => await axios.get('/emergency-manual/factor');

// 获取安全距离
export const getSafetyApi = async (params?: any) =>
  await axios.get('/emergency-manual/safety/distance', {
    params
  });
