import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_list", { schema: "fujiancanjiao" })
export class YjfzEventReportList {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "type_id", comment: "类型ID" })
  typeId: number;

  @Column("datetime", {
    name: "create_time",
    nullable: true,
    comment: "填报事件",
  })
  createTime: Date | null;

  @Column("int", { name: "event_id", comment: "事件表ID" })
  eventId: number;

  @Column("int", { name: "report_id", comment: "报告ID" })
  reportId: number;
}
