import { z } from 'zod';
import { CreateMajorDto } from '../dto/create-major.dto';

export const createMajorSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Major name must be at least 2 characters')
        .max(120, 'Major name is too long'),

    universityId: z.coerce
        .number()
        .int()
        .positive('Invalid university ID'),
}).strict() satisfies z.ZodType<CreateMajorDto>;