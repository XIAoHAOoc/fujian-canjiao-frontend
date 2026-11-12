import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { PlacePicture } from '../../entities/PlacePicture';
import * as fs from 'fs-extra';
import * as path from 'path';
import { nanoid } from 'nanoid';
// import { createCanvas, loadImage } from 'canvas';
import { CommonService } from '../common/common.service';

const ImgPath = 'uploads/places/images';
const TimgPath = 'uploads/places/thumnails';
const FakePath = 'place/pictures/img';

@Injectable()
export class PlacePictureService extends CommonService<PlacePicture> {
  @InjectRepository(PlacePicture)
  declare repository: Repository<PlacePicture>;

  async removeByPath(urlpath: string) {
    // let realPath = urlpath.replace(FakePath, '')
    // fs.unlinkSync()

    let imgPath = urlpath.replace(FakePath, '');

    imgPath = path.join(ImgPath, imgPath);
    let parsePath = path.parse(imgPath);
    let timgPath = path.join(parsePath.dir, `${parsePath.name}-120${parsePath.ext}`);

    await fs.removeSync(imgPath);
    await fs.removeSync(timgPath);

    await this.repository.delete({ path: imgPath.replace(/\\/g, '/') });
  }

  async uploadImg(image, params) {
    // let { placeId } = params;
    // let genName = nanoid();
    // const dir = path.join(`uploads/places/images/${placeId}/`);
    // const extname = path.extname(image?.originalname);
    // const imgPath = path.join(dir, `${genName}${extname}`);
    // const thumnailPath = path.join(dir, `${genName}-120${extname}`);
    // console.log(thumnailPath);
    // await fs.mkdirp(dir);
    // await fs.outputFileSync(imgPath, image.buffer);
    // const thumnail = await loadImage(image.buffer);
    // const canvas = createCanvas((thumnail.width * 120) / thumnail.height, 120);
    // const ctx = canvas.getContext('2d');
    // ctx.drawImage(thumnail, 0, 0, (thumnail.width * 120) / thumnail.height, 120);
    // await fs.outputFileSync(thumnailPath, canvas.toBuffer());
    // // await fs.outputFileSync(thumnailPath, thumnail);
    // let rank = await this.repository.countBy({ placeId });
    // await this.repository.save({
    //   name: image.originalname,
    //   path: imgPath.replace(/\\/g, '/'),
    //   mimetype: image.mimetype,
    //   placeId: placeId,
    //   rank
    // });
  }
}
