import { Column, Entity } from "typeorm";

@Entity("scjx_notification_notice", { schema: "fujiancanjiao" })
export class ScjxNotificationNotice {
  @Column("int", { primary: true, name: "company_id", comment: "周边企业id" })
  companyId: number;

  @Column("int", {
    name: "report_id",
    nullable: true,
    comment: "信息报告与通报id",
  })
  reportId: number | null;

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
}
