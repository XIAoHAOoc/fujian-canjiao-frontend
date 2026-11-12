import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_monitoring_dots_survey", { schema: "fujiancanjiao" })
export class YjfzMonitoringDotsSurvey {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "现场调查项",
    length: 64,
  })
  name: string | null;
}
