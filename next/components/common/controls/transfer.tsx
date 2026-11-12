/**
 * 穿梭框
 * dataSource: any[]; 数据源
 * targetKeys: string[]; 目标选项的key数组
 * onChange: (targetKeys: string[]) => void; 选项变化时的回调函数
 * leftColumns: any[]; 右表头
 * rightColumns: any[]; 右表头
 * width: number; 宽
 * height: number; 高
 */

import React, { useState, useEffect } from 'react';
import { Table, Transfer } from 'antd';
import type { TableRowSelection } from 'antd/es/table/interface';
import type { TransferItem } from 'antd/es/transfer';
import difference from 'lodash/difference';
import antd from '@style/antd.module.css';

const TransferBox = ({
  stylize = false,
  dataSource,
  targetKeys,
  leftColumns,
  rightColumns,
  onChange,
  width = 300,
  height = 400,
  ...props
}) => {
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(5);
  const [dataSources, setDataSources] = useState<any[]>();

  useEffect(() => {
    setDataSources(dataSource);
  }, [dataSource]);

  // 处理选项变化
  const handleTransferChange = (newTargetKeys: string[]) => {
    onChange(newTargetKeys);
  };

  // 处理搜索框文本变化
  const handleSearch = (_: string, value: string) => {
    if (!value) {
      setDataSources(dataSource);
    } else {
      setDataSources((pre) => {
        const newData = [...pre];
        return newData?.filter((item) =>
          Object.values(item)
            ?.map((v) => v)
            ?.includes(value)
        );
      });
    }
    setPage(1);
  };

  // 处理页码变化
  const handlePageChange = (page: number) => {
    setPage(page);
  };

  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <Transfer
        {...props}
        dataSource={dataSources}
        targetKeys={targetKeys}
        onChange={handleTransferChange}
        render={(item) => item.title}
        showSearch
        onSearch={handleSearch}
        listStyle={{ width, height }}
      >
        {leftColumns && rightColumns
          ? ({
              direction,
              filteredItems,
              onItemSelectAll,
              onItemSelect,
              selectedKeys: listSelectedKeys,
              disabled: listDisabled
            }) => {
              const columns = direction === 'left' ? leftColumns : rightColumns;
              const rowSelection: TableRowSelection<TransferItem> = {
                getCheckboxProps: (item) => ({ disabled: listDisabled || item.disabled }),
                onSelectAll(selected, selectedRows) {
                  const treeSelectedKeys = selectedRows
                    .filter((item) => !item.disabled)
                    .map(({ key }) => key);
                  const diffKeys = selected
                    ? difference(treeSelectedKeys, listSelectedKeys)
                    : difference(listSelectedKeys, treeSelectedKeys);
                  onItemSelectAll(diffKeys, selected);
                },
                onSelect({ key }, selected) {
                  onItemSelect(key, selected);
                },
                selectedRowKeys: listSelectedKeys
              };

              return (
                <Table
                  rowSelection={rowSelection}
                  columns={columns}
                  dataSource={filteredItems}
                  size="small"
                  style={{ pointerEvents: listDisabled ? 'none' : undefined }}
                  onRow={({ key, disabled: itemDisabled }) => ({
                    onClick: () => {
                      if (itemDisabled || listDisabled) return;
                      onItemSelect(key, !listSelectedKeys.includes(key));
                    }
                  })}
                  pagination={{
                    current: page,
                    pageSize: pageSize,
                    total: filteredItems?.length,
                    onChange: handlePageChange
                  }}
                />
              );
            }
          : null}
      </Transfer>
    </div>
  );
};

export default TransferBox;
