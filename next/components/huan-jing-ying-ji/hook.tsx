import { getClassCourseListApi, getCourseEventListApi } from '@api/hjyjxybhsc';
import { SelectProps, message } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

export const useClassEventCourse = () => {
  const [classList, setClassList] = useState<SelectProps[]>([]);
  const [courseList, setCourseList] = useState<SelectProps[]>([]);
  const [eventList, setEventList] = useState<SelectProps[]>([]);

  useEffect(() => {
    getClassCourseListApi().then(({ data }) => {
      const classList = data?.classNames?.map((cls: string) => ({
        label: cls,
        value: cls
      }));
      const courseList = data?.courseNames?.map((cours: string) => ({
        label: cours,
        value: cours
      }));
      setClassList(classList || []);
      setCourseList(courseList || []);
    });

    getCourseEventListApi().then(({ data }) => {
      setEventList(data || []);
    });
  }, []);

  return [classList, courseList, eventList];
};

export const useIntercept = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [res, setRes] = useState(false);
  useEffect(() => {
    if (!id || id === ':id') {
      setRes(false);
      return message.error({
        content: '错误！请先选择课程！即将跳转至课程选择~',
        onClose: () => {
          navigate('/hjyjxyscjx/yjxybhgl/kcqjsz');
        }
      });
    }
    setRes(true);
  }, []);

  return res;
};
