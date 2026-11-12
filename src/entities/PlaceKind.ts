import { ApiProperty } from '@nestjs/swagger';
import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  JoinTable,
  OneToOne,
  OneToMany,
  Index,
  PrimaryGeneratedColumn
} from 'typeorm';

import { Place } from './Place';

@Entity()
export class PlaceKind {
  @ApiProperty({ description: '主键ID', example: '' })
  @PrimaryGeneratedColumn({ comment: 'ID' })
  id: number;

  @ApiProperty({ description: '键值', example: '' })
  @Column({ name: 'key', nullable: false, comment: '键值', unique: true })
  key: string;

  @ApiProperty({ description: '名称', example: '' })
  @Column({ name: 'name', nullable: false, comment: '名称', unique: true })
  name: string;

  @ApiProperty({ description: '关联表', required: false, example: '' })
  @Index()
  @Column({ name: 'relation_table', nullable: true, comment: '关联表' })
  relationTable: string;

  @ApiProperty({ description: '颜色', example: '' })
  @Column({ name: 'color', nullable: true, comment: '颜色' })
  color: string;

  @ApiProperty({ description: '图标', example: '' })
  @Column({ name: 'icon', nullable: true, comment: '图标' })
  icon: string;

  @OneToMany((type) => Place, (place) => place.placeKind)
  places: Place[];
}
