//应急隔离物质
import { ApiProperty } from "@nestjs/swagger";
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, JoinTable, OneToOne, OneToMany } from "typeorm";

@Entity()
export class EmergencyManual {
    @ApiProperty({ description: '主键ID', example: '' })
    @PrimaryGeneratedColumn({ comment: "主键ID" })
    id: number;

    @ApiProperty({ description: '编号', example: '' })
    @Column({ name: "number", nullable: false, comment: "编号" })
    number: number;

    @ApiProperty({ description: '准则', example: '' })
    @Column({ name: "principle", nullable: false, comment: "准则" })
    principle: string;

    @ApiProperty({ description: '物质英文名', required: false, example: '' })
    @Column({ name: "name", nullable: true, comment: "物质英文名" })
    name: string;

    @ApiProperty({ description: '物质中文名', required: false, example: '' })
    @Column({ name: "name_zh", nullable: true, comment: "物质中文名" })
    nameZh: string;

    @ApiProperty({ description: '泄露类型(1,小型 2,大型)', required: false, example: '' })
    @Column({ name: "small_leak_isolation", nullable: false, comment: "泄露类型(1,小型 2,大型)", default: 1 })
    leakageType: number;

    @ApiProperty({ description: '疏散类型(1,隔离 2,保护)', required: false, example: '' })
    @Column({ name: "evacuation_type", nullable: false, comment: "疏散类型(1,隔离 2,保护)", default: 1 })
    evacuationType: number;

    @ApiProperty({ description: '日期类型(1,日间 2,夜间)', required: false, example: '' })
    @Column({ name: "time_type", nullable: true, comment: "日期类型(1,日间 2,夜间)"})
    timeType: number;

    @ApiProperty({ description: '风速类型(1,低风速 2,中风速 3,高风速)', required: false, example: '' })
    @Column({ name: "wind_speed_type", nullable: true, comment: "风速类型(1,低风速 2,中风速 3,高风速)" })
    windSpeedType: number;

    @ApiProperty({ description: '容器(1,铁路储车 2,公路槽车 3,农业储车 4,多个吨钢瓶 5,多个小型钢瓶)', required: false, example: '' })
    @Column({ name: "container", nullable: true, comment: "容器(1,铁路储车 2,公路槽车 3,农业储车 4,多个吨钢瓶 5,多个小型钢瓶)" })
    container: number;

    @ApiProperty({ description: '距离(m)', required: true, example: '' })
    @Column({ name: "distance", nullable: false, comment: "距离(m)" })
    distance: number;

}
