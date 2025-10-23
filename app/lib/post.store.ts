import { create } from "zustand"
import { Post } from "./types"
import * as svc from "./post.service"

type State = {
    posts: Post[]
    loading: boolean
    error?: string
}

type Actions = {
    fetch: () => Promise<void>
    add: (p: { title: string; content: string }) => Promise<void>
    edit: (id: string, p: Partial<Post>) => Promise<void>
    remove: (id: string) => Promise<void>
}

export const usePostStore = create<State & Actions>((set, get) => ({
    posts: [],
    loading: false,
    error: undefined,

    fetch: async () => {
        set({ loading: true, error: undefined })
        try {
            const data = await svc.listPosts()
            set({ posts: data, loading: false })
        } catch (e: any) {
            set({ error: e.message ?? "โหลดข้อมูลล้มเหลว", loading: false })
        }
    },

    add: async (p) => {
        set({ loading: true, error: undefined })
        try {
            const created = await svc.createPost(p)
            set({ posts: [created, ...get().posts], loading: false })
        } catch (e: any) {
            set({ error: e.message ?? "สร้างข้อมูลล้มเหลว", loading: false });
        }
    },

    edit: async (id, p) => {
        // optimistic update
        const prev = get().posts
        set({
            posts: prev.map((x) => (x.id === id ? { ...x, ...p } : x))
        })
        try {
            const updated = await svc.updatePost(id, p);
            set({
                posts: get().posts.map((x) => (x.id === id ? updated : x)),
            });
        } catch (e: any) {
            set({ posts: prev, error: e.message ?? "แก้ไขข้อมูลล้มเหลว" });
        }
    },

    remove: async (id) => {
        const prev = get().posts;
        set({ posts: prev.filter((x) => x.id !== id) });
        try {
            await svc.deletePost(id);
        } catch (e: any) {
            set({ posts: prev, error: e.message ?? "ลบข้อมูลล้มเหลว" });
        }
    },
}))