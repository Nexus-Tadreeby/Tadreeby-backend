import { z } from 'zod';
import { QueryMajorDto } from '../dto/query-major.dto';

export const majorQuerySchema = z.object({
    universityId: z.coerce.number().int().positive(),

    search: z.string().trim().min(1).optional(),
    
    isActive : z.enum(['true' , 'false'])
    .transform((v) => v == 'true')
    .optional()
}).strict() satisfies z.ZodType<QueryMajorDto>

export type MajorQueryType = z.infer<typeof majorQuerySchema>;