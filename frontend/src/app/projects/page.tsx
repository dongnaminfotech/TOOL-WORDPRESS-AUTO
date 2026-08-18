'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { 
  FolderKanban, 
  Plus, 
  Trash2, 
  Edit3, 
  Pin, 
  Globe, 
  CheckCircle2, 
  Layers, 
  Search, 
  ExternalLink,
  Save,
  X,
  RefreshCw,
  BookOpen,
  ArrowRight
} from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

interface Project {
  id: number
  name: string
  description?: string
  primary_domain?: string
  is_pinned?: boolean
  health_status?: string
  created_at: string
  wordpress_sites?: Array<{ id: number; name: string; site_url: string; is_verified: boolean }>
  blogger_sites?: Array<{ id: number; name: string; blog_url: string; is_verified: boolean }>
}

export default function ProjectsListPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [filterPinned, setFilterPinned] = useState(false)

  // Form State
  const [isEditing, setIsEditing] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [primaryDomain, setPrimaryDomain] = useState('')
  const [isPinned, setIsPinned] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null)

  const fetchProjects = async () => {
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/projects/`)
      if (res.ok) {
        setProjects(await res.json())
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối: ${err.message}`, type: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [])

  const resetForm = () => {
    setIsEditing(false)
    setEditingId(null)
    setName('')
    setDescription('')
    setPrimaryDomain('')
    setIsPinned(false)
  }

  const handleStartEdit = (p: Project) => {
    setIsEditing(true)
    setEditingId(p.id)
    setName(p.name)
    setDescription(p.description || '')
    setPrimaryDomain(p.primary_domain || '')
    setIsPinned(p.is_pinned || false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      const API_BASE = getApiBase()
      const payload: any = {
        name: name.trim(),
        description: description.trim() || undefined,
        primary_domain: primaryDomain.trim() || undefined,
        is_pinned: isPinned,
      }

      let url = `${API_BASE}/projects/`
      let method = 'POST'
      if (isEditing && editingId) {
        url = `${API_BASE}/projects/${editingId}`
        method = 'PATCH'
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        const savedProj = await res.json()
        setStatusMsg({
          text: isEditing
            ? `Cập nhật dự án "${savedProj.name}" thành công!`
            : `Tạo mới dự án "${savedProj.name}" thành công!`,
          type: 'success'
        })
        resetForm()
        fetchProjects()
      } else {
        const err = await res.json()
        setStatusMsg({ text: `Lỗi: ${err.detail || 'Không thể lưu dự án'}`, type: 'error' })
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (id: number, projName: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa dự án "${projName}" không?`)) return
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/projects/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setStatusMsg({ text: `Đã xóa dự án "${projName}" thành công!`, type: 'success' })
        fetchProjects()
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi khi xóa: ${err.message}`, type: 'error' })
    }
  }

  const handleTogglePin = async (p: Project) => {
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/projects/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_pinned: !p.is_pinned }),
      })
      if (res.ok) fetchProjects()
    } catch (err) {}
  }

  const filteredProjects = projects.filter((p) => {
    const matchesSearch = !searchQ.trim() || p.name.toLowerCase().includes(searchQ.toLowerCase()) || (p.primary_domain && p.primary_domain.toLowerCase().includes(searchQ.toLowerCase()))
    const matchesPinned = !filterPinned || p.is_pinned
    return matchesSearch && matchesPinned
  })

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <FolderKanban className="w-8 h-8 text-indigo-600" /> Quản Lý Dự Án / Website
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            Không gian làm việc (Workspace) riêng biệt cho từng dự án, gắn kết các đích xuất bản <strong>WordPress</strong> & <strong>Blogger</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterPinned(!filterPinned)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              filterPinned ? 'bg-amber-500 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            <Pin className="w-3.5 h-3.5" /> Đã Ghim
          </button>
          <button
            onClick={fetchProjects}
            className="p-2.5 bg-white text-slate-600 border border-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className={`p-4 rounded-2xl border text-sm font-bold flex items-center justify-between shadow-sm ${
          statusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' :
          statusMsg.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-900' :
          'bg-indigo-50 border-indigo-200 text-indigo-900'
        }`}>
          <span>{statusMsg.text}</span>
          <button onClick={() => setStatusMsg(null)} className="p-1 hover:bg-black/5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Form Tạo / Sửa Dự Án */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
              <FolderKanban className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {isEditing ? `Chỉnh Sửa Dự Án #${editingId}` : 'Tạo Không Gian Dự Án Mới'}
              </h2>
              <p className="text-xs text-slate-500 font-medium">Khởi tạo workspace để gom nhóm bài viết, sản phẩm và kết nối website.</p>
            </div>
          </div>

          {isEditing && (
            <button
              type="button"
              onClick={resetForm}
              className="py-2 px-3 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl flex items-center gap-1"
            >
              <X className="w-4 h-4" /> Hủy Sửa
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Tên Dự Án / Thương Hiệu <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Thang Máy BVM, Nội Thất AZ..."
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Tên Miền Chính (Primary Domain)
              </label>
              <input
                type="text"
                value={primaryDomain}
                onChange={(e) => setPrimaryDomain(e.target.value)}
                placeholder="https://thangmaybvm.com"
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Mô Tả Dự Án / Mục Tiêu SEO
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Dự án sản xuất và lắp đặt thang máy gia đình tại TP.HCM và Bình Dương..."
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Ghim dự án này lên đầu (Pinned)</span>
            </label>

            <button
              type="submit"
              disabled={isSaving}
              className="py-3 px-8 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl transition shadow-lg shadow-indigo-100 flex items-center gap-2 text-sm"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Đang Lưu...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" /> {isEditing ? 'Cập Nhật Dự Án' : 'Tạo Dự Án Mới'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Danh Sách Dự Án */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Tìm kiếm dự án..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <span className="text-xs font-bold text-slate-500">
            Tổng cộng: {filteredProjects.length} dự án
          </span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-400 font-bold text-sm bg-white rounded-3xl border border-slate-200 animate-pulse">
            Đang tải danh sách dự án...
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 font-medium space-y-2">
            <FolderKanban className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
            <p className="text-base font-bold text-slate-600">Không tìm thấy dự án nào</p>
            <p className="text-xs">Hãy tạo không gian dự án đầu tiên của bạn ở biểu mẫu phía trên.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((p) => (
              <div
                key={p.id}
                className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-200 transition flex flex-col justify-between space-y-4 group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md">
                      Dự Án #{p.id}
                    </span>
                    <button
                      onClick={() => handleTogglePin(p)}
                      className={`p-1.5 rounded-lg transition ${
                        p.is_pinned ? 'text-amber-500 bg-amber-50' : 'text-slate-300 hover:text-slate-600'
                      }`}
                      title={p.is_pinned ? 'Bỏ ghim' : 'Ghim dự án'}
                    >
                      <Pin className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  <h3 className="text-lg font-black text-slate-900 mt-2 line-clamp-1 group-hover:text-indigo-600 transition">
                    {p.name}
                  </h3>

                  {p.primary_domain && (
                    <p className="text-xs font-mono text-indigo-600 font-bold mt-1 truncate">
                      {p.primary_domain}
                    </p>
                  )}

                  {p.description && (
                    <p className="text-xs text-slate-500 font-medium mt-2 line-clamp-2">
                      {p.description}
                    </p>
                  )}

                  {/* Connected Destinations Badges */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5 text-[10px]">
                    {p.wordpress_sites && p.wordpress_sites.length > 0 && (
                      <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded-md flex items-center gap-1">
                        <Globe className="w-3 h-3" /> WP: {p.wordpress_sites.length}
                      </span>
                    )}
                    {p.blogger_sites && p.blogger_sites.length > 0 && (
                      <span className="px-2 py-0.5 bg-amber-50 text-amber-700 font-bold rounded-md flex items-center gap-1">
                        <BookOpen className="w-3 h-3" /> Blogger: {p.blogger_sites.length}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    href={`/projects/${p.id}`}
                    className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    Vào Không Gian &rarr;
                  </Link>

                  <button
                    onClick={() => handleStartEdit(p)}
                    className="p-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-xl text-xs transition"
                    title="Chỉnh sửa dự án"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDelete(p.id, p.name)}
                    className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs transition"
                    title="Xóa dự án"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
