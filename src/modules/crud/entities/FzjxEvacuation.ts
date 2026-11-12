import { Column, Entity } from "typeorm";

@Entity("fzjx_evacuation", { schema: "fujiancanjiao" })
export class FzjxEvacuation {
  @Column("int", { primary: true, name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "evacuation_image",
    nullable: true,
    comment: "疏散撤离_效果动态图",
    length: 255,
  })
  evacuationImage: string | null;

  @Column("varchar", {
    name: "evacuation_location",
    nullable: true,
    comment: "疏散撤离_效果动态图经纬度",
    length: 255,
  })
  evacuationLocation: string | null;

  @Column("varchar", {
    name: "evacuation_scope_details",
    nullable: true,
    comment: "疏散和撤离范围内容",
    length: 255,
  })
  evacuationScopeDetails: string | null;

  @Column("varchar", {
    name: "evacuation_scope_image_a",
    nullable: true,
    comment: "疏散和撤离范围图片a",
    length: 255,
  })
  evacuationScopeImageA: string | null;

  @Column("varchar", {
    name: "evacuation_scope_image_b",
    nullable: true,
    comment: "疏散和撤离范围图片b",
    length: 255,
  })
  evacuationScopeImageB: string | null;

  @Column("varchar", {
    name: "evacuation_scope_image_c",
    nullable: true,
    comment: "疏散和撤离范围图片c",
    length: 255,
  })
  evacuationScopeImageC: string | null;

  @Column("varchar", {
    name: "evacuation_scope_image_d",
    nullable: true,
    comment: "疏散和撤离范围图片d",
    length: 255,
  })
  evacuationScopeImageD: string | null;

  @Column("varchar", {
    name: "evacuation_distance",
    nullable: true,
    comment: "疏散和撤离范围距离数字数组",
    length: 255,
  })
  evacuationDistance: string | null;

  @Column("varchar", {
    name: "inflection_details",
    nullable: true,
    comment: "确定隔离点和疏散路线的内容",
    length: 255,
  })
  inflectionDetails: string | null;

  @Column("varchar", {
    name: "inflection_point",
    nullable: true,
    comment: "确定隔离点和疏散路线的图片左上角坐标",
    length: 255,
  })
  inflectionPoint: string | null;

  @Column("varchar", {
    name: "inflection_image_a",
    nullable: true,
    comment: "确定隔离点和疏散路线的图片a",
    length: 255,
  })
  inflectionImageA: string | null;

  @Column("varchar", {
    name: "inflection_image_b",
    nullable: true,
    comment: "确定隔离点和疏散路线的图片b",
    length: 255,
  })
  inflectionImageB: string | null;

  @Column("varchar", {
    name: "inflection_image_c",
    nullable: true,
    comment: "确定隔离点和疏散路线的图片c",
    length: 255,
  })
  inflectionImageC: string | null;

  @Column("varchar", {
    name: "inflection_image_d",
    nullable: true,
    comment: "确定隔离点和疏散路线的图片d",
    length: 255,
  })
  inflectionImageD: string | null;

  @Column("varchar", {
    name: "quarantine_details",
    nullable: true,
    comment: "隔离与撤离的内容",
    length: 255,
  })
  quarantineDetails: string | null;

  @Column("varchar", {
    name: "quarantine_image_a",
    nullable: true,
    comment: "隔离与撤离的图片a",
    length: 255,
  })
  quarantineImageA: string | null;

  @Column("varchar", {
    name: "quarantine_image_b",
    nullable: true,
    comment: "隔离与撤离的图片b",
    length: 255,
  })
  quarantineImageB: string | null;

  @Column("varchar", {
    name: "quarantine_image_c",
    nullable: true,
    comment: "隔离与撤离的图片c",
    length: 255,
  })
  quarantineImageC: string | null;

  @Column("varchar", {
    name: "quarantine_image_d",
    nullable: true,
    comment: "隔离与撤离的图片d",
    length: 255,
  })
  quarantineImageD: string | null;
}
