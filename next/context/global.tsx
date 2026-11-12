import { createContext } from 'react';
export const initState = {
  userInfo: {},
  appInfo: {
    properties: {} as any
  },
  routes: [] as any,
  map: null // 地图实例对象
};

export const reducer = (state: any, action: any): any => {
  switch (action.type) {
    case 'saveMap':
      return {
        ...state,
        map: action?.data
      };
    case 'saveUserInfo':
      return {
        ...state,
        userInfo: {
          ...action?.data,
          isStudent: action?.data?.roles?.includes('student'),
          isTeacher: action?.data?.roles?.includes('teacher') || action?.data?.isAdmin
        }
      };
    case 'saveAppInfo': {
      initState.appInfo = action?.data;
      return {
        ...state,
        appInfo: action?.data
      };
    }
    case 'saveRoutes': {
      return {
        ...state,
        routes: action?.data
      };
    }
    default:
      return {
        state,
        message: '不支持的修改类型'
      };
  }
};

export const GlobalContext = createContext(null);
