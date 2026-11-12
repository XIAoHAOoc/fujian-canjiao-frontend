import { Select } from 'src/decorator/ArrayColumn';
import {
  PrimaryGeneratedColumn,
  Column,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  DeleteDateColumn,
  OneToMany
} from 'typeorm';


// 部门
export class Tree {
  @PrimaryGeneratedColumn({ name: 'id' })
  id: number;

  @Column({ comment: '名称', name: 'display_name', nullable: false, unique: false })
  displayName: string;

  @Column({ comment: '标识名', name: 'name', nullable: false })
  name: string;

  @Column({ comment: '组织', nullable: false, name: 'owner' })
  owner: string;

  @Column({ comment: '描述', name: 'description', nullable: true })
  description: string;

  @Select({
    target: 'user',
    url: 'users',
    key: 'username',
    name: 'username',
    manyToOneRelations: 'organization'
  })
  @Column({
    comment: '包含用户',
    name: 'user',
    nullable: true,
    type: 'simple-json'
  })
  users: string[];

  @Column({ comment: '~部门级别字符串', name: 'levels', nullable: true, unique: false })
  levels: string;

  @Column({ comment: '~序号', name: 'seq', nullable: false, unique: false })
  seq: number;

  @Column({ comment: '上级', nullable: true, name: 'parent_id', type: 'string' })
  parentId: string;

  @ManyToOne((type) => Tree, (tree) => tree.children, {
    createForeignKeyConstraints: false
  })
  @JoinColumn({ name: 'parent_id', referencedColumnName: 'name' })
  parent: Tree;

  @OneToMany((type) => Tree, (tree) => tree.parent, {
    createForeignKeyConstraints: false
  })
  children: Tree[];

  @CreateDateColumn({
    comment: '~创建日期',
    name: 'created_at',
    type: 'timestamp',
    nullable: true
  })
  createdAt: Date;

  @UpdateDateColumn({
    comment: '~更新时间',
    name: 'updated_at',
    type: 'timestamp',
    nullable: true
  })
  updatedAt: Date;

  @DeleteDateColumn({ comment: '~删除时间', name: 'deleted_at', type: 'timestamp', nullable: true })
  deletedAt: Date;

  @Column({ comment: '~删除人', type: 'varchar', name: 'deleted_by', nullable: true })
  deletedBy: string;

}
