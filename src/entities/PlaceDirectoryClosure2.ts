import { ApiProperty } from "@nestjs/swagger";
import { Entity, PrimaryColumn, Column, OneToOne, UpdateDateColumn, TreeParent, Tree, OneToMany, JoinColumn, ManyToOne, Index, Unique, CreateDateColumn } from "typeorm";

@Entity()
export class PlaceDirectoryClosure2 {
    @ApiProperty({ description: '主键idAncestor', example: '' })
    @PrimaryColumn("uuid", { comment: "主键ID", name: 'id_ancestor' })
    idAncestor: string;

    @ApiProperty({ description: '主键idDescendant', example: '' })
    @PrimaryColumn("uuid", { comment: "主键ID", name: 'id_descendant' })
    idDescendant: string;
}
