import { getAccidentTypeAndFeatureApi } from '@api/yjjcbdfajsjjc';
import { useEffect, useState } from 'react';

// 获取事故类型和事故特征
export const useTypsFeatures = () => {
  const [accidentTypes, setAccidentTypes] = useState<any>([]);
  const [accidentFeatures, setAccidentFeatures] = useState<any>([]);

  const getAccidentTypeAndFeature = () => {
    getAccidentTypeAndFeatureApi().then(({ data }) => {
      setAccidentTypes(data?.types);
      setAccidentFeatures(data?.features);
    });
  };
  useEffect(() => {
    getAccidentTypeAndFeature();
  }, []);

  return [accidentTypes, accidentFeatures, getAccidentTypeAndFeature];
};
