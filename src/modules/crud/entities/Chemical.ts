import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Index("IDX_b0978d04fd0a03ca93abb0c610", ["name"], { unique: true })
@Index("IDX_f56e6b7a0668cd377f596d69e4", ["casNo"], { unique: true })
@Index("IDX_68c1c6605470bb0f7ba53a6016", ["ecNo"], { unique: true })
@Index("IDX_52a33f8ba2d69fe96f833d753e", ["name", "casNo", "ecNo"], {
  unique: true,
})
@Entity("chemical", { schema: "fujiancanjiao" })
export class Chemical {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "ID" })
  id: number;

  @Column("varchar", {
    name: "name",
    nullable: true,
    unique: true,
    comment: "中文名称",
    length: 255,
  })
  name: string | null;

  @Column("varchar", {
    name: "cas_no",
    nullable: true,
    unique: true,
    comment: "CAS号",
    length: 255,
  })
  casNo: string | null;

  @Column("varchar", {
    name: "ec_no",
    nullable: true,
    unique: true,
    comment: "EINECS号",
    length: 255,
  })
  ecNo: string | null;

  @Column("varchar", {
    name: "synonyms",
    nullable: true,
    comment: "中文别名",
    length: 255,
  })
  synonyms: string | null;

  @Column("varchar", {
    name: "name_en",
    nullable: true,
    comment: "英文名称",
    length: 255,
  })
  nameEn: string | null;

  @Column("varchar", {
    name: "mf",
    nullable: true,
    comment: "分子式",
    length: 255,
  })
  mf: string | null;

  @Column("varchar", {
    name: "mw",
    nullable: true,
    comment: "分子量",
    length: 255,
  })
  mw: string | null;

  @Column("varchar", {
    name: "form",
    nullable: true,
    comment: "外观与性状",
    length: 255,
  })
  form: string | null;

  @Column("varchar", {
    name: "physical_state",
    nullable: true,
    comment: "物理状态",
    length: 255,
  })
  physicalState: string | null;

  @Column("varchar", {
    name: "color",
    nullable: true,
    comment: "颜色",
    length: 255,
  })
  color: string | null;

  @Column("varchar", {
    name: "odour",
    nullable: true,
    comment: "气味",
    length: 255,
  })
  odour: string | null;

  @Column("varchar", {
    name: "ph",
    nullable: true,
    comment: "pH值",
    length: 255,
  })
  ph: string | null;

  @Column("varchar", {
    name: "melting_point",
    nullable: true,
    comment: "熔点",
    length: 255,
  })
  meltingPoint: string | null;

  @Column("varchar", {
    name: "boiling_point",
    nullable: true,
    comment: "沸点",
    length: 255,
  })
  boilingPoint: string | null;

  @Column("varchar", {
    name: "relative_density",
    nullable: true,
    comment: "相对密度",
    length: 255,
  })
  relativeDensity: string | null;

  @Column("varchar", {
    name: "relative_vapour_density",
    nullable: true,
    comment: "相对蒸汽密度",
    length: 255,
  })
  relativeVapourDensity: string | null;

  @Column("varchar", {
    name: "vapour_pressure",
    nullable: true,
    comment: "饱和蒸汽压",
    length: 255,
  })
  vapourPressure: string | null;

  @Column("varchar", {
    name: "critical_temp",
    nullable: true,
    comment: "临界温度(℃)",
    length: 255,
  })
  criticalTemp: string | null;

  @Column("varchar", {
    name: "critical_pressure",
    nullable: true,
    comment: "临界压力(MPa)",
    length: 255,
  })
  criticalPressure: string | null;

  @Column("varchar", {
    name: "logp",
    nullable: true,
    comment: "LogP",
    length: 255,
  })
  logp: string | null;

  @Column("varchar", {
    name: "flash_point",
    nullable: true,
    comment: "闪点(℃)",
    length: 255,
  })
  flashPoint: string | null;

  @Column("varchar", {
    name: "autoignition_temp",
    nullable: true,
    comment: "引燃温度(℃)",
    length: 255,
  })
  autoignitionTemp: string | null;

  @Column("varchar", {
    name: "combustion_heat",
    nullable: true,
    comment: "燃烧热(kJ/mol)",
    length: 255,
  })
  combustionHeat: string | null;

  @Column("varchar", {
    name: "lel",
    nullable: true,
    comment: "爆炸下限(%)",
    length: 255,
  })
  lel: string | null;

  @Column("varchar", {
    name: "uel",
    nullable: true,
    comment: "爆炸上限(%)",
    length: 255,
  })
  uel: string | null;

  @Column("varchar", {
    name: "solubility",
    nullable: true,
    comment: "溶解性",
    length: 255,
  })
  solubility: string | null;

  @Column("varchar", {
    name: "max_quantity",
    nullable: true,
    comment: "风险物质的最大存在量",
    length: 255,
  })
  maxQuantity: string | null;

  @Column("varchar", {
    name: "threshold_quantity",
    nullable: true,
    comment: "风险物质的临界量",
    length: 255,
  })
  thresholdQuantity: string | null;

  @Column("varchar", {
    name: "quantity_ratio",
    nullable: true,
    comment: "风险物质的最大存在量与临界值的比值",
    length: 255,
  })
  quantityRatio: string | null;

  @Column("varchar", {
    name: "lc50",
    nullable: true,
    comment: "半致死浓度(mg/m3)",
    length: 255,
  })
  lc50: string | null;

  @Column("varchar", {
    name: "idlh",
    nullable: true,
    comment: "立即威胁生命和健康浓度(mg/m3)",
    length: 255,
  })
  idlh: string | null;

  @Column("varchar", {
    name: "oel_mac",
    nullable: true,
    comment: "职业接触限值-最高容许浓度(mg/m3)",
    length: 255,
  })
  oelMac: string | null;

  @Column("varchar", {
    name: "oel_pc_stel",
    nullable: true,
    comment: "职业接触限值-短时间接触容许浓度(mg/m3)",
    length: 255,
  })
  oelPcStel: string | null;

  @Column("varchar", {
    name: "oel_pc_twa",
    nullable: true,
    comment: "职业接触限值-时间加权平均容许浓度(mg/m3)",
    length: 255,
  })
  oelPcTwa: string | null;

  @Column("varchar", {
    name: "oel_cahe",
    nullable: true,
    comment: "职业接触限值-临界不良健康效应(mg/m3)",
    length: 255,
  })
  oelCahe: string | null;

  @Column("varchar", {
    name: "odor_threshold",
    nullable: true,
    comment: "嗅阈值(ppm)",
    length: 255,
  })
  odorThreshold: string | null;

  @Column("varchar", {
    name: "fugitive_emission_limit",
    nullable: true,
    comment: "厂界大气污染物无组织排放限值",
    length: 255,
  })
  fugitiveEmissionLimit: string | null;

  @Column("varchar", {
    name: "mir",
    nullable: true,
    comment: "最大增量反应活性MIR",
    length: 255,
  })
  mir: string | null;

  @Column("varchar", {
    name: "hazard_class",
    nullable: true,
    comment: "危险性分类",
    length: 255,
  })
  hazardClass: string | null;

  @Column("varchar", {
    name: "iarc",
    nullable: true,
    comment: "致癌物类别IARC",
    length: 255,
  })
  iarc: string | null;

  @Column("text", { name: "synonyms_en", nullable: true, comment: "英文别名" })
  synonymsEn: string | null;

  @Column("double", {
    name: "pac1",
    nullable: true,
    comment: "PAC-1(mg/m3)",
    precision: 22,
  })
  pac1: number | null;

  @Column("double", {
    name: "pac2",
    nullable: true,
    comment: "PAC-2(mg/m3)",
    precision: 22,
  })
  pac2: number | null;

  @Column("double", {
    name: "pac3",
    nullable: true,
    comment: "PAC-3(mg/m3)",
    precision: 22,
  })
  pac3: number | null;

  @Column("enum", {
    name: "odor_intensity_type",
    nullable: true,
    comment: "臭气强度公式类型",
    enum: ["1", "2"],
  })
  odorIntensityType: "1" | "2" | null;

  @Column("double", {
    name: "constant_k",
    nullable: true,
    comment: "k常数",
    precision: 22,
  })
  constantK: number | null;

  @Column("double", {
    name: "constant_a",
    nullable: true,
    comment: "a常数",
    precision: 22,
  })
  constantA: number | null;
}
