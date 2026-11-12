import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("event", { schema: "fujiancanjiao" })
export class Event {
  @PrimaryGeneratedColumn({ type: "int", name: "event_id", comment: "id号" })
  eventId: number;

  @Column("varchar", {
    name: "event_type",
    nullable: true,
    comment: "事故类型",
    length: 255,
  })
  eventType: string | null;

  @Column("varchar", {
    name: "pollutant_type",
    nullable: true,
    comment: "典型污染物类别",
    length: 255,
  })
  pollutantType: string | null;

  @Column("varchar", {
    name: "scene_object",
    nullable: true,
    comment: "情景对象",
    length: 255,
  })
  sceneObject: string | null;

  @Column("varchar", {
    name: "pollution_type",
    nullable: true,
    comment: "环境污染类别",
    length: 255,
  })
  pollutionType: string | null;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "情景模拟名称",
    length: 255,
  })
  eventName: string | null;

  @Column("varchar", {
    name: "pollutant_name",
    nullable: true,
    comment: "污染物名称",
    length: 255,
  })
  pollutantName: string | null;

  @Column("varchar", {
    name: "cas",
    nullable: true,
    comment: "cas编号",
    length: 255,
  })
  cas: string | null;

  @Column("varchar", {
    name: "event_characteristic",
    nullable: true,
    comment: "\r\n事故特征",
    length: 255,
  })
  eventCharacteristic: string | null;

  @Column("varchar", {
    name: "event_time",
    nullable: true,
    comment: "事故时间",
    length: 255,
  })
  eventTime: string | null;

  @Column("varchar", {
    name: "event_location",
    nullable: true,
    comment: "事故位置",
    length: 255,
  })
  eventLocation: string | null;

  @Column("varchar", {
    name: "event_background",
    nullable: true,
    comment: "事件背景",
    length: 255,
  })
  eventBackground: string | null;

  @Column("varchar", {
    name: "consequence",
    nullable: true,
    comment: "造成后果",
    length: 255,
  })
  consequence: string | null;
}
