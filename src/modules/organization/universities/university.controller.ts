import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpStatus,
  HttpCode,
  UseInterceptors,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { UniversityService } from './university.service';
import {
  createUniversitySchema,
  type CreateUniversitySchemaDto
} from './validation/create-university.validation';
import {
  updateUniversitySchema,
  type UpdateUniversitySchemaDto
} from './validation/update-university.validation';
import {
  UniversityQuerySchema,
  type UniversityQueryType
} from './validation/university-query.validation';
import { PaginationInterceptor } from 'src/common/interceptors/pagination.interceptor';
import type { ApiSuccessResponse, ApiPaginationSuccessResponse, authedUserType } from 'src/common/types/unifiedType.types';
import { University, UserRole } from '@prisma/client';
import { ZodValidationPipe } from 'src/common/pipes/zod.pipe';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { StudentRestrictedGuard } from 'src/common/guards/student-restricted.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AuthedUser } from 'src/common/decorators/authedUser.decorator';
import { IsPublic } from 'src/common/decorators/isPublic.decorator';


@ApiTags('Universities')
// @ApiBearerAuth()
// @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
@Controller('universities')
export class UniversityController {
  constructor(private readonly universityService: UniversityService) { }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Get()
  @Roles([UserRole.SUPER_ADMIN, UserRole.UNIVERSITY_ADMIN, UserRole.UNIVERSITY_SUPERVISOR])
  @ApiOperation({
    summary: 'Get all universities with search, filters & pagination',
    description: 'Supports searching by name, shortCode, email, or description. Filter by status, location, and phone.'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns paginated list of universities',
  })
  @UseInterceptors(PaginationInterceptor)
  async findAll(
    @Query(new ZodValidationPipe(UniversityQuerySchema))
    query: UniversityQueryType,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiPaginationSuccessResponse<University>> {
    console.log(`👤 ${user.email} (${user.role}) is fetching universities`);
    console.log('🔍 Query:', query);

    const result = await this.universityService.findAll(query);
  
    let message: string | undefined;




    if (result.data.length === 0) {
      if (query.search) {
        message = `No universities found matching "${query.search}"`;
      } else if (query.location) {
        message = `No universities found in "${query.location}"`;
      } else if (query.isActive === false) {
        message = 'No inactive universities found';
      } else if (query.isActive === true) {
        message = 'No active universities found';
      }
      else {
        message = 'No universities found';
      }

    }

    // if (result.data.length === 0) {
    //   console.log('✅ No data found, returning with message');
    //   let message = 'No universities found';
    //   if (query.search) {
    //     message = `No universities found matching "${query.search}"`;
    //   } else if (query.location) {
    //     message = `No universities found in "${query.location}"`;
    //   } else if (query.isActive === false) {
    //     message = 'No inactive universities found';
    //   }

    //   return {
    //     success: true,
    //     data: result.data,
    //     meta: result.meta,
    //     message: message, 
    //   };
    // }

    return {
      success: true,
      data: result.data,
      meta: result.meta,
      message:message
     
    };
  }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Post("create-university")
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new university' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'University created successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'University already exists',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Unauthorized',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Forbidden - Insufficient permissions',
  })
  async create(
    @Body(new ZodValidationPipe(createUniversitySchema))
    createUniversityDto: CreateUniversitySchemaDto,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiSuccessResponse<University>> {
    console.log(`👤 ${user.email} (${user.role}) is creating a university`);

    const data = await this.universityService.create(createUniversityDto);

    return {
      success: true,
      data,
    };
  }


  // @Get('options')
  // @IsPublic(true)
  // @ApiOperation({
  //   summary: 'Get active universities for selection',
  // })
  // async findActiveOptions(
  //   @Query('search') search?: string,
  // ) {
  //   const data = await this.universityService.findActiveOptions(search);

  //   return {
  //     success: true,
  //     data,
  //   };
  // }

  @Get('options')
  @IsPublic(true)
  @ApiOperation({
    summary: 'Get active universities for selection',
  })
  async findActiveOptions() {
    const data = await this.universityService.findActiveOptions();

    return {
      success: true,
      data,
    };
  }



  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Get(':id')
  @Roles([UserRole.SUPER_ADMIN, UserRole.UNIVERSITY_ADMIN, UserRole.UNIVERSITY_SUPERVISOR])
  @ApiOperation({ summary: 'Get university by ID with details' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns university details',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'University not found',
  })
  async findOne(
    @Param('id') id: string,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiSuccessResponse<University>> {
    console.log(`👤 ${user.email} (${user.role}) is fetching university ${id}`);

    if (user.role !== UserRole.SUPER_ADMIN && user.universityId !== +id) {
      throw new ForbiddenException('You can only view your own university');
    }

    const data = await this.universityService.findOne(+id);

    return {
      success: true,
      data,
    };
  }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Get(':id/statistics')
  @Roles([UserRole.SUPER_ADMIN, UserRole.UNIVERSITY_ADMIN])
  @ApiOperation({ summary: 'Get university statistics' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns university statistics',
  })
  async getStatistics(
    @Param('id') id: string,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiSuccessResponse<any>> {
    console.log(`👤 ${user.email} (${user.role}) is fetching statistics for university ${id}`);

    // Check if user has access to this university's statistics
    if (user.role !== UserRole.SUPER_ADMIN && user.universityId !== +id) {
      throw new ForbiddenException('You can only view statistics for your own university');
    }

    const data = await this.universityService.getUniversityStatistics(+id);

    return {
      success: true,
      data,
    };
  }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Patch(':id')
  @Roles([UserRole.SUPER_ADMIN, UserRole.UNIVERSITY_ADMIN])
  @ApiOperation({ summary: 'Update university' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'University updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'University not found',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'University name or shortCode already exists',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'You can only update your own university',
  })
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUniversitySchema))
    updateUniversityDto: UpdateUniversitySchemaDto,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiSuccessResponse<University>> {
    console.log(`👤 ${user.email} (${user.role}) is updating university ${id}`);

    //  Ownership check: Only SUPER_ADMIN or the university's admin can update
    if (user.role !== UserRole.SUPER_ADMIN && user.universityId !== +id) {
      throw new ForbiddenException('You can only update your own university');
    }

    const data = await this.universityService.update(+id, updateUniversityDto, user);

    return {
      success: true,
      data,
    };
  }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Patch(':id/deactivate')
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate university (soft delete)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'University deactivated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'University not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can deactivate universities',
  })
  async deactivate(
    @Param('id') id: string,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiSuccessResponse<University>> {
    console.log(`👤 ${user.email} (${user.role}) is deactivating university ${id}`);

    const data = await this.universityService.deactivate(+id);

    return {
      success: true,
      data,
    };
  }





  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Get('search')
  @ApiOperation({
    summary: 'Search universities by name or shortCode',
    description: 'Search universities by name, shortCode, email, or description with pagination',
  })
  @ApiQuery({ name: 'q', type: 'string', description: 'Search query' })
  @ApiQuery({ name: 'page', type: 'number', required: false, description: 'Page number', example: 1 })
  @ApiQuery({ name: 'limit', type: 'number', required: false, description: 'Items per page', example: 10 })
  @ApiResponse({
    status: HttpStatus.OK,
    schema: {
      example: {
        success: true,
        data: [
          {
            id: 1,
            name: 'Islamic University of Gaza',
            shortCode: 'IUG',
            email: 'info@iugaza.edu.ps',
            phone: '+9708288888',
            location: 'Gaza City, Palestine',
            description: 'Leading university in Gaza Strip',
            logo: null,
            isActive: true,
            createdAt: '2026-06-28T10:00:00.000Z',
            updatedAt: '2026-06-28T10:00:00.000Z',
            _count: {
              users: 150,
              students: 120,
              supervisors: 25,
              internships: 45,
            },
          },
        ],
        meta: {
          page: 1,
          limit: 10,
          total: 25,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      },
    },
  })
  @UseInterceptors(PaginationInterceptor)
  async search(
    @AuthedUser() user: authedUserType,
    @Query('q') q: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    console.log(`👤 ${user.email} (${user.role}) is searching universities with query: ${q}`);

    if (!q || q.trim().length === 0) {
      throw new BadRequestException('Search query "q" is required');
    }

    const pageNumber = page ? parseInt(page, 10) : 1;
    const limitNumber = limit ? parseInt(limit, 10) : 10;

    if (isNaN(pageNumber) || pageNumber < 1) {
      throw new BadRequestException('Page must be a positive number');
    }

    if (isNaN(limitNumber) || limitNumber < 1 || limitNumber > 100) {
      throw new BadRequestException('Limit must be between 1 and 100');
    }


    const result = await this.universityService.search({
      q: q || '',
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 10,
    });

    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Patch(':id/activate')
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate university' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'University activated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'University not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can activate universities',
  })
  async activate(
    @Param('id') id: string,
    @AuthedUser() user: authedUserType,
  ): Promise<ApiSuccessResponse<University>> {
    console.log(`👤 ${user.email} (${user.role}) is activating university ${id}`);

    const data = await this.universityService.activate(+id);

    return {
      success: true,
      data,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, StudentRestrictedGuard)
  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete university (hard delete - use with caution)' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'University deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'University not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can delete universities',
  })
  async remove(
    @Param('id') id: string,
    @AuthedUser() user: any,
  ): Promise<void> {
    console.log(`👤 ${user.email} (${user.role}) is deleting university ${id}`);

    await this.universityService.remove(+id);
  }
}