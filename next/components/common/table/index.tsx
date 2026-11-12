// 公共表格

/**
 * @params options : { // 表格配置项 参考antd 配置项 不填则使用默认项
 *
 *
 * }
 *
 */
import { useRef } from 'react';
import style from './index.module.css';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';

const Table = (props) => {
  const ref: React.MutableRefObject<any> = useRef();

  return (
    <PaginationTable
      containerClassName={style.container}
      importable={true}
      exportable={true} 
      {...props}
    />
  );
};

export default Table;
