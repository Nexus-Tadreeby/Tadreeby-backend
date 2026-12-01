import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { DatabaseService } from '../../database/database.service';
import { CreateMajorDto } from './dto/create-major.dto';
import { UpdateMajorDto } from './dto/update-major.dto';
import { MajorQueryType } from './validation/major-query.validation';
import { QueryMajorDto } from './dto/query-major.dto';
import { contains } from 'class-validator';

@Injectable()
export class MajorsService {
    constructor(private readonly prisma: DatabaseService) { }

    // async findAll(query: MajorQueryType) {
    //     const { universityId, search } = query;

    //     return this.prisma.major.findMany({
    //         where: {
    //             universityId,
    //             isActive: true,
    //             ...(search && {
    //                 name: {
    //                     contains: search,
    //                     mode: 'insensitive',
    //                 },
    //             }),
    //         },
    //         select: {
    //             id: true,
    //             name: true,
    //             universityId: true,
    //         },
    //         orderBy: {
    //             name: 'asc',
    //         },
    //     });
    // }


    // async findAll(query: QueryMajorDto ) {
    //     const { universityId, search , isActive} = query;


    //     const where : Prisma.MajorWhereInput = {}
        
    //     if(universityId) where.universityId = universityId;
    //     if(isActive !== undefined) where.isActive = isActive ;
    //     if(search) where.name = {
    //         contains : search , 
    //         mode : 'insensitive'
    //     };

    //     const data = await this.prisma.major.findMany({
    //         where , 
    //         select : {
    //             id : true ,
    //             name : true , 
    //             universityId : true ,
    //             isActive : true,
    //         },
    //         orderBy : {
    //             name : 'asc'
    //         }
    //     })

    //     return data
    // }






    async findAll(query: QueryMajorDto) {

        const majors = await this.prisma.major.findMany({
            where:{
                universityId : query.universityId , 
                isActive : query.isActive ,
                name : query.search ? {
                    contains : 
                    query.search ,
                    mode : 'insensitive'
                } : undefined
            },
            orderBy : {
                id : 'asc'
            }
        })

        const mappedMajorUniversity = new  Map<number , any[]>()

        for(const major of majors) {
            if(!mappedMajorUniversity.has(major.universityId)) mappedMajorUniversity.set(major.universityId , [])
            mappedMajorUniversity.get(major.universityId)!.push({
                id : major.id , 
                name : major.name , 
                isActive : major.isActive
            })
        }

       return [... mappedMajorUniversity.entries()].map(([universityId , majors]) => ({
            universityId , 
            majors
        }))
        
    }

    async create(dto: CreateMajorDto) {
        const university = await this.prisma.university.findFirst({
            where: {
                id: dto.universityId,
                isActive: true,
            },
            select: { id: true },
        });

        if (!university) {
            throw new NotFoundException('University not found or inactive');
        }

        try {
            return await this.prisma.major.create({
                data: {
                    name: dto.name,
                    universityId: dto.universityId,
                },
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(
                    'This major already exists for this university',
                );
            }

            throw error;
        }
    }

    async update(id: number, dto: UpdateMajorDto) {
        const major = await this.prisma.major.findUnique({
            where: { id },
        });

        if (!major) {
            throw new NotFoundException('Major not found');
        }

        try {
            return await this.prisma.major.update({
                where: { id },
                data: dto,
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(
                    'This major already exists for this university',
                );
            }

            throw error;
        }
    }

    async remove(id: number) {
        const major = await this.prisma.major.findUnique({
            where: { id },
        });

        if (!major) {
            throw new NotFoundException('Major not found');
        }

        return this.prisma.major.update({
            where: { id },
            data: {
                isActive: false,
            },
        });
    }
}