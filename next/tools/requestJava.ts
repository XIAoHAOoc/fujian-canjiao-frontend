import axios from 'axios';
import { initState } from '@context/global';
import { message } from 'antd';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();
// const { ENV } = publicRuntimeConfig;
let ENV = 'production';
const instance = axios.create();
instance.interceptors.request.use(
  (config) => {
    const { appInfo } = initState;

    config.baseURL =
      ENV === 'production'
        ? appInfo?.properties?.javaApiBaseUrl
        : appInfo?.properties?.devJavaApiBaseUrl || appInfo?.properties?.javaApiBaseUrl;

    const token = localStorage.getItem(window.btoa('token'));
    config.headers['Authorization'] = 'Bearer' + token;
    return config;
  },
  (err) => {
    return Promise.reject(err);
  }
);
instance.interceptors.response.use(
  (res: any) => {
    if (res?.status >= 400 || res?.data?.statusCode >= 400) {
      if (res?.config?.meta?.msg === false) {
        return Promise.reject(res);
      }
      message?.error(res?.data?.message);
      return Promise.reject(res);
    }
    return Promise.resolve(res?.data);
  },
  (err) => {
    return err;
  }
);
export default instance;
