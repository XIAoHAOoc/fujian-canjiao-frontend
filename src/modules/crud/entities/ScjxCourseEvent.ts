import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_course_event", { schema: "fujiancanjiao" })
export class ScjxCourseEvent {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", { name: "event_name", comment: "案例名称", length: 128 })
  eventName: string;

  @Column("int", { name: "features_id", comment: "特征" })
  featuresId: number;

  @Column("datetime", {
    name: "create_time",
    nullable: true,
    comment: "创建时间",
  })
  createTime: Date | null;

  @Column("int", { name: "type_id", comment: "事件类型" })
  typeId: number;
}
