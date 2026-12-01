import { z } from 'zod';
import { UpdateMajorDto } from '../dto/update-major.dto';

export const updateMajorSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Major name must be at least 2 characters')
        .max(120, 'Major name is too long')
        .optional(),

    isActive: z.boolean().optional(),
})
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        {
            message: 'At least one field must be provided for update',
        },
    ) satisfies z.ZodType<UpdateMajorDto>;