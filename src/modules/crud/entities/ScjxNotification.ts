import { Column, Entity } from "typeorm";

@Entity("scjx_notification", { schema: "fujiancanjiao" })
export class ScjxNotification {
  @Column("int", {
    primary: true,
    name: "report_id",
    comment: "信息报告与通报id",
  })
  reportId: number;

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
    name: "imformation_time",
    nullable: true,
    comment: "接收信息-发生时间",
    length: 255,
  })
  imformationTime: string | null;

  @Column("varchar", {
    name: "information_place",
    nullable: true,
    comment: "接收信息-地点",
    length: 255,
  })
  informationPlace: string | null;

  @Column("varchar", {
    name: "information_cause",
    nullable: true,
    comment: "接收信息-起因",
    length: 255,
  })
  informationCause: string | null;

  @Column("varchar", {
    name: "information_dead",
    nullable: true,
    comment: "接收信息-人员伤亡情况",
    length: 255,
  })
  informationDead: string | null;

  @Column("varchar", {
    name: "information_reporter",
    nullable: true,
    comment: "接收信息-报告人",
    length: 255,
  })
  informationReporter: string | null;

  @Column("varchar", {
    name: "information_phone",
    nullable: true,
    comment: "接收信息-联系方式",
    length: 255,
  })
  informationPhone: string | null;

  @Column("varchar", {
    name: "information_remark",
    nullable: true,
    comment: "接收信息-备注",
    length: 255,
  })
  informationRemark: string | null;

  @Column("varchar", {
    name: "inform_time",
    nullable: true,
    comment: "内部通知-发生时间",
    length: 255,
  })
  informTime: string | null;

  @Column("varchar", {
    name: "inform_place",
    nullable: true,
    comment: "内部通知-地点",
    length: 255,
  })
  informPlace: string | null;

  @Column("varchar", {
    name: "inform_material",
    nullable: true,
    comment: "内部通知-涉及物质",
    length: 255,
  })
  informMaterial: string | null;

  @Column("varchar", {
    name: "inform_remark",
    nullable: true,
    comment: "内部通知-备注",
    length: 255,
  })
  informRemark: string | null;

  @Column("varchar", {
    name: "frist_unit",
    nullable: true,
    comment: "初次上报-上报单位（多选）",
    length: 255,
  })
  fristUnit: string | null;

  @Column("varchar", {
    name: "frist_time",
    nullable: true,
    comment: "初次上报-发生时间",
    length: 255,
  })
  fristTime: string | null;

  @Column("varchar", {
    name: "frist_place",
    nullable: true,
    comment: "初次上报-地点",
    length: 255,
  })
  fristPlace: string | null;

  @Column("varchar", {
    name: "frist_cause",
    nullable: true,
    comment: "初次上报-事件起因",
    length: 255,
  })
  fristCause: string | null;

  @Column("varchar", {
    name: "frist_dead",
    nullable: true,
    comment: "初次上报-人员伤亡情况",
    length: 255,
  })
  fristDead: string | null;

  @Column("varchar", {
    name: "frist_range",
    nullable: true,
    comment: "初次上报-事件影响范围",
    length: 255,
  })
  fristRange: string | null;

  @Column("varchar", {
    name: "frist_report",
    nullable: true,
    comment: "初次上报-报告单位",
    length: 255,
  })
  fristReport: string | null;

  @Column("varchar", {
    name: "frist_phone",
    nullable: true,
    comment: "初次上报-联系方式",
    length: 255,
  })
  fristPhone: string | null;

  @Column("varchar", {
    name: "notice_company_time",
    nullable: true,
    comment: "周边通报-周边企业-时间",
    length: 255,
  })
  noticeCompanyTime: string | null;

  @Column("varchar", {
    name: "notice_company_place",
    nullable: true,
    comment: "周边通报-周边企业-地点",
    length: 255,
  })
  noticeCompanyPlace: string | null;

  @Column("varchar", {
    name: "notice_company_explain",
    nullable: true,
    comment: "周边通报-周边企业-情况说明",
    length: 255,
  })
  noticeCompanyExplain: string | null;

  @Column("varchar", {
    name: "notice_unit_time",
    nullable: true,
    comment: "周边通报-周边单位-时间",
    length: 255,
  })
  noticeUnitTime: string | null;

  @Column("varchar", {
    name: "notice_unit_place",
    nullable: true,
    comment: "周边通报-周边单位-地点",
    length: 255,
  })
  noticeUnitPlace: string | null;

  @Column("varchar", {
    name: "notice_unit_explain",
    nullable: true,
    comment: "周边通报-周边单位-情况说明",
    length: 255,
  })
  noticeUnitExplain: string | null;

  @Column("varchar", {
    name: "notice_resident_time",
    nullable: true,
    comment: "周边通报-周边居民-时间",
    length: 255,
  })
  noticeResidentTime: string | null;

  @Column("varchar", {
    name: "notice_resident_place",
    nullable: true,
    comment: "周边通报-周边居民-地点",
    length: 255,
  })
  noticeResidentPlace: string | null;

  @Column("varchar", {
    name: "notice_resident_explain",
    nullable: true,
    comment: "周边通报-周边居民-情况说明",
    length: 255,
  })
  noticeResidentExplain: string | null;

  @Column("varchar", {
    name: "continue_unit",
    nullable: true,
    comment: "事件续报-上报单位",
    length: 255,
  })
  continueUnit: string | null;

  @Column("varchar", {
    name: "continue_result",
    nullable: true,
    comment: "事件续报-处置结果",
    length: 255,
  })
  continueResult: string | null;

  @Column("varchar", {
    name: "final_unit",
    nullable: true,
    comment: "事件终报-上报单位",
    length: 255,
  })
  finalUnit: string | null;

  @Column("varchar", {
    name: "final_result",
    nullable: true,
    comment: "事件终报-处置结果",
    length: 255,
  })
  finalResult: string | null;

  @Column("varchar", {
    name: "final_loss",
    nullable: true,
    comment: "事件终报-造成损失",
    length: 255,
  })
  finalLoss: string | null;

  @Column("varchar", {
    name: "final_society",
    nullable: true,
    comment: "事件终报-社会影响",
    length: 255,
  })
  finalSociety: string | null;

  @Column("varchar", {
    name: "final_level",
    nullable: true,
    comment: "事件终报-事件等级",
    length: 255,
  })
  finalLevel: string | null;

  @Column("varchar", {
    name: "final_problem",
    nullable: true,
    comment: "事件终报-遗留问题",
    length: 255,
  })
  finalProblem: string | null;

  @Column("varchar", {
    name: "final_duty",
    nullable: true,
    comment: "事件终报-责任追究",
    length: 255,
  })
  finalDuty: string | null;

  @Column("varchar", {
    name: "final_report",
    nullable: true,
    comment: "事件终报-报告单位",
    length: 255,
  })
  finalReport: string | null;

  @Column("varchar", {
    name: "final_phone",
    nullable: true,
    comment: "事件终报-联系方式",
    length: 255,
  })
  finalPhone: string | null;

  @Column("varchar", {
    name: "final_remark",
    nullable: true,
    comment: "事件终报-备注",
    length: 255,
  })
  finalRemark: string | null;
}
