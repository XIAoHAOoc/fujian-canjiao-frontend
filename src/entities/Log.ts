// 前端框架/app名称
import dayjs from 'dayjs';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn
} from 'typeorm';

@Entity()
export class Log {
  @PrimaryGeneratedColumn({ name: 'ID' })
  id: number;

  // @Column({ comment: '名称', name: 'userid', nullable: false })
  // userid: string;

  @Column({ comment: '用户名', name: 'username', nullable: false })
  username: string;

  @Column({ comment: '组织', name: 'owner', nullable: true })
  owner: string;

  @Column({ comment: 'IP', name: 'ip', nullable: true })
  ip: string;

  @Column({ comment: '请求来源页', name: 'referer', nullable: true, type: 'mediumtext' })
  referer: string;

  @Column({ comment: '请求接口', name: 'url', nullable: true })
  url: string;

  @Column({ comment: '请求方法', name: 'method', nullable: false })
  method: string;

  @Column({ comment: '数据', name: 'body', nullable: true, type: 'mediumtext' })
  body: string;

  @Column({ comment: '结果', name: 'result', nullable: true, type: 'mediumtext' })
  result: string;

  @Column({ comment: '描述', name: 'description', nullable: true })
  description: string;

  // @Column({ comment: '用户名', name: 'created_by' })
  // createdBy: string;

  @CreateDateColumn({
    comment: '记录时间',
    name: 'created_at',
    type: 'datetime',
    transformer: {
      to(value: Date): Date {
        return value;
      },
      from(value: Date): string {
        return dayjs(value).format('YYYY-MM-DD HH:mm:ss');
      }
    }
  })
  createdAt: Date;
}
