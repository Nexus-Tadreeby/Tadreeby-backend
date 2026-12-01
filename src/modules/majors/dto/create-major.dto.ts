import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreateMajorDto {
    @ApiProperty({
        example: 'Software Engineering',
        description: 'Major name',
    })
    @IsString()
    @IsNotEmpty()
    name!: string;

    @ApiProperty({
        example: 1,
        description: 'University ID',
    })
    @IsInt()
    @Min(1)
    universityId!: number;
}