# COPILOT-AIRHOS-CRUD

## Install Dependencies
```bash
npm i axios zod zustand ag-grid-community ag-grid-react
```

## สร้างไฟล์ types และ validation
### lib/types.ts
```
import { z } from "zod";

export const PostSchema = z.object({
  id: z.string().optional(),        // MockAPI คืน id เป็น string
  title: z.string().min(1, "กรุณากรอกชื่อเรื่อง"),
  content: z.string().min(1, "กรุณากรอกเนื้อหา"),
  createdAt: z.number().optional(), // ใน API มีเป็น Unix timestamp
});

export type Post = z.infer<typeof PostSchema>;
```

## ตั้งค่า Axios client
### lib/api.ts
```
import axios from "axios";

export const api = axios.create({
  baseURL: "https://683aecfd43bb370a86742c5d.mockapi.io/api/airhos_v1",
  headers: { "Content-Type": "application/json" },
});

// ตัวอย่าง interceptors หากต้องการ
api.interceptors.response.use(
  (res) => res,
  (err) => {
    console.error("API Error:", err?.response?.data || err.message);
    return Promise.reject(err);
  }
);
```

## สร้าง service สำหรับ CRUD
### lib/post.service.ts
```
import { api } from "./api";
import { Post, PostSchema } from "./types";

export async function listPosts(): Promise<Post[]> {
  const res = await api.get("/post");
  return res.data;
}

export async function getPost(id: string): Promise<Post> {
  const res = await api.get(`/post/${id}`);
  return res.data;
}

export async function createPost(input: Omit<Post, "id" | "createdAt">): Promise<Post> {
  const parsed = PostSchema.pick({ title: true, content: true }).parse(input);
  const res = await api.post("/post", parsed);
  return res.data;
}

export async function updatePost(id: string, input: Partial<Post>): Promise<Post> {
  const parsed = PostSchema.partial().parse(input);
  const res = await api.put(`/post/${id}`, parsed);
  return res.data;
}

export async function deletePost(id: string): Promise<void> {
  await api.delete(`/post/${id}`);
}
```

## จัดการ Global Store ด้วย Zustand
เหตุผล: เก็บ posts + loading/error ให้คอมโพเนนต์ใช้ร่วมกัน, ทำ optimistic update ได้
### lib/post.store.ts
```
import { create } from "zustand";
import { Post } from "./types";
import * as svc from "./post.service";

type State = {
  posts: Post[];
  loading: boolean;
  error?: string;
};

type Actions = {
  fetch: () => Promise<void>;
  add: (p: { title: string; content: string }) => Promise<void>;
  edit: (id: string, p: Partial<Post>) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

export const usePostStore = create<State & Actions>((set, get) => ({
  posts: [],
  loading: false,
  error: undefined,

  fetch: async () => {
    set({ loading: true, error: undefined });
    try {
      const data = await svc.listPosts();
      set({ posts: data, loading: false });
    } catch (e: any) {
      set({ error: e.message ?? "โหลดข้อมูลล้มเหลว", loading: false });
    }
  },

  add: async (p) => {
    set({ loading: true, error: undefined });
    try {
      const created = await svc.createPost(p);
      set({ posts: [created, ...get().posts], loading: false });
    } catch (e: any) {
      set({ error: e.message ?? "สร้างข้อมูลล้มเหลว", loading: false });
    }
  },

  edit: async (id, p) => {
    // optimistic update
    const prev = get().posts;
    set({
      posts: prev.map((x) => (x.id === id ? { ...x, ...p } : x)),
    });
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
}));
```

## UI ด้วย AG Grid + Tailwind + ฟอร์ม Zod
เหตุผล: AG Grid จัดตารางได้แข็งแรง (sort, filter), ฟอร์มใช้ Zod validate โดยไม่ผูกกับ lib ฟอร์มหนักๆ
### ตั้งหน้า Home แสดงตาราง
#### app/page.tsx
```
"use client";

import { useEffect, useMemo, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css"; // ธีมใหม่ของ AG Grid
import { usePostStore } from "@/lib/post.store";
import { Post } from "@/lib/types";

export default function HomePage() {
  const { posts, loading, error, fetch, remove } = usePostStore();
  const [selected, setSelected] = useState<Post | null>(null);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const columnDefs = useMemo(
    () => [
      { headerName: "ID", field: "id", width: 100 },
      { headerName: "Title", field: "title", flex: 1, filter: true },
      { headerName: "Content", field: "content", flex: 2, filter: true },
      {
        headerName: "Created",
        field: "createdAt",
        valueFormatter: (p: any) =>
          p.value ? new Date(p.value * 1000).toLocaleString() : "-",
        width: 180,
      },
      {
        headerName: "Actions",
        cellRenderer: (p: any) => {
          const id = p.data.id as string;
          return (
            <div className="flex gap-2">
              <button
                className="px-2 py-1 rounded bg-blue-600 text-white"
                onClick={() => setSelected(p.data)}
              >
                Edit
              </button>
              <button
                className="px-2 py-1 rounded bg-red-600 text-white"
                onClick={() => remove(id)}
              >
                Delete
              </button>
            </div>
          );
        },
        width: 160,
      },
    ],
    [remove]
  );

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">Posts</h1>

      <div className="flex gap-2">
        <CreateForm />
        {selected && (
          <EditForm post={selected} onClose={() => setSelected(null)} />
        )}
      </div>

      {error && <p className="text-red-600">{error}</p>}

      <div className="ag-theme-quartz" style={{ height: 520, width: "100%" }}>
        <AgGridReact
          rowData={posts}
          columnDefs={columnDefs as any}
          pagination={true}
          paginationPageSize={10}
          animateRows={true}
          overlayLoadingTemplate={
            '<span class="ag-overlay-loading-center">Loading...</span>'
          }
          loading={loading}
        />
      </div>
    </div>
  );
}

function CreateForm() {
  const { add, loading } = usePostStore();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (!title || !content) throw new Error("กรุณากรอกข้อมูลให้ครบ");
      await add({ title, content });
      setTitle("");
      setContent("");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="flex items-end gap-2 bg-white/70 backdrop-blur rounded border p-3 shadow-sm"
    >
      <div>
        <label className="block text-sm text-gray-700">Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="border rounded px-2 py-1 w-56"
          placeholder="Title"
        />
      </div>
      <div>
        <label className="block text-sm text-gray-700">Content</label>
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="border rounded px-2 py-1 w-64"
          placeholder="Content"
        />
      </div>
      <button
        disabled={loading}
        className="px-3 py-2 rounded bg-black text-white hover:bg-gray-800"
      >
        Create
      </button>
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </form>
  );
}

function EditForm({ post, onClose }: { post: Post; onClose: () => void }) {
  const { edit, loading } = usePostStore();
  const [title, setTitle] = useState(post.title || "");
  const [content, setContent] = useState(post.content || "");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await edit(post.id!, { title, content });
      onClose();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="flex items-end gap-2 bg-white/70 backdrop-blur rounded border p-3 shadow-sm"
    >
      <div>
        <label className="block text-sm text-gray-700">Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="border rounded px-2 py-1 w-56"
          placeholder="Title"
        />
      </div>
      <div>
        <label className="block text-sm text-gray-700">Content</label>
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="border rounded px-2 py-1 w-64"
          placeholder="Content"
        />
      </div>
      <button
        disabled={loading}
        className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
      >
        Save
      </button>
      <button
        type="button"
        className="px-3 py-2 rounded bg-gray-200 text-gray-800"
        onClick={onClose}
      >
        Cancel
      </button>
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </form>
  );
}
```
