/* eslint-disable no-const-assign */
/* eslint-disable react-hooks/exhaustive-deps */
import { Skeleton } from 'antd';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import './hb-echarts.module.css';
import { BarChartOutlined } from '@ant-design/icons';
import { useECharts } from '@apps/react-app/hooks';
import _ from 'lodash';

const defaultOptions = {
  xAxis: {
    type: 'category',
    data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  },
  yAxis: {
    type: 'value'
  },
  series: [
    {
      // data: [120, 200, 150, 80, 70, 110, 130, 120, 80, 20, 10, 200],
      type: 'bar'
    }
  ]
};

const Chart = ({ initialOptions, options, chartsRef = {}, updateDelay = 0 }) => {
  const ref = useRef();
  const chartRef = useECharts(ref, initialOptions);
  const chartInstance = chartRef?.current;
  useEffect(() => {
    if (options) {
      setTimeout(() => {
        chartRef.current?.setOption(options);
      }, updateDelay);
    }
  }, [options]);

  useImperativeHandle(chartsRef, () => {
    return chartInstance;
  });

  return <div className={style['Hb-echarts']} ref={ref}></div>;
};

const HbEcharts = (props) => {
  const { options, delay, updateDelay, initialLoading = true } = props;
  const [loading, setLoading] = useState(initialLoading);
  const chartsRef = useRef(null);
  useEffect(() => {
    setLoading(initialLoading);
  }, [initialLoading]);

  useEffect(() => {
    if (delay) {
      setTimeout(() => {
        setLoading(false);
      }, delay);
    }
  }, [options]);

  useEffect(() => {
    return () => {
      if (_.isEmpty(chartsRef)) return;
      chartsRef?.current?.dispose();
    };
  }, []);

  useImperativeHandle(props?.chartsRef, () => chartsRef?.current);

  return loading && options ? (
    <div className={style['echarts-skeleton']}>
      <Skeleton.Node active={true} block={true} width={500}>
        <BarChartOutlined style={{ fontSize: 40, color: '#bfbfbf' }} />
      </Skeleton.Node>
    </div>
  ) : (
    <Chart
      initialOptions={defaultOptions}
      options={options}
      updateDelay={updateDelay}
      chartsRef={chartsRef}
    />
  );
};

export default HbEcharts;
