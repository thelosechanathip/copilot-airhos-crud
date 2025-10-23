"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
import { usePostStore } from "./lib/post.store";
import { Post } from "./lib/types";
import { AllCommunityModule, ModuleRegistry, ColDef } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";

ModuleRegistry.registerModules([AllCommunityModule]);

export default function HomePage() {
  const { posts, loading, error, fetch, remove } = usePostStore();
  const [selected, setSelected] = useState<Post | null>(null);
  const gridRef = useRef<AgGridReact<Post>>(null);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => { fetch(); }, [fetch]);

  // const defaultColDef = useMemo<ColDef>(() => ({
  //   sortable: true,
  //   resizable: true,
  //   filter: true,
  //   suppressHeaderMenuButton: false,
  //   cellClass: "ag-cell-wrap-text",
  // }), []);
  // defaultColDef

  const defaultColDef = useMemo<ColDef>(() => ({
    sortable: true,
    resizable: true,
    suppressHeaderMenuButton: true,
    suppressFloatingFilterButton: true, // ซ่อนปุ่มรูปไอคอนในช่องกรอง
  }), []);


  const columnDefs = useMemo<ColDef[]>(
    () => [
      { headerName: "ID", field: "id", width: 110, pinned: "left", suppressMenu: true },
      { headerName: "Title", field: "title", flex: 1, minWidth: 180 },
      { headerName: "Content", field: "content", flex: 2, minWidth: 260 },
      {
        headerName: "Created",
        field: "createdAt",
        valueFormatter: (p) =>
          p.value ? new Intl.DateTimeFormat(undefined, {
            year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit"
          }).format(new Date(p.value * 1000)) : "-",
        width: 210,
        sort: "desc",
      },
      {
        headerName: "Actions",
        cellRenderer: (p: any) => {
          const id = p.data.id as string;
          return (
            <div className="flex gap-2 justify-center items-center">
              <button className="btn btn-blue" onClick={() => setSelected(p.data)}>Edit</button>
              <button className="btn btn-red" onClick={() => remove(id)}>Delete</button>
            </div>
          );
        },
        width: 180,
        autoHeight: true,
        pinned: "right",
      },
    ],
    [remove]
  );

  const onQuickFilter = (v: string) => {
    gridRef.current?.api.setGridOption("quickFilterText", v);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <h1 className="text-3xl font-bold page-title">Posts</h1>

      <div className="flex gap-2">
        <CreateForm />
        {selected && <EditForm post={selected} onClose={() => setSelected(null)} />}
      </div>

      {error && <p className="text-red-600">{error}</p>}

      {/* การ์ด + Toolbar + Grid เชื่อมกันเนียน ๆ */}
      <div className="grid-card">
        <div className="grid-toolbar">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-8">
              <input
                className="control min-w-64"
                placeholder="🔎  Search title/content…"
                onChange={(e) => onQuickFilter(e.target.value)}
              />
              <button className="btn btn-gray" onClick={() => gridRef.current?.api.refreshCells()}>
                Refresh
              </button>
            </div>
          </div>

          <div className="flex items-center gap-8">
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600">Page Size</span>
              <select
                className="control"
                value={pageSize}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  setPageSize(size);
                  gridRef.current?.api.setGridOption("paginationPageSize", size);
                }}
              >
                {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>

            <button
              className="btn btn-black"
              onClick={() => gridRef.current?.api.exportDataAsCsv({
                fileName: "posts.csv",
                columnKeys: ["id", "title", "content", "createdAt"],
              })}
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="ag-theme-quartz" style={{ height: 520, width: "100%" }}>
          <AgGridReact<Post>
            ref={gridRef as any}
            rowData={posts}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            rowSelection="single"
            animateRows
            pagination
            paginationPageSize={pageSize}
            suppressPaginationPanel={true}
            suppressCellFocus
            enableCellTextSelection
            overlayLoadingTemplate={'<span class="ag-overlay-loading-center">Loading…</span>'}
            loading={loading}
            // gridOptions={{ floatingFilters: true }}
          />
        </div>
      </div>
    </div>
  )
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
