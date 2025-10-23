import { z } from 'zod'

export const PostSchema = z.object({
    id: z.string().optional(),
    title: z.string().min(1, "กรุณากรอกชื่อเรื่อง"),
    content: z.string().min(1, "กรุณากรอกเนื้อหา"),
    createdAt: z.number().optional(),
})

export type Post = z.infer<typeof PostSchema>