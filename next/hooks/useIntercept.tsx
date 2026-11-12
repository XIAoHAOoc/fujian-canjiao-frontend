import { message } from 'antd';
import { isEmpty } from 'lodash';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

// 路由拦截
export const useIntercept = (
  interceptParams: string[], // 要拦截的参数
  errorMessage: string, // 缺少参数时的提示
  redirectPath?: string, // 缺少参数时重定向地址  默认倒退一页
  errorCallback?: () => unknown // 缺少参数回调 自定义拦截逻辑
) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [params, setParams] = useState({});

  const [status, setStatus] = useState(false);

  useEffect(() => {
    const resparams = {};
    const resStatus = interceptParams?.every((item) => {
      resparams[item] = searchParams?.get(item);
      return !isEmpty(searchParams?.get(item));
    });
    if (!resStatus) {
      if (errorCallback) {
        errorCallback();
      } else {
        message.error({
          content: errorMessage,
          onClose: () => {
            redirectPath ? navigate(redirectPath) : navigate(-1);
          }
        });
      }
    }
    setStatus(resStatus);
    setParams(resparams);
  }, []);

  return {
    params,
    status
  };
};
