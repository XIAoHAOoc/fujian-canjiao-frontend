/**
 * 生成模拟数据
 * @num number 生成数量
 * @exctor function 执行器 需return 一个数据结构
 * 
 * 例： 
*      mockData(10, (id,i,mock) => {
        return {
          id,
          name: `${mock.Random.city()}站`,
        };
      }).data
 *  */
import mock from 'mockjs'
import { nanoid } from 'nanoid'

const mockData = (num: number, exctor: (id: number | string, i: number, mock: any) => any) => {
    let dataList = []
    for (let i = 0; i < num; i++) {
        dataList.push(exctor(nanoid(), i, mock))
    }
    let res = {
        statusCode: 200,
        message: '成功',
        data: dataList,
    }

    return res
}
export default mockData
