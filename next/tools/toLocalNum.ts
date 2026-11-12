const chineseNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export const arabicToChinese = (num: number) => {
  var result = '';
  var numStr = num.toString();
  for (var i = 0; i < numStr.length; i++) {
    var digit = parseInt(numStr[i]);
    result += chineseNums[digit];
  }
  return result;
};
