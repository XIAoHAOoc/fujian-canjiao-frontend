import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ScjxTache } from './ScjxTache';
import { ScjxCourseGroupOp } from './ScjxCourseGroupOp';

@Entity('scjx_grader', { schema: 'fujiancanjiao' })
export class ScjxGrader {
  @PrimaryGeneratedColumn({ type: 'int', name: 'id', comment: '主键' })
  id: number;

  @Column('int', {
    name: 'course_group_id',
    nullable: true,
    comment: '课程-组ID'
  })
  courseGroupId: number | null;

  @Column('varchar', {
    name: 'op_id',
    nullable: true,
    comment: '操作用户ID',
    length: 36
  })
  opId: string | null;

  @Column('int', { name: 'tache_id', nullable: true, comment: '环节ID' })
  tacheId: number | null;

  @Column('int', { name: 'duty_id', nullable: true, comment: '职责ID' })
  dutyId: number | null;

  @Column('int', {
    name: 'title_id',
    nullable: true,
    comment: '题目ID-查询正确答案用'
  })
  titleId: number | null;

  @Column('varchar', {
    name: 'answer',
    nullable: true,
    comment: '答题情况-用，隔开',
    length: 16
  })
  answer: string | null;

  @Column('tinyint', {
    name: 'right',
    nullable: true,
    comment: '是否正确（0：错；对：1）',
    width: 1
  })
  right: boolean | null;

  @Column('varchar', {
    name: 'title_type',
    nullable: true,
    comment: '题目类型',
    length: 16
  })
  titleType: string | null;

  @ManyToOne(() => ScjxTache, (tache: any) => tache.graders, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'tache_id', referencedColumnName: 'id' })
  tache: ScjxTache;

  // @ManyToOne(() => ScjxCourseGroupOp, (op: any) => op.graders, {
  //   createForeignKeyConstraints: false
  // })
  // @JoinColumn({ name: 'op_id', referencedColumnName: 'id' })
  // op: ScjxCourseGroupOp;
}
