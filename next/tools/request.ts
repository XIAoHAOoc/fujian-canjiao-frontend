import axios from 'axios';
import { initState } from '@context/global';
import { message } from 'antd';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();

const { ENV } = publicRuntimeConfig;
const instance = axios.create();
instance.interceptors.request.use(
  (config) => {
    const { appInfo } = initState;

    config.baseURL =
      ENV === 'production'
        ? appInfo?.properties?.apiBaseUrl
        : appInfo?.properties?.devApiBaseUrl || appInfo?.properties?.apiBaseUrl;

    const token = localStorage.getItem(window.btoa('token'));
    axios.defaults.headers.common['Authorization'] =
      'Bearer ' + window.localStorage.getItem(window.btoa('token'));
    config.headers['Authorization'] = 'Bearer ' + token;
    return config;
  },
  (err) => {
    return Promise.reject(err);
  }
);
instance.interceptors.response.use(
  (res) => {
    if (res?.status >= 400 || res?.data?.statusCode >= 400) {
      message?.error(res?.data?.data);
      return Promise.reject(res);
    }
    return res?.data;
  },
  (err) => {
    return err;
  }
);

export default instance;
