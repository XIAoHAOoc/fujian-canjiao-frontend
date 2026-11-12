import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_type", { schema: "fujiancanjiao" })
export class YjfzEventReportType {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "type",
    nullable: true,
    comment: "报告类型",
    length: 64,
  })
  type: string | null;
}
