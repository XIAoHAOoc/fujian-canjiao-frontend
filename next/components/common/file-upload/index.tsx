import { FileUploadInstance, FileUploadProps, ResFile } from './type.index';
import { FileUploadContext } from './context';
import { useFileUpload } from './hooks';
import FileUpload from './file-upload';
import CustomFileList from './custom-file-list';

export type { FileUploadInstance, FileUploadProps, ResFile };

export { useFileUpload, FileUploadContext, FileUpload, CustomFileList };
