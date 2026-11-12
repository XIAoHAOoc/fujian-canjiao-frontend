import { useContext } from 'react';
import { FileUploadContext, UploaderContext } from './context';
import { ResFile } from './type.index';
import { nanoid } from 'nanoid';
import { initState } from '@context/global';

const fileBasePath = initState?.appInfo?.properties?.fileBaseUrl;
// FileUpload的内置方法
export const useFileUpload = () => {
  const uploaderContext = useContext(UploaderContext);
  return [uploaderContext?.uploader];
};

export const transformFilesList = (files: any): ResFile[] => {
  return files?.map((file: any) => ({
    res: file,
    uid: file?.uid || nanoid(),
    type: file?.type,
    name: file?.name,
    url: `${fileBasePath}${file?.url || file?.response?.data?.url}`,
    thumbUrl: `${fileBasePath}${file?.url || file?.response?.data?.url}`,
    status: 'done'
  }));
};
