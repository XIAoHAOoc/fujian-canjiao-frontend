import { useRef, useState } from 'react';
import { Alert, Button, Card, Popconfirm, Space, Typography, Upload } from 'antd';
import { attempt, download, Grid, Loaded, useLoad } from './common';
import {apiAllowed} from './subsystems';

const allowed = '.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.geojson,.csv,.txt';

export default function ReportAttachments({api, reportId, reportVersion, user, editable, refresh}: {
  api:any; reportId:string; reportVersion:number; user:any; editable:boolean; refresh:()=>void;
}) {
  const path = `/ops/reports/${reportId}/attachments`;
  const data = useLoad(api,path,reportVersion);
  const [busy,setBusy] = useState(false), [notice,setNotice] = useState(''), [error,setError] = useState('');
  const pending = useRef(false);
  const latestVersion = useRef(0);
  const mutate = async (perform: (version:number)=>Promise<{version:number}>, message:string) => {
    if (pending.current || !data.data) return;
    pending.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const result = await perform(Math.max(data.data.version,latestVersion.current));
      latestVersion.current = result.version;
      setNotice(message);
      refresh();
    } catch (err:any) {
      setError(err.message);
    } finally {
      data.reload();
      pending.current = false;
      setBusy(false);
    }
  };
  return <Card size="small" title="本报告附件">
    <Typography.Paragraph type="secondary">
      上传采样照片、检测数据或其他证据。审核通过后，事件成员可从本报告下载附件，导出的报告包含附件清单。
    </Typography.Paragraph>
    {notice && <Alert showIcon type="success" message={notice}/>}
    {error && <Alert showIcon type="error" message={error}/>}
    <Loaded state={data}>{payload=><>
      {editable && apiAllowed(user,'reports.write','POST',path) && <Upload accept={allowed} showUploadList={false} disabled={busy || data.loading || payload.items.length>=20}
        beforeUpload={file=>{
          if (file.size>25*1024*1024) {
            setError('单个附件最大为 25 MB');
            return false;
          }
          void mutate(version=>{
            const form = new FormData();
            form.append('version',String(version));
            form.append('file',file);
            return api(path,{method:'POST',form});
          },'附件已添加');
          return false;
        }}>
        <Button loading={busy}>上传报告附件（≤25 MB）</Button>
      </Upload>}
      <Grid data={payload.items} pagination={false} scroll={{x:460}}
        locale={{emptyText:'这份报告还没有附件'}} columns={[
          {title:'附件名称',dataIndex:'filename'},
          {title:'大小',render:(_,file)=>`${(file.bytes/1024).toFixed(1)} KB`},
          {title:'操作',render:(_,file)=><Space wrap>
            {apiAllowed(user,'reports.read','GET',`${path}/${file.id}/download`)&&<Button type="link" onClick={()=>attempt(()=>download(api,`${path}/${file.id}/download`,file.filename))}>下载</Button>}
            {editable && apiAllowed(user,'reports.write','DELETE',`${path}/${file.id}`) && <Popconfirm title="从这份报告移除此附件？"
              onConfirm={()=>mutate(version=>api(`${path}/${file.id}`,{method:'DELETE',body:{version}}),'附件已移除')}>
              <Button type="link" danger disabled={busy || data.loading}>移除</Button>
            </Popconfirm>}
          </Space>}
        ]}/>
    </>}</Loaded>
  </Card>;
}
