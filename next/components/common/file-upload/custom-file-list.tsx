import { Col, Image, Progress, Row, message } from 'antd';
import { useEffect, useState } from 'react';
import { ResFile } from './type.index';
import { DeleteOutlined, LinkOutlined } from '@ant-design/icons';
import style from './custom-file-list.module.scss';
import { deleFileApi } from '@api/public';

const enumStatus = (status: string) => {
  switch (status) {
    case 'uploading':
      return 'active';

    case 'done':
      return 'success';

    case 'error':
      return 'exception';
    default:
      return 'normal';
  }
};
const CustomFileList = (props: any) => {
  const { files, uploader, listType = 'text', onDelete, edit, className, itemOnClick } = props;
  const [fileList, setFileList] = useState(files || []);

  useEffect(() => {
    setFileList(files);
  }, [files]);

  const deleteFile = async (id: string | number) => {
    try {
      if (onDelete) {
        onDelete(id, fileList);
      } else {
        const result: any = await deleFileApi(id);
        message?.success(result?.message);
        setFileList((pre: ResFile[]) => {
          const n = [...pre];
          return n?.filter(({ res }) => {
            res?.id !== id;
          });
        });
      }

      return;
    } catch (err) {
      return Promise.reject();
    }
  };
  const TextFileList = (props: any) => {
    const clickFile = ({ uid, name, res, thumbUrl, url, ...others }: ResFile) => {
      window.open(url || thumbUrl, name);
      itemOnClick?.({ uid, name, res, thumbUrl, url, ...others });
    };
    return (
      <>
        {fileList?.map(({ uid, name, res, ...others }: ResFile) => {
          return (
            <Row key={uid} className={`w-full ${style['file-item']}`} justify="space-between">
              <Col>
                <Row
                  className=" cursor-pointer"
                  onClick={() =>
                    clickFile({
                      uid,
                      name,
                      res,
                      ...others
                    })
                  }
                >
                  <Col>
                    <LinkOutlined className="text-[var(--theme-color)]" />
                  </Col>
                  <Col className="ml-2 text-[var(--theme-color)]">
                    <p>{name}</p>
                  </Col>
                </Row>
              </Col>
              <Col className={`${style['delete-btn']}`}>
                <DeleteOutlined
                  onClick={() => deleteFile(res?.id)}
                  className={`${!edit ? '' : 'hidden'} text-[var(--theme-color)]`}
                />
              </Col>
            </Row>
          );
        })}
      </>
    );
  };

  const PictureFileList = (props: any) => {
    return (
      <>
        {fileList?.map(({ uid, name, res, thumbUrl, url }: ResFile) => {
          return (
            <Row
              key={uid}
              className={`w-full cursor-pointer  ${style['file-item']} border-[#d9d9d9] border p-2 rounded-lg mb-2 last-of-type:mb-0`}
              justify="space-between"
              align="middle"
            >
              <Col span={23} flex={1}>
                <Row align="middle" wrap={false}>
                  <Col className={`mr-2 `}>
                    <Image src={url || thumbUrl} alt={name} className={`${style['image']}`}></Image>
                  </Col>
                  <Col className="text-[var(--theme-color)]">
                    <p>{name}</p>

                    <div>
                      <Progress
                        className={`${
                          res?.percent == 100 || res?.status == 'done' ? 'hidden' : ''
                        }`}
                        size="small"
                        percent={res?.percent}
                        status={enumStatus(res?.status)}
                      />
                    </div>
                  </Col>
                </Row>
              </Col>

              <Col className={`${style['delete-btn']} ml-2`}>
                <DeleteOutlined
                  onClick={() => deleteFile(res?.id)}
                  className={`${edit ? '' : 'hidden'} text-[var(--theme-color)]`}
                />
              </Col>
            </Row>
          );
        })}
      </>
    );
  };

  const render = (type: string, props: any) => {
    switch (type) {
      case 'picture':
      case 'picture-card':
      case 'picture-circle':
        return <PictureFileList {...props}></PictureFileList>;
      default:
        return <TextFileList {...props}></TextFileList>;
    }
  };

  return <div className={`w-full ${className}`}>{render(listType, props)}</div>;
};

export default CustomFileList;
