import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_monitoring_dots_event", { schema: "fujian_canjiao" })
export class YjfzMonitoringDotsEvent {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "事件唯一id" })
  id: number;

  @Column("int", { name: "type_id", nullable: true, comment: "事件类型ID" })
  typeId: number | null;

  @Column("int", { name: "features_id", nullable: true, comment: "事件特征ID" })
  featuresId: number | null;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "事故名称",
    length: 255,
  })
  name: string | null;

  @Column("datetime", {
    name: "event_time",
    nullable: true,
    comment: "事故时间",
  })
  eventTime: Date | null;
}
