import { UploadFile, UploadProps } from 'antd';
import { Context, ReactNode } from 'react';

export interface UploadContextOptions extends Context<any> {
  uploader?: any;
}

export type customFilesRender = (
  files: ResFile[], // 当次上传的文件列表
  allFiles: ResFile[], // 所有文件列表  包含用户传入的
  onRemove: ({ response }: UploadFile) => Promise<void>
) => ReactNode;

export interface FileUploadProps extends UploadProps {
  model: string; // 模块名称
  componentType?: string;
  btnText?: string;
  uploader?: FileUploadInstance | object | null;
  prefiles?: ResFile[] | any;
  filesOnChange?: (files: ResFile[]) => void; //  本次上传的文件列表
  showCustomFileList?: boolean;
  renderCustomFilesList?: customFilesRender | null;
  customFileListProps?: any;
}

export interface FileUploadInstance {
  getFileList: () => UploadFile[]; // 获取本次上传的文件列表
  setFileList: (pre: any) => any; // 设置本次上传的文件列表,
  removeFile: ({ response }: UploadFile) => Promise<void>; // 删除本次上传的文件
}
export interface ResFile extends UploadFile {
  res?: {
    id: string | number;
    url: string;
    name: string;
    type: string;
    [key: string]: any;
  };
}
