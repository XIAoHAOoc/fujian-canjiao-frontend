import { Column, Entity } from "typeorm";

@Entity("scjx_response_grading", { schema: "fujiancanjiao" })
export class ScjxResponseGrading {
  @Column("int", { primary: true, name: "event_id", comment: "事故id" })
  eventId: number;

  @Column("varchar", {
    name: "scene_object",
    nullable: true,
    comment: "情景对象",
    length: 255,
  })
  sceneObject: string | null;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "事件名称",
    length: 255,
  })
  eventName: string | null;

  @Column("varchar", {
    name: "event_details",
    nullable: true,
    comment: "事件详情",
    length: 1024,
  })
  eventDetails: string | null;

  @Column("varchar", {
    name: "response_level",
    nullable: true,
    comment: "响应级别",
    length: 255,
  })
  responseLevel: string | null;

  @Column("varchar", {
    name: "level_analysis",
    nullable: true,
    comment: "响应解析",
    length: 2048,
  })
  levelAnalysis: string | null;

  @Column("varchar", {
    name: "response_level_one",
    nullable: true,
    comment: "1级响应级别",
    length: 255,
  })
  responseLevelOne: string | null;

  @Column("varchar", {
    name: "response_level_two",
    nullable: true,
    comment: "2级响应级别",
    length: 255,
  })
  responseLevelTwo: string | null;

  @Column("varchar", {
    name: "response_level_three",
    nullable: true,
    comment: "3级响应级别",
    length: 255,
  })
  responseLevelThree: string | null;

  @Column("varchar", {
    name: "response_level_four",
    nullable: true,
    comment: "4级响应级别",
    length: 255,
  })
  responseLevelFour: string | null;
}
