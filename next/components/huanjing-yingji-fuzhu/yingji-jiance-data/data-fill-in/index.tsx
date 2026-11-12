import { Form, Space, Select, DatePicker, Modal, Input, Button, message } from 'antd';
import FButton from '@components/common/controls/button';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import { useState } from 'react';
import { nanoid } from 'nanoid';
import mockData from '@tools/mockData';
import { useNavigate, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import StyleLayoutCard from '@components/common/style-layout-card';

const FjcjYinJiJianceDataFillIn = (props) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState({
    emergencyMonitoringId: searchParams?.get('id')
  });
  return (
    <div className={`layout-style-container flex flex-col antd-stylize`}>
      <StyleLayoutCard title="应急监测数据填入" footer={null} showClose={false} className="h-full">
        <PaginationTable
          containerStyle={{
            padding: 0
          }}
          columnsMap={{
            id: {
              hidden: true
            }
          }}
          defaultValues={{
            emergencyMonitoringId: Number(query?.emergencyMonitoringId)
          }}
          fieldsMap={{
            emergencyMonitoringId: {
              hidden: true
            }
          }}
          query={query}
          creatable={true}
          importable={true}
          exportable={true}
          {...props}
        ></PaginationTable>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjYinJiJianceDataFillIn;
