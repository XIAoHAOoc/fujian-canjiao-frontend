import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_course", { schema: "fujiancanjiao" })
export class ScjxCourse {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "课程ID" })
  id: number;

  @Column("varchar", {
    name: "class_name",
    nullable: true,
    comment: "班级",
    length: 255,
  })
  className: string | null;

  @Column("varchar", {
    name: "course_name",
    nullable: true,
    comment: "课程名称",
    length: 255,
  })
  courseName: string | null;

  @Column("int", { name: "event_id", nullable: true, comment: "案例ID" })
  eventId: number | null;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "案例名称",
    length: 255,
  })
  eventName: string | null;

  @Column("datetime", {
    name: "create_date",
    nullable: true,
    comment: "创建时间",
  })
  createDate: Date | null;

  @Column("varchar", {
    name: "create_id",
    nullable: true,
    comment: "创建人ID",
    length: 36,
  })
  createId: string | null;
}
