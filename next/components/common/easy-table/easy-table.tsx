import style from './index.module.css';

/* 

columns : [
  {
    
    emptyText: ReactNode | String | Number, // 数据为空时显示的内容 默认为 "-"
    dataType:  String,  // 数据类型 可选： "Date" 
    timeFomat  String,  // 时间格式  当dataType="Date"时生效
  }
]

@params 
  -- 表格配置项 参考antd 配置项 不填则使用默认项; 配置项将进行深合并
     传入配置的功能将会替换掉custom 对应的功能
  tableOptions: Object, 

  -- 列表数据请求前后触发
  interruptRequest: ({  status,message , details}) => {

  }
  -- 列表数据请求完成后触发
  afterRequestList: ({status,data}): Promise=> {

  }
  -- axios配置项 参考axios官方文档, 可以全局配置，或者分开配置 默认 { method :'get'} ,当method为post时, requestParmas对应参数会传入axiosConfig.data中
  axiosConfig : Object<axiosConfig> || {
    list : Object<axiosConfig> ,
    columns : Object<axiosConfig>
  }  
   
  
  -- 自定义配置项
  custom : {  
    url : {
      list: 'string',  // 请求数据地址
      columns: 'string',  // 请求表头地址，
    },
    -- 插入从入表头前回调,可在此格式化表头
    dataFormat: (data) => {  
        return {
          list: Array,
          total : number
        } 
      } ,
    -- 插入数据前回调,可在此格式化数据
    columnsFormat: (columns) => {
      return Array<antd.columns>
    },

    


    -- 请求参数 当请求参数发生改变，内部将进行深对比，当list || columns 其中有一个值发生改变时,表格将重新请求第一页的数据,此时分页参数取决于分页器
    requestParams: { 
      list: Object,  // 表格数据请求参数 
      columns: Object //  表头数据请求参数
    },

    -- 使用默认分页逻辑 默认false 值为true时 
        将在请求list数据时加上 
        {page,size} 参数 默认 {page: 1, size: 10}; 
        
        默认分页参数值可以设置 
        tableOpitons.pagination.defaultPageSize
        tableOpitons.pagination.defaultCurrent;

    pagination : Boolean, 

    -- 分页器发生变化：包括页码和每页显示条数时自动请求对应页数据，此时也会带上requestParams.list
    pageinationKeys: { // 设置分页参数的key 
      page: string,  // 页  默认 "page"
      size: string,  // 每页条数  默认"size"
    }.

    -- 表格发生改变回调  如果tableOptions中设置了onChange，此配置项将失效，自带的分页逻辑也失效
    onChange: (pagination, filters, sorter, extra: { currentDataSource: [], action: paginate | sort | filter }) => {

    },
    request: boolean, // 是否使用默认请求数据 默认false
    emptyDesc: string, // 空数据时显示的文本 不是表格内部的Empty组件文本
  },

  -- Ref对象
  tableRef : ref,  //  ref 对象 返回实例方法 {
    reloadList, // 重新加载数据

  },
  -- 数据轮询
  polling : {
    list : boolean || Number,     // 轮询list 默认false ,为true时 默认间隔10000ms (10s) ,为数字时 将作为间隔时间 单位ms
    columns:  boolean || Number,  // 轮询columns
  },
  -- 无限循环滚动  
  cyclicRolling : {
    run: boolean , //  default : false
    mode: string , // "scroll" or "transform"  default: "scroll"
    speed: number , // defalut: 2000   
  } , 

  


*/

import { Empty, Spin, Table, TableProps, message } from 'antd';
import dayjs from 'dayjs';
import axios from '@jaxios';
import _ from 'lodash';
import { nanoid } from 'nanoid';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';

