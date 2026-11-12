import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_monitoring", { schema: "fujiancanjiao" })
export class YjfzEventReportMonitoring {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "event",
    nullable: true,
    comment: "事件名称",
    length: 255,
  })
  event: string | null;

  @Column("tinyint", {
    name: "air",
    nullable: true,
    comment: "环境空气",
    width: 1,
  })
  air: boolean | null;

  @Column("tinyint", {
    name: "exhaust_gas",
    nullable: true,
    comment: "废气",
    width: 1,
  })
  exhaustGas: boolean | null;

  @Column("tinyint", {
    name: "surface_water",
    nullable: true,
    comment: "地表水",
    width: 1,
  })
  surfaceWater: boolean | null;

  @Column("tinyint", {
    name: "ground_water",
    nullable: true,
    comment: "地下水",
    width: 1,
  })
  groundWater: boolean | null;

  @Column("tinyint", {
    name: "sewage",
    nullable: true,
    comment: "污水",
    width: 1,
  })
  sewage: boolean | null;

  @Column("tinyint", {
    name: "soil",
    nullable: true,
    comment: "土壤",
    width: 1,
  })
  soil: boolean | null;

  @Column("tinyint", {
    name: "solid_waste",
    nullable: true,
    comment: "固废",
    width: 1,
  })
  solidWaste: boolean | null;

  @Column("varchar", {
    name: "methods",
    nullable: true,
    comment: "分析方法",
    length: 128,
  })
  methods: string | null;

  @Column("varchar", {
    name: "equipment",
    nullable: true,
    comment: "仪器设备",
    length: 128,
  })
  equipment: string | null;

  @Column("varchar", {
    name: "standards",
    nullable: true,
    comment: "评价标准",
    length: 128,
  })
  standards: string | null;

  @Column("varchar", {
    name: "conclusion",
    nullable: true,
    comment: "结论与建议",
    length: 255,
  })
  conclusion: string | null;

  @Column("varchar", {
    name: "wind_speed",
    nullable: true,
    comment: "风速",
    length: 32,
  })
  windSpeed: string | null;

  @Column("varchar", {
    name: "wind_direction",
    nullable: true,
    comment: "风向",
    length: 16,
  })
  windDirection: string | null;

  @Column("varchar", {
    name: "temperature",
    nullable: true,
    comment: "温度",
    length: 16,
  })
  temperature: string | null;

  @Column("varchar", {
    name: "water_speed",
    nullable: true,
    comment: "水速",
    length: 32,
  })
  waterSpeed: string | null;

  @Column("varchar", {
    name: "water_temperature",
    nullable: true,
    comment: "水温",
    length: 16,
  })
  waterTemperature: string | null;

  @Column("varchar", {
    name: "atmospheric",
    nullable: true,
    comment: "大气压",
    length: 32,
  })
  atmospheric: string | null;

  @Column("varchar", {
    name: "form_filler",
    nullable: true,
    comment: "填表人",
    length: 64,
  })
  formFiller: string | null;

  @Column("varchar", {
    name: "reviewer",
    nullable: true,
    comment: "审核人",
    length: 32,
  })
  reviewer: string | null;

  @Column("datetime", {
    name: "form_time",
    nullable: true,
    comment: "填表时间",
  })
  formTime: Date | null;
}
