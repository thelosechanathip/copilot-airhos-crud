import { api } from './api'
import { Post, PostSchema } from './types'

export async function listPosts(): Promise<Post[]> {
    const res = await api.get("/post")
    return res.data
}

export async function getPost(id: string): Promise<Post> {
    const res = await api.get(`/post/${id}`)
    return res.data
}

export async function createPost(input: Omit<Post, "id" | "createdAt">): Promise<Post> {
    const parsed = PostSchema.pick({ title: true, content: true }).parse(input)
    const res = await api.post("/post", parsed)
    return res.data
}

export async function updatePost(id: string, input: Partial<Post>): Promise<Post> {
    const parsed = PostSchema.partial().parse(input)
    const res = await api.put(`/post/${id}`, parsed)
    return res.data
}

export async function deletePost(id: string): Promise<void> {
    await api.delete(`/post/${id}`)
}