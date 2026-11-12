import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_course_group", { schema: "fujiancanjiao" })
export class ScjxCourseGroup {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "course_id", nullable: true, comment: "课程ID" })
  courseId: number | null;

  @Column("int", { name: "group_id", nullable: true, comment: "组ID" })
  groupId: number | null;
}