export const EasyTable = (props) => {
  const defaultAxiosConfig = {
    method: 'get'
  };
  const [pageLoading, setpageLoading] = useState(true);
  const [loading, setLoading] = useState(true);

  const [searchParams, setSearchParams] = useState({
    list: null,
    columns: null
  });
  const [requestUrl, setRequestUrl] = useState({
    list: '',
    columns: ''
  });
  const [polling, setPolling] = useState({
    list: false,
    columns: false
  });
  const pollingRef = useRef(polling);
  const deepDiff = (pre, current) => {
    const preListParams = pre?.list;
    const preColumnsParams = pre?.columns;

    const currentListParams = current?.list;
    const currentColumnsParams = current?.columns;

    let listParamsHasChange;
    let columnParamsHasChange;

    if (!_.isEmpty(preListParams) && !_.isEmpty(currentListParams)) {
      listParamsHasChange = Object?.keys(currentListParams)?.some(
        (key) => preListParams[key] !== currentListParams[key]
      );
    } else if (_.isEmpty(preListParams) && _.isEmpty(currentListParams)) {
      listParamsHasChange = false;
    } else {
      listParamsHasChange = preListParams !== currentListParams;
    }

    if (!_.isEmpty(preColumnsParams) && !_.isEmpty(currentColumnsParams)) {
      columnParamsHasChange = Object?.keys(currentColumnsParams)?.some(
        (key) => preColumnsParams[key] !== currentColumnsParams[key]
      );
    } else if (_.isEmpty(preColumnsParams) && _.isEmpty(currentColumnsParams)) {
      columnParamsHasChange = false;
    } else {
      columnParamsHasChange = preColumnsParams !== currentColumnsParams;
    }

    return listParamsHasChange || columnParamsHasChange;
  };

  const deepAssign = (originObj = {}, importObj = {}) => {
    if (!_.isEmpty(importObj)) {
      Object?.keys(importObj)?.forEach((key) => {
        if (_.isObject(importObj[key]) && !_.isArray(importObj[key])) {
          originObj[key] = deepAssign(originObj[key], importObj[key]);
        } else {
          originObj[key] = importObj[key];
        }
      });
    }

    return originObj;
  };

  const ref = useRef();
  const [y, setY] = useState();
  const [tableOptions, setTableOptions] = useState<any>({
    tableLayout: 'fixed',
    scroll: {
      x: '100%'
    },

    rowKey: (record: any) => record?.id || nanoid(),
    columns: [],
    dataSource: [],
    pagination: {
      showQuickJumper: true,
      showSizeChanger: true,
      defaultPageSize: 10,
      pageSizeOptions: [5, 10, 15, 20, 50, 100],
      showTotal: (total) => {
        return (
          <div>
            <span>共</span>
            <span>{total}</span>
            <span>条</span>
          </div>
        );
      }
    }
  });

  const enumRenderDate = (type, _, timeFomat = 'YYYY-MM-DD HH:mm:ss', emptyText = '-') => {
    switch (type) {
      case 'Date':
        return _ ? dayjs(_)?.format(timeFomat) : emptyText;

      default:
        return _ || emptyText;
    }
  };
  // 合并tableOptions
  useEffect(() => {
    if (!props?.tableOptions) return;

    const options: any = deepAssign(tableOptions, props?.tableOptions);
    options.dataSource = JSON.parse(JSON.stringify(options?.dataSource));

    options.columns = options?.columns?.map((item) => {
      return {
        render: (_) => {
          return (
            <div
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                ...(item?.style || {})
              }}
            >
              {enumRenderDate(item?.dataType, _, item?.timeFomat, item?.emptyText) ||
                item?.emptyText}
            </div>
          );
        },
        ...item
      };
    });
    const targetColumns = options?.columns?.find((item) => item?.title === '序号');
    if (targetColumns) {
      targetColumns['width'] = 80;
      targetColumns['render'] = function (text, record, index) {
        return (
          <div
            style={{
              width: '80px',
              whiteSpace: 'nowrap'
            }}
          >
            {String(index + 1).padStart(2, '0')}
          </div>
        );
      };
    }

    setTableOptions((pre) => {
      return {
        ...pre,
        ...options
      };
    });
  }, [props?.tableOptions]);

  // 表格自适应
  useEffect(() => {
    if (tableOptions?.scroll?.y === 'auto') {
      const callback: any = (mutationsList, observer): any => {
        const isChangeTarget = mutationsList?.some(
          (item) => item?.target?.getAttribute('data-table-key') === dataKeys
        );
        if (!isChangeTarget) return;
        const table = ref?.current as HTMLElement;
        const tableWrapHeight = table?.clientHeight;
        const tableHeaderHeight = table?.querySelector('.ant-table-thead')?.clientHeight;
        const regex = /\d+/;
        const pagination = table?.querySelector('.ant-pagination') as HTMLElement;
        let tableMaxHeight;
        let paginationHeight = 0;
        if (pagination) {
          const paginStyle = window?.getComputedStyle(pagination);
          const paginMargin =
            Number(paginStyle?.getPropertyValue('margin-top')?.match(regex)?.[0]) +
            Number(paginStyle?.getPropertyValue('margin-bottom')?.match(regex)?.[0]);
          paginationHeight = pagination?.offsetHeight + paginMargin || 0;
        }
        tableMaxHeight =
          tableWrapHeight - tableHeaderHeight - paginationHeight >= 40
            ? tableWrapHeight - tableHeaderHeight - paginationHeight
            : 40;
        setY(tableMaxHeight);
      };
      const observer = new MutationObserver(callback);

      window.addEventListener('resize', callback);

      observer.observe(ref.current, {
        attributeOldValue: true,
        attributeFilter: ['style'],
        subtree: true
      });

      return () => {
        observer.disconnect();
        window.removeEventListener('resize', callback);
      };
    } else {
      setY(tableOptions?.scroll?.y || null);
    }
  }, [tableOptions?.scroll]);

  // 过滤请求参数
  const filterRequestParams = (params) => {
    if (_.isEmpty(params)) return {};
    let resParams = {};
    Object?.keys(params)
      ?.filter((key) => params[key] !== undefined || params[key] !== null)
      .forEach((key) => {
        resParams[key] = params[key];
      });
    return resParams;
  };
  // 获取列表
  const getDataSource = async (
    params = searchParams?.list,
    url = props?.custom?.url?.list,
    axiosConfig = props?.axiosConfig?.list || props?.axiosConfig || defaultAxiosConfig
  ) => {
    setLoading(true);
    const { custom } = props;
    if (!custom?.request || !url) return Promise.resolve(null);
    if (!_.isEmpty(params)) {
      params = filterRequestParams(params);
    }

    switch (axiosConfig?.method?.toLowerCase()) {
      case 'post':
        axiosConfig.data = params;
        break;

      default:
        axiosConfig.params = params;
        break;
    }
    try {
      let data: any = [];
      const res: any = await axios(`${url}`, axiosConfig);
      if (res?.statusCode !== 200) throw new Error(res?.message);

      data = {
        list: res?.data,
        total: res?.total
      };
      if (custom?.dataFormat && _.isFunction(custom?.dataFormat)) {
        data = custom?.dataFormat(_.isObject(res?.data) && !_.isArray(res?.data) ? res?.data : res);
      }
      if (!_.isArray(data?.list)) throw new Error('数据格式错误');

      setTableOptions((pre) => {
        let a = { ...pre };
        a.dataSource = data?.list;
        a.pagination.total = data?.total;
        return a;
      });

      setLoading(false);

      return (
        props?.afterRequestList &&
        _.isFunction(props?.afterRequestList) &&
        props?.afterRequestList(
          Promise.resolve({
            status: 'success',
            ...res
          })
        )
      );
    } catch (error) {
      console.error(error);
      message.error(error);

      setTableOptions((pre) => {
        let a = { ...pre };
        a.dataSource = [];
        a.pagination.total = 0;
        return a;
      });
      setLoading(false);
      return (
        props?.afterRequestList &&
        _.isFunction(props?.afterRequestList) &&
        props?.afterRequestList(
          Promise.resolve({
            status: 'failure',
            ...error
          })
        )
      );
    }
  };
  // 获取表头
  const getColumns = async (
    params = searchParams?.columns,
    url = props?.custom?.url?.columns,
    axiosConfig = props?.axiosConfig?.columns || props?.axiosConfig || defaultAxiosConfig
  ) => {
    const { custom } = props;
    if (!custom?.request || !url) return Promise.resolve(null);
    if (!_.isEmpty(params)) {
      params = filterRequestParams(params);
    }

    switch (axiosConfig?.method?.toLowerCase()) {
      case 'post':
        axiosConfig.data = params;
        break;

      default:
        axiosConfig.params = params;
        break;
    }
    try {
      let columns = [];
      const res: any = await axios(`${url}`, axiosConfig);
      if (res?.statusCode !== 200) throw new Error(res?.message);

      columns = res?.data || res;

      if (custom?.columnsFormat && _.isFunction(custom?.columnsFormat)) {
        columns = custom?.columnsFormat(
          _.isObject(res?.data) && !_.isArray(res?.data) ? res?.data : res
        );
      }
      if (!_.isArray(columns)) throw new Error('数据格式错误');

      setTableOptions((pre) => {
        let a = { ...pre };
        a.columns = columns;
        return a;
      });
      return Promise.resolve({
        status: 'success',
        data: columns
      });
    } catch (e) {
      console.error(e);
      return null;
    }
  };
  // 初始化
  const init = async (params, url) => {
    const { custom, tableOpitons } = props;
    let defultListParams = params?.list;
    let defultColumnsParams = params?.columns;

    if (custom?.pagination) {
      defultListParams = {
        [custom?.pageinationKeys?.page || 'page']: tableOpitons?.pagination?.defaultCurrent || 1,
        [custom?.pageinationKeys?.size || 'size']: tableOpitons?.pagination?.defaultPageSize || 10,
        ...params?.list
      };

      defultColumnsParams = params?.columns;
    }

    await getColumns(defultColumnsParams, url?.columns);
    await getDataSource(defultListParams, url?.list);
    setTimeout(() => {
      setpageLoading(false);
    }, 1000);
  };

  // 请求发生前
  const interruptRequest = (data) => {
    props?.interruptRequest &&
      _.isFunction(props?.interruptRequest) &&
      props?.interruptRequest(data);
  };
  // requestParams 变更刷新
  useEffect(() => {
    if (props?.custom?.requestParams && !deepDiff(searchParams, props?.custom?.requestParams)) {
      interruptRequest({
        status: 'abort',
        message: '请更换搜索值~',
        details: '请求参数无变化,请求中断!'
      });
      return;
    }
    setSearchParams((pre) => {
      return { ...pre, ...props?.custom?.requestParams };
    });
  }, [props?.custom?.requestParams]);

  // url变更刷新
  useEffect(() => {
    if (props?.custom?.url && !deepDiff(requestUrl, props?.custom?.url)) {
      interruptRequest({
        status: 'abort',
        message: '请更换搜索值~',
        details: '请求url无变化,请求中断!'
      });
      return;
    }
    setRequestUrl((pre) => {
      return { ...pre, ...props?.custom?.url };
    });
  }, [props?.custom?.url]);

  useEffect(() => {
    let mounted = true;
    if (!mounted) return;
    const run = () => {
      init(searchParams, requestUrl);
    };
    let handle = requestIdleCallback(run, {
      timeout: 5000
    });

    return () => {
      mounted = false;
      if (handle) {
        cancelIdleCallback(handle);
      }
    };
  }, [searchParams, requestUrl]);

  // 分页器操作
  const onChange = async ({ current, pageSize, ...paginargs }, ...args) => {
    const { custom } = props;

    clearAllPollingRequest();

    custom?.onChange &&
      _.isFunction(custom?.onChange) &&
      custom?.onChange({ current, pageSize, paginargs }, args);

    if (!custom?.pagination) return;
    setSearchParams((pre) => {
      let a = { ...pre };
      a.list = {
        ...a?.list,
        [custom?.pageinationKeys?.page || 'page']: current,
        [custom?.pageinationKeys?.size || 'size']: pageSize
      };
      return a;
    });
  };

  //#region 请求轮询
  const pollingRequest = async (
    list = pollingRef?.current?.list,
    columns = pollingRef?.current?.columns
  ) => {
    const { custom, tableOpitons } = props;

    let defultListParams = {
      [custom?.pageinationKeys?.page || 'page']: tableOpitons?.pagination?.defaultCurrent || 1,
      [custom?.pageinationKeys?.size || 'size']: tableOpitons?.pagination?.defaultPageSize || 10
    };
    let defultColumnsParams = {};

    if (!_.isEmpty(searchParams?.list)) {
      defultListParams = {
        ...defultListParams,
        ...searchParams?.list
      };
    }

    if (!_.isEmpty(searchParams?.columns)) {
      defultColumnsParams = {
        ...searchParams?.columns
      };
    }

    if (list) {
      await getDataSource(defultListParams);
    }
    if (columns) {
      await getColumns(defultColumnsParams);
    }
  };
  useEffect(() => {
    setPolling((pre) => {
      let a = { ...pre };
      a.list = props?.polling?.list || false;
      a.columns = props?.polling?.columns || false;
      return a;
    });
  }, [props?.polling]);

  const listTimer = useRef(null);
  const columnsTimer = useRef(null);
  const createTimer = (target, timerRef, method) => {
    if (timerRef?.current) {
      clearInterval(timerRef?.current);
      timerRef.current = null;
    }
    const times = _.isBoolean(target) ? 10000 : Number(target);
    const timer = setInterval(method, times);
    timerRef.current = timer;
  };

  const initPollingRequest = () => {
    const polling = pollingRef?.current;
    if (polling?.list) {
      _.isEmpty(listTimer?.current) && createTimer(polling?.list, listTimer, pollingRequest);
    } else {
      clearPollingRequest(listTimer);
    }

    if (polling?.columns) {
      _.isEmpty(columnsTimer?.current) &&
        createTimer(polling?.columns, columnsTimer, pollingRequest);
    } else {
      clearPollingRequest(columnsTimer);
    }
  };

  const clearPollingRequest = (timerRef) => {
    if (!timerRef?.current) return;
    clearInterval(timerRef.current);
    timerRef.current = null;
  };
  useEffect(() => {
    pollingRef.current = polling;
    initPollingRequest();

    return () => {
      clearAllPollingRequest();
    };
  }, [polling, searchParams]);

  const documentVisibleChange = (e) => {
    const visible = document?.visibilityState;
    if (visible === 'visible') {
      initPollingRequest();
    } else {
      clearAllPollingRequest();
    }
  };

  const clearAllPollingRequest = () => {
    clearPollingRequest(listTimer);
    clearPollingRequest(columnsTimer);
  };
  useEffect(() => {
    document.addEventListener('visibilitychange', documentVisibleChange);

    return () => {
      document.removeEventListener('visibilitychange', documentVisibleChange);
    };
  }, [searchParams]);

  const tableRefs = useRef(null);
  useEffect(() => {
    if (!tableRefs?.current) return;
    const table = tableRefs?.current;

    table?.addEventListener('mouseenter', clearAllPollingRequest);
    table?.addEventListener('mouseleave', initPollingRequest);

    return () => {
      table?.removeEventListener('mouseenter', clearAllPollingRequest);
      table?.removeEventListener('mouseleave', initPollingRequest);
    };
  }, [tableRefs, searchParams]);
  //#endregion

  //#region
  const [cyclicRolling, setcyclicRolling] = useState({
    run: false,
    mode: 'scroll',
    speed: 2000
  });
  const cyclicRollingRef = useRef(null);

  useEffect(() => {
    if (!props?.cyclicRolling) return;
    setcyclicRolling((pre) => {
      return { ...pre, ...props?.cyclicRolling };
    });
  }, [props?.cyclicRolling]);

  const canCreateRolling = (cyclicRolling, tableOptions) => {
    if (!cyclicRolling?.run) return false;
    // 没有固定高度不创建
    if (!tableOptions?.scroll?.y) return false;
    if (_.isEmpty(tableOptions?.dataSource)) return false;
  };
  const runcyClicRolling = (cyclicRolling, tableOptions) => {
    canCreateRolling(cyclicRolling, tableOptions);
  };

  const clearCyclicRolling = () => {};
  useEffect(() => {
    runcyClicRolling(cyclicRolling, tableOptions);
    return () => {
      clearCyclicRolling();
    };
  }, [cyclicRolling, tableOptions]);
  //#endregion

  const [dataKeys, setdataKeys] = useState(nanoid());

  // 实例方法
  useImperativeHandle(props?.tableRef, () => ({
    reloadList: getDataSource
  }));
  return (
    <>
      <div
        className={`${style['loading-wrap']}`}
        style={{
          display: pageLoading ? 'flex' : 'none'
        }}
      >
        <Spin size="large"></Spin>
      </div>
      <div
        className={`${style['loading-wrap']}`}
        style={{
          display: pageLoading ? 'none' : _.isEmpty(tableOptions?.dataSource) ? 'flex' : 'none'
        }}
      >
        <Empty description={props?.custom?.emptyDesc || '暂无数据'}></Empty>
      </div>
      <div
        ref={ref}
        data-table-key={dataKeys}
        className={style.container}
        style={{
          display: pageLoading ? 'none' : _.isEmpty(tableOptions?.dataSource) ? 'none' : 'block'
        }}
      >
        <Table
          ref={tableRefs}
          size="small"
          bordered={false}
          className={`${props?.className}`}
          onChange={onChange}
          loading={loading}
          {...tableOptions}
          scroll={{ ...tableOptions.scroll, y }}
        />
      </div>
    </>
  );
};
