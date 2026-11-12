import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { ScjxGrader } from './ScjxGrader';

@Entity('scjx_tache', { schema: 'fujiancanjiao' })
export class ScjxTache {
  @OneToMany(() => ScjxGrader, (grader) => grader.tache, { createForeignKeyConstraints: false })
  graders: ScjxGrader[];

  @PrimaryGeneratedColumn({ type: 'int', name: 'id', comment: '主键' })
  id: number;

  @Column('varchar', { name: 'tache_name', comment: '环节名称', length: 32 })
  tacheName: string;
}
