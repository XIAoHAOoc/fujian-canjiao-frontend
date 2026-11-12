import axios from '@axios';
import getConfig from 'next/config';

export const getPublicUserRoles = () => JSON.parse(window.localStorage.getItem('user'));

export const getUserListApi = async (params?: any) => {
  const { publicRuntimeConfig } = getConfig();

  return await axios.get(`${publicRuntimeConfig.authUrl}/users/list`, {
    params
  });
};
