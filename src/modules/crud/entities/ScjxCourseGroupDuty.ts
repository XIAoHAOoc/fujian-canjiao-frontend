import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_course_group_duty", { schema: "fujiancanjiao" })
export class ScjxCourseGroupDuty {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", {
    name: "course_group_id",
    nullable: true,
    comment: "班级组别ID",
  })
  courseGroupId: number | null;

  @Column("int", { name: "duty_id", nullable: true, comment: "职责ID" })
  dutyId: number | null;
}
