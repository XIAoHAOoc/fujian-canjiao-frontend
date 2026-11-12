import { createContext } from 'react';
import { UploadContextOptions, FileUploadInstance } from './type.index';

export const FileUploadContext = createContext(null);

export const UploaderContext = createContext<{
  uploader?: FileUploadInstance | object;
}>({
  uploader: {}
});
