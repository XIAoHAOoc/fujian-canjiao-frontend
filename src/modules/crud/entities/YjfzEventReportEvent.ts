import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_event", { schema: "fujiancanjiao" })
export class YjfzEventReportEvent {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "organization",
    nullable: true,
    comment: "报告单位",
    length: 64,
  })
  organization: string | null;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "报告人姓名",
    length: 128,
  })
  name: string | null;

  @Column("datetime", {
    name: "happen_time",
    nullable: true,
    comment: "发生时间",
  })
  happenTime: Date | null;

  @Column("varchar", {
    name: "phone",
    nullable: true,
    comment: "电话",
    length: 16,
  })
  phone: string | null;

  @Column("varchar", {
    name: "duration",
    nullable: true,
    comment: "持续时间",
    length: 64,
  })
  duration: string | null;

  @Column("varchar", {
    name: "office",
    nullable: true,
    comment: "职务",
    length: 64,
  })
  office: string | null;

  @Column("varchar", {
    name: "location",
    nullable: true,
    comment: "事故地点",
    length: 128,
  })
  location: string | null;

  @Column("varchar", {
    name: "substance",
    nullable: true,
    comment: "泄露物质名称",
    length: 128,
  })
  substance: string | null;

  @Column("tinyint", {
    name: "is_risk",
    nullable: true,
    comment: "是否涉及危化物",
  })
  isRisk: number | null;

  @Column("varchar", {
    name: "chemicals",
    nullable: true,
    comment: "泄漏危险化学品名称（固、液、气）",
    length: 128,
  })
  chemicals: string | null;

  @Column("varchar", {
    name: "divulge",
    nullable: true,
    comment: "泄漏量、泄漏率",
    length: 128,
  })
  divulge: string | null;

  @Column("varchar", {
    name: "illustrate",
    nullable: true,
    comment: "毒性/易燃性",
    length: 128,
  })
  illustrate: string | null;

  @Column("varchar", {
    name: "eliminate",
    nullable: true,
    comment: "消除泄漏物质危害的物质名称",
    length: 128,
  })
  eliminate: string | null;

  @Column("int", { name: "death", nullable: true, comment: "死亡" })
  death: number | null;

  @Column("int", { name: "serious", nullable: true, comment: "重伤" })
  serious: number | null;

  @Column("int", { name: "minor", nullable: true, comment: "轻伤" })
  minor: number | null;

  @Column("varchar", {
    name: "equipment",
    nullable: true,
    comment: "设备受损",
    length: 64,
  })
  equipment: string | null;

  @Column("varchar", {
    name: "building",
    nullable: true,
    comment: "建筑物受损",
    length: 64,
  })
  building: string | null;

  @Column("varchar", {
    name: "property",
    nullable: true,
    comment: "财产受损",
    length: 64,
  })
  property: string | null;

  @Column("varchar", {
    name: "range",
    nullable: true,
    comment: "涉及范围",
    length: 64,
  })
  range: string | null;

  @Column("varchar", {
    name: "cause",
    nullable: true,
    comment: "事故发生原因及主要经过",
    length: 255,
  })
  cause: string | null;

  @Column("varchar", {
    name: "measure",
    nullable: true,
    comment: "已采取的措施",
    length: 255,
  })
  measure: string | null;

  @Column("varchar", {
    name: "road",
    nullable: true,
    comment: "周边道路情况",
    length: 255,
  })
  road: string | null;

  @Column("varchar", {
    name: "harmonize",
    nullable: true,
    comment: "与有关部门协调情况",
    length: 255,
  })
  harmonize: string | null;

  @Column("varchar", {
    name: "place",
    nullable: true,
    comment: "应急人员及设施到位情况",
    length: 255,
  })
  place: string | null;

  @Column("varchar", {
    name: "ready",
    nullable: true,
    comment: "应急物质准备情况",
    length: 255,
  })
  ready: string | null;

  @Column("varchar", {
    name: "explosions",
    nullable: true,
    comment: "火灾爆炸情况",
    length: 255,
  })
  explosions: string | null;

  @Column("varchar", {
    name: "pollution",
    nullable: true,
    comment: "环境污染情况",
    length: 255,
  })
  pollution: string | null;

  @Column("varchar", {
    name: "development",
    nullable: true,
    comment: "事态及次生或衍生事态发展情况预测",
    length: 255,
  })
  development: string | null;

  @Column("varchar", {
    name: "weather",
    nullable: true,
    comment: "天气状况",
    length: 255,
  })
  weather: string | null;

  @Column("datetime", {
    name: "report_time",
    nullable: true,
    comment: "填报时间",
  })
  reportTime: Date | null;
}
