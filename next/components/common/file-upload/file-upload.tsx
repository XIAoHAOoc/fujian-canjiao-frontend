import { InboxOutlined } from '@ant-design/icons';
import { deleFileApi } from '@api/public';
import { uploadFileApi } from '@api/public';
import { Button, Image, Modal, Upload, UploadFile, UploadProps, message } from 'antd';
import Dragger from 'antd/es/upload/Dragger';
import { omit } from 'lodash';
import { useContext, createContext, useState, useEffect, useMemo, memo } from 'react';
import { FileUploadInstance, FileUploadProps, ResFile } from './type.index';
import { FileUploadContext } from './context';
import CustomFileList from './custom-file-list';
import { transformFilesList } from './hooks';
const blacklist = [
  'text/javascript',
  'text/html',
  'text/xml',
  'application/vnd.google-earth.kml+xml'
];
const imgType = ['image/png', 'image/jpeg', 'image/jpg', 'image/jpe', 'image/svg+xml'];
// 文件上传组件
export const FileUpload = memo((props: FileUploadProps) => {
  const {
    children,
    btnText = '点击上传',
    model,
    componentType,
    prefiles = [],
    showUploadList = true,
    filesOnChange,
    showCustomFileList = false,
    listType = 'text',
    renderCustomFilesList,
    customFileListProps
  } = props;

  const { uploader } = props;
  const [fileList, setFileList] = useState<ResFile[]>([]);

  const accetps = useMemo(() => {
    return props?.accept
      ?.split(',')
      ?.map((item) => {
        if (item === 'image/*') {
          return imgType;
        }
        return item;
      })
      ?.flat();
  }, [props?.accept]);

  useEffect(() => {
    filesOnChange && filesOnChange(fileList);
  }, [fileList]);
  useEffect(() => {
    setFileList(prefiles);
  }, [prefiles]);

  const onRemove = async ({ response, res }: ResFile) => {
    try {
      const result: any = await deleFileApi(response?.data?.id || res?.id);
      message?.success(result?.message);
      return Promise.resolve();
    } catch (err) {
      return Promise.reject();
    }
  };
  const handleChange: UploadProps['onChange'] = (info) => {
    let newFileList: any = [...info.fileList];
    newFileList = newFileList?.map((item: any) => {
      const target = {
        ...item,
        res: item?.res || item?.response?.data
      };

      return omit(target, ['response']);
    });
    setFileList(newFileList);
  };
  const beforeUpload = (file: UploadFile) => {
    if (blacklist?.includes(file?.type)) {
      message.error('禁止上传不安全的文件类型！');
      return Upload.LIST_IGNORE;
    }

    if (!accetps?.includes(file?.type)) {
      message.error('禁止的文件类型！');
      return Upload.LIST_IGNORE;
    }

    return true;
  };
  const customRequest = (data: any) => {
    const { file, onSuccess, onError } = data;

    const requestbody = {
      file,
      model
    };

    uploadFileApi(requestbody)
      .then((res: any) => {
        message.success(res?.message);
        onSuccess(res);
      })
      .catch((err) => {
        onError(err);
      });
  };

  const getFileList = () => {
    return fileList;
  };

  const methods: FileUploadInstance = {
    getFileList: getFileList,
    setFileList: setFileList,
    removeFile: onRemove
  };

  if (uploader) {
    Object.keys(methods)?.forEach((method) => {
      uploader[method] = methods[method];
    });
  }

  const onPreview = (file: ResFile) => {
    if (file?.type?.startsWith('image')) {
      Modal.info({
        title: file?.name,
        icon: null,
        closable: true,
        footer: null,
        content: <Image src={file?.res?.url || file?.thumbUrl} width="100%"></Image>
      });
    } else {
      window.open(file?.res?.url || file?.thumbUrl);
    }
  };

  const renderFilesList = useMemo(() => {
    return transformFilesList(
      fileList?.map((file) => ({
        ...file,
        ...file?.res
      }))
    );
  }, [fileList]);

  const renderUpload = (componentType) => {
    switch (componentType) {
      case 'Dragger':
        return (
          <Dragger
            customRequest={customRequest}
            fileList={fileList}
            onChange={handleChange}
            onRemove={onRemove}
            showUploadList={showUploadList}
            listType={listType}
            {...props}
          >
            {children || (
              <div>
                <p>
                  <InboxOutlined />
                </p>
                <p>将文件拖拽到此处上传</p>
              </div>
            )}
          </Dragger>
        );
      default:
        return (
          <Upload
            customRequest={customRequest}
            fileList={fileList}
            beforeUpload={beforeUpload}
            // onChange={handleChange}
            onRemove={onRemove}
            showUploadList={showUploadList}
            listType={listType}
            onPreview={onPreview}
            {...props}
          >
            {children || <Button>{btnText}</Button>}
          </Upload>
        );
    }
  };

  const customFilesOnDelete = (id: number) => {
    deleFileApi(id).then((result: any) => {
      message?.success(result?.message);

      setFileList((pre) => {
        const n = [...pre];
        return n?.filter(({ res }) => res?.id !== id);
      });
    });
  };
  return (
    <FileUploadContext.Provider value={methods}>
      {renderUpload(componentType)}

      {showCustomFileList ? (
        renderCustomFilesList ? (
          renderCustomFilesList(fileList, fileList, onRemove)
        ) : (
          <CustomFileList
            className="mt-2"
            files={renderFilesList}
            uploader={uploader}
            listType={listType}
            onDelete={customFilesOnDelete}
            {...customFileListProps}
          ></CustomFileList>
        )
      ) : null}
    </FileUploadContext.Provider>
  );
});

export default FileUpload;
