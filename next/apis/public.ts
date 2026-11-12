import jaxios from '@jaxios';
import axios from '@axios';
import JsFileDownloader from 'js-file-downloader';
import { message } from 'antd';

export interface uploadFileOptions {
  file: any; // 文件包
  model: string; // 模块名称
}
// 上传文件
export const uploadFileApi = async (data: uploadFileOptions, ...others: any) => {
  return jaxios({
    method: 'POST',
    url: '/fuJianCanJiao/d-admin/event-file/uploadFile',
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    data,
    ...others
  });
};

// 删除文件
export const deleFileApi = async (fileId: string | number) => {
  return jaxios.post('/fuJianCanJiao/d-admin/event-file/deleteFile', {
    id: fileId
  });
};

export const javadownloadFileApi = async ({ url, filename, params }: any) => {
  try {
    const res: Blob = await jaxios.post(
      url,
      { ...params },
      {
        responseType: 'blob'
      }
    );

    const bloburl = URL.createObjectURL(res);
    new JsFileDownloader({
      url: bloburl,
      filename,
      process: (event) => {
        if (!event.lengthComputable) return; // guard
        const downloadingPercentage = Math.floor((event.loaded / event.total) * 100);
        if (downloadingPercentage === 100) {
          message.success('已发起下载~');
        }

        return undefined;
      }
    });
  } catch (err) {}
};
