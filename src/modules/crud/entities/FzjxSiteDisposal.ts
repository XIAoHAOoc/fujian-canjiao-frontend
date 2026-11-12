import { Column, Entity } from "typeorm";

@Entity("fzjx_site_disposal", { schema: "fujiancanjiao" })
export class FzjxSiteDisposal {
  @Column("int", { primary: true, name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "site_image",
    nullable: true,
    comment: "现场处置_效果动态图",
    length: 255,
  })
  siteImage: string | null;

  @Column("varchar", {
    name: "site_location",
    nullable: true,
    comment: "现场处置_效果动态图经纬度",
    length: 255,
  })
  siteLocation: string | null;

  @Column("varchar", {
    name: "site_scope_image",
    nullable: true,
    comment: "现场处置距离图片",
    length: 255,
  })
  siteScopeImage: string | null;

  @Column("varchar", {
    name: "site_distance",
    nullable: true,
    comment: "现场处置距离数字数组",
    length: 255,
  })
  siteDistance: string | null;

  @Column("varchar", {
    name: "proposal_details",
    nullable: true,
    comment: "制定方案内容",
    length: 255,
  })
  proposalDetails: string | null;

  @Column("varchar", {
    name: "proposal_image",
    nullable: true,
    comment: "制定方案图片",
    length: 255,
  })
  proposalImage: string | null;

  @Column("varchar", {
    name: "proposal_book",
    nullable: true,
    comment: "制定方案册子图片",
    length: 255,
  })
  proposalBook: string | null;

  @Column("varchar", {
    name: "material_details",
    nullable: true,
    comment: "调用物资内容",
    length: 255,
  })
  materialDetails: string | null;

  @Column("varchar", {
    name: "material_image",
    nullable: true,
    comment: "调用物资图片",
    length: 255,
  })
  materialImage: string | null;

  @Column("varchar", {
    name: "disposal_details",
    nullable: true,
    comment: "开展处置内容",
    length: 255,
  })
  disposalDetails: string | null;

  @Column("varchar", {
    name: "disposal_image_a",
    nullable: true,
    comment: "开展处置流程图片a",
    length: 255,
  })
  disposalImageA: string | null;

  @Column("varchar", {
    name: "disposal_location_a",
    nullable: true,
    comment: "开展处置流程图片a经纬度",
    length: 255,
  })
  disposalLocationA: string | null;

  @Column("varchar", {
    name: "disposal_image_b",
    nullable: true,
    comment: "开展处置流程图片b",
    length: 255,
  })
  disposalImageB: string | null;

  @Column("varchar", {
    name: "disposal_location_b",
    nullable: true,
    comment: "开展处置流程图片b经纬度",
    length: 255,
  })
  disposalLocationB: string | null;

  @Column("varchar", {
    name: "disposal_image_c",
    nullable: true,
    comment: "开展处置流程图片c",
    length: 255,
  })
  disposalImageC: string | null;

  @Column("varchar", {
    name: "disposal_location_c",
    nullable: true,
    comment: "开展处置流程图片c经纬度",
    length: 255,
  })
  disposalLocationC: string | null;

  @Column("varchar", {
    name: "disposal_image_d",
    nullable: true,
    comment: "开展处置流程图片d",
    length: 255,
  })
  disposalImageD: string | null;

  @Column("varchar", {
    name: "disposal_location_d",
    nullable: true,
    comment: "开展处置流程图片d经纬度",
    length: 255,
  })
  disposalLocationD: string | null;
}
