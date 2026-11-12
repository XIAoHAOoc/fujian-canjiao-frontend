import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { ScjxGrader } from './ScjxGrader';

@Entity('scjx_course_group_op', { schema: 'fujiancanjiao' })
export class ScjxCourseGroupOp {
  @PrimaryGeneratedColumn({ type: 'int', name: 'id', comment: '主键' })
  id: number;

  @Column('int', {
    name: 'course_group_id',
    nullable: true,
    comment: '课程组别ID'
  })
  courseGroupId: number | null;

  @Column('varchar', {
    name: 'op_id',
    nullable: true,
    comment: '操作用户ID',
    length: 36
  })
  opId: string | null;

  // @OneToMany(() => ScjxGrader, (grader) => grader.op, { createForeignKeyConstraints: false })
  // graders: ScjxGrader[];
}
