import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { MajorsService } from './majors.service';
import { CreateMajorDto } from './dto/create-major.dto';
import { UpdateMajorDto } from './dto/update-major.dto';

import { Roles } from '../../common/decorators/roles.decorator';
import { IsPublic } from '../../common/decorators/isPublic.decorator';
import { UserRole } from '@prisma/client';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { QueryMajorDto } from './dto/query-major.dto';

@ApiTags('Majors')
@Controller('majors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MajorsController {
  constructor(private readonly majorsService: MajorsService) { }

  // @Get()
  // @IsPublic(true)
  // @ApiOperation({ summary: 'Get active majors by university' })
  // async findAll(
  //   @Query('universityId', ParseIntPipe) universityId: number,
  // ) {
  //   const data = await this.majorsService.findAll({ universityId });

  //   return {
  //     success: true,
  //     data,
  //   };
  // }


  @Get()
  @IsPublic(true)
  @ApiOperation({ summary: 'Get active majors by university' })
  @ApiQuery({
    name: 'universityId',
    required: true,
    type: Number,
    example: 1,
    description: 'University ID',
  })
  async findAll(
    @Query() query: QueryMajorDto,
    @Query('universityId', ParseIntPipe) universityId: number,
    @Req() req : Request & {
      user?: {role? : string}
    }
  ) {

    const  isAdmin = req.user?.role === 'SUPER_ADMIN'

    // const finalIsActive = isAdmin
    // ? (query.isActive === undefined ? undefined : query.isActive === true)
    // : true

    const finalIsActive = isAdmin ? query.isActive : true

    const data = await this.majorsService.findAll({ 
      ...query , 
      universityId,
      isActive : finalIsActive
     });

    return {
      success: true,
      data,
    };
  }



  @Post()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a major' })
  async create(@Body() dto: CreateMajorDto) {
    const data = await this.majorsService.create(dto);

    return {
      success: true,
      data,
    };
  }

  @Patch(':id')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a major' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMajorDto,
  ) {
    const data = await this.majorsService.update(id, dto);

    return {
      success: true,
      data,
    };
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Deactivate a major' })
  async remove(@Param('id', ParseIntPipe) id: number) {
    const data = await this.majorsService.remove(id);

    return {
      success: true,
      data,
    };
  }
}