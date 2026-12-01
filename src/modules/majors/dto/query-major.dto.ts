import { IsOptional, IsString, IsInt } from "class-validator";
import { Type , Transform } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class QueryMajorDto {

    @ApiPropertyOptional({ example : 1})
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    universityId?: number;

    @ApiPropertyOptional({ example: 'Software' })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({ example: true })
    @IsOptional()
    @Transform(({ value }) => value === 'true' ? true : value === 'fasle' ? false : undefined)
    isActive?: boolean
}