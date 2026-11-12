import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_action_log", { schema: "fujiancanjiao" })
export class ScjxActionLog {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "course_id", nullable: true, comment: "课程ID" })
  courseId: number | null;

  @Column("int", { name: "duty_id", nullable: true, comment: "职责ID" })
  dutyId: number | null;

  @Column("int", { name: "group_id", nullable: true, comment: "组别ID" })
  groupId: number | null;

  @Column("varchar", {
    name: "op_id",
    nullable: true,
    comment: "操作人员ID",
    length: 36,
  })
  opId: string | null;

  @Column("tinyint", {
    name: "is_teacher",
    nullable: true,
    comment: "1:教学人员；0：操作人员",
    width: 1,
  })
  isTeacher: boolean | null;

  @Column("tinyint", {
    name: "first",
    nullable: true,
    comment: "0:未操作；1：已操作   教学人员：开始",
    width: 1,
  })
  first: boolean | null;

  @Column("tinyint", {
    name: "second",
    nullable: true,
    comment: "0:未操作；1：已操作   教学人员：接到消息",
    width: 1,
  })
  second: boolean | null;

  @Column("tinyint", {
    name: "third",
    nullable: true,
    comment: "0:未操作；1：已操作   教学人员：成立小组",
    width: 1,
  })
  third: boolean | null;

  @Column("tinyint", {
    name: "fourth",
    nullable: true,
    comment: "0:未操作；1：已操作  教学人员： 组织专家研判",
    width: 1,
  })
  fourth: boolean | null;

  @Column("tinyint", {
    name: "fifth",
    nullable: true,
    comment: "0:未操作；1：已操作  教学人员：下达指令",
    width: 1,
  })
  fifth: boolean | null;

  @Column("tinyint", {
    name: "sixth",
    nullable: true,
    comment: "0:未操作；1：已操作   教学人员：应急终止",
    width: 1,
  })
  sixth: boolean | null;

  @Column("tinyint", {
    name: "seventh",
    nullable: true,
    comment: "0:未操作；1：已操作  教学人员：结束",
    width: 1,
  })
  seventh: boolean | null;

  @Column("tinyint", {
    name: "eighth",
    nullable: true,
    comment: "0:未操作；1：已操作",
    width: 1,
  })
  eighth: boolean | null;
}
