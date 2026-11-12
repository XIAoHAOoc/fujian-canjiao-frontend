import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_duty_tache", { schema: "fujiancanjiao" })
export class ScjxDutyTache {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "duty_id", comment: "职责ID" })
  dutyId: number;

  @Column("int", { name: "a_tache", nullable: true, comment: "第一环节" })
  aTache: number | null;

  @Column("int", { name: "b_tache", nullable: true, comment: "第二环节" })
  bTache: number | null;

  @Column("int", { name: "c_tache", nullable: true, comment: "第三环节" })
  cTache: number | null;

  @Column("int", { name: "d_tache", nullable: true, comment: "第四环节" })
  dTache: number | null;

  @Column("int", { name: "e_tache", nullable: true, comment: "第五环节" })
  eTache: number | null;

  @Column("int", { name: "f_tache", nullable: true, comment: "第六环节" })
  fTache: number | null;

  @Column("int", { name: "g_tache", nullable: true, comment: "第七环节" })
  gTache: number | null;

  @Column("int", { name: "h_tache", nullable: true, comment: "第八环节" })
  hTache: number | null;

  @Column("int", { name: "i_tache", nullable: true, comment: "第九环节" })
  iTache: number | null;

  @Column("int", { name: "j_tache", nullable: true, comment: "第十环节" })
  jTache: number | null;

  @Column("int", { name: "k_tache", nullable: true, comment: "第十一环节" })
  kTache: number | null;

  @Column("int", { name: "l_tache", nullable: true, comment: "第十二环节" })
  lTache: number | null;

  @Column("int", { name: "m_tache", nullable: true, comment: "第十三环节" })
  mTache: number | null;
}
