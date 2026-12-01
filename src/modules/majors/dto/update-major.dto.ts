import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateMajorDto {
    @ApiPropertyOptional({
        example: 'Computer Science',
        description: 'Updated major name',
    })
    name?: string;

    @ApiPropertyOptional({
        example: false,
        description: 'Major active status',
    })
    isActive?: boolean;
}