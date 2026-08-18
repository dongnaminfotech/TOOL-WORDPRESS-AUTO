'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { 
  FolderKanban, 
  FileText, 
  Globe, 
  CheckCircle2, 
  Clock, 
  ArrowUpRight, 
  Sparkles, 
  RefreshCw, 
  Layers, 
  Edit3, 
  Trash2, 
  ExternalLink,
  BookOpen,
  Send,
  ShoppingBag,
  TrendingUp,
  AlertCircle
} from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

interface DashboardData {
  projects: {
    total: number
    active: number
    offline: number
    sync_required: number
  }
  content_kpis: {
    total_articles: number
    published: number
    ready: number
    drafts: number
    total_products: number
    total_media: number
  }
  recent_content: Array<{
    id: number
    project_id: number
    project_name: string
    title: string
    slug: string
    status: string
    sync_status: string
    content_type: string
    category_name?: string
    seo_score: number
    thumbnail_url?: string
    destination_wp?: string
    destination_blogger?: string
    created_at?: string
    updated_at?: string
  }>
}

interface Project {
  id: number
  name: string
  is_pinned?: boolean
  primary_domain?: string
  health_status?: string
}

export default function GlobalDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const fetchDashboard = async () => {
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const [resSummary, resProjects] = await Promise.all([
        fetch(`${API_BASE}/dashboard/summary`),
        fetch(`${API_BASE}/projects/`)
      ])
      if (resSummary.ok) setData(await resSummary.json())
      if (resProjects.ok) setProjects(await resProjects.json())
    } catch (err) {
      console.error('Error fetching dashboard summary:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  const handleDeleteArticle = async (id: number, title: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa bài viết "${title}" không?`)) return
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/articles/${id}`, { method: 'DELETE' })
      if (res.ok) fetchDashboard()
    } catch (err) {
      console.error('Error deleting article:', err)
    }
  }

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <TrendingUp className="w-8 h-8 text-indigo-600" /> Bảng Điều Khiển Tổng Quan
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            Hệ thống quản lý nội dung đa dự án (Content CRM V3) kết nối <strong>WordPress</strong> & <strong>Google Blogger</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchDashboard}
            className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 font-bold rounded-2xl border border-slate-200 shadow-sm text-xs flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} /> Làm Mới
          </button>
          <Link
            href="/create-content"
            className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-lg shadow-indigo-100 flex items-center gap-2 text-xs transition"
          >
            <Sparkles className="w-4 h-4" /> Viết Bài Mới
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400">Tổng Dự Án</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <FolderKanban className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {data?.projects.total ?? 0}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {data?.projects.active ?? 0} website kết nối hợp lệ
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400">Tổng Bài Viết</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {data?.content_kpis.total_articles ?? 0}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {data?.content_kpis.published ?? 0} bài đã xuất bản
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400">Chờ Đồng Bộ / Sẵn Sàng</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {data?.projects.sync_required ?? 0}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {data?.content_kpis.ready ?? 0} bài sẵn sàng xuất bản
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400">Sản Phẩm & Media</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {data?.content_kpis.total_products ?? 0}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {data?.content_kpis.total_media ?? 0} hình ảnh lưu trữ
          </p>
        </div>
      </div>

      {/* 2 Column Section: Left = Recent Articles, Right = Pinned Projects Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Recent Articles Table */}
        <div className="lg:col-span-8 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" /> Bài Viết Gần Đây (Đa Dự Án)
              </h2>
              <p className="text-xs text-slate-500 font-medium">Toàn bộ bài viết tạo từ AI và sẵn sàng xuất bản đa nền tảng.</p>
            </div>
            <Link
              href="/articles"
              className="text-xs font-black text-indigo-600 hover:underline flex items-center gap-1"
            >
              Xem tất cả ({data?.content_kpis.total_articles ?? 0}) &rarr;
            </Link>
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-slate-400 font-bold text-xs animate-pulse">
              Đang tải danh sách bài viết...
            </div>
          ) : !data?.recent_content || data.recent_content.length === 0 ? (
            <div className="p-12 text-center text-slate-400 font-medium text-xs space-y-2">
              <FileText className="w-10 h-10 mx-auto text-slate-300 stroke-1" />
              <p className="font-bold text-slate-600">Chưa có bài viết nào trong hệ thống</p>
              <Link
                href="/create-content"
                className="inline-block mt-2 py-2 px-4 bg-indigo-600 text-white font-black rounded-xl text-xs"
              >
                + Bắt Đầu Viết Bài AI
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-black uppercase text-[10px] tracking-wider">
                    <th className="pb-3">Bài Viết / Dự Án</th>
                    <th className="pb-3">Trạng Thái</th>
                    <th className="pb-3">SEO</th>
                    <th className="pb-3 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_content.map((art) => (
                    <tr key={art.id} className="hover:bg-slate-50/60 transition group">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-400 shrink-0 text-[10px]">
                            #{art.id}
                          </div>
                          <div>
                            <Link
                              href="/articles"
                              className="font-bold text-slate-900 hover:text-indigo-600 transition line-clamp-1 text-xs"
                            >
                              {art.title}
                            </Link>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400 font-medium">
                              <span className="text-indigo-600 font-bold">{art.project_name}</span>
                              <span>•</span>
                              <span>{art.category_name || 'Mặc định'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          art.status === 'published' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          art.status === 'ready' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {art.status}
                        </span>
                      </td>

                      <td className="py-3.5 whitespace-nowrap font-bold text-emerald-600 text-xs">
                        {art.seo_score || 90}/100
                      </td>

                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href="/articles"
                            className="p-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-slate-600 transition"
                            title="Chỉnh sửa / Xuất bản bài viết"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            onClick={() => handleDeleteArticle(art.id, art.title)}
                            className="p-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 rounded-lg text-slate-600 transition"
                            title="Xóa bài viết"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Projects Quick Directory */}
        <div className="lg:col-span-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <FolderKanban className="w-5 h-5 text-indigo-600" /> Danh Sách Dự Án
              </h2>
              <p className="text-xs text-slate-500 font-medium">Truy cập nhanh từng website.</p>
            </div>
            <Link
              href="/projects"
              className="text-xs font-black text-indigo-600 hover:underline"
            >
              Quản lý &rarr;
            </Link>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {projects.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-medium text-xs">
                Chưa có dự án nào.
              </div>
            ) : (
              projects.map((proj) => (
                <Link
                  key={proj.id}
                  href={`/projects/${proj.id}`}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition block space-y-1.5 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
                      Dự Án #{proj.id}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-black text-emerald-600">
                      <CheckCircle2 className="w-3 h-3" /> Hoạt động
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition truncate">
                    {proj.name}
                  </h3>

                  {proj.primary_domain && (
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {proj.primary_domain}
                    </p>
                  )}
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
