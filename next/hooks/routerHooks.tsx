import { useSearchParams } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';

// 获取所有searchParams
export const useGetSearchParams = (formatParms?: (params: any) => object) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo(() => {
    let allParams = {};
    for (const [key, value] of searchParams.entries()) {
      allParams[key] = value;
    }

    return (formatParms && formatParms(allParams)) || JSON.parse(JSON.stringify(allParams));
  }, [searchParams]);

  return params as any;
};
