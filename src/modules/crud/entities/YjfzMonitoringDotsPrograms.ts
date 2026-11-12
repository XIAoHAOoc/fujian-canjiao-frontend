import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_monitoring_dots_programs", { schema: "fujiancanjiao" })
export class YjfzMonitoringDotsPrograms {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "event_id", nullable: true, comment: "事件ID" })
  eventId: number | null;

  @Column("varchar", { name: "overview", nullable: true, length: 2048 })
  overview: string | null;

  @Column("varchar", { name: "purpose", nullable: true, length: 2048 })
  purpose: string | null;

  @Column("varchar", { name: "standards", nullable: true, length: 2048 })
  standards: string | null;

  @Column("varchar", { name: "requirements", nullable: true, length: 2048 })
  requirements: string | null;
}
