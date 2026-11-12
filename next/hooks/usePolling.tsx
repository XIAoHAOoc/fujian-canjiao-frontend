import { useEffect, useRef } from 'react';

const isTimer = (obj: any) => {
  return Object.prototype.toString.call(obj) === '[object Timer]';
};
const usePolling = ({ fun, funParams, times = 2000, watchOptions = [], beforeRun }: any) => {
  const ref = useRef(null);
  useEffect(() => {
    const isTimeout = isTimer(ref?.current);

    if (isTimeout) {
      clearInterval(ref?.current);
    }

    beforeRun && beforeRun({ watchOptions, funParams, times });

    const timer = setInterval(() => {
      requestAnimationFrame(() => {
        fun(funParams);
      });
    }, times);
    ref.current = timer;
    return () => {
      clearTimeout(ref?.current);
      ref.current = null;
    };
  }, [...watchOptions]);
};
export default usePolling;
