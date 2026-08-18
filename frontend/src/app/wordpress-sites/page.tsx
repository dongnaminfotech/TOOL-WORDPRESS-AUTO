'use client'

import { useState, useEffect } from 'react'
import { 
  Globe, 
  Plus, 
  Trash2, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  ExternalLink,
  Save,
  X
} from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

interface WordPressSite {
  id: number
  project_id: number
  name: string
  site_url: string
  username: string
  is_active: boolean
  is_verified: boolean
  last_synced_at?: string
  created_at?: string
}

interface Project {
  id: number
  name: string
}

export default function WordPressSitesPage() {
  const [sites, setSites] = useState<WordPressSite[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [testingId, setTestingId] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null)

  // Form State
  const [isEditing, setIsEditing] = useState(false)
  const [editingSiteId, setEditingSiteId] = useState<number | null>(null)
  const [projectId, setProjectId] = useState<string>('1')
  const [name, setName] = useState('')
  const [siteUrl, setSiteUrl] = useState('')
  const [username, setUsername] = useState('')
  const [appPassword, setAppPassword] = useState('')

  const fetchSitesAndProjects = async () => {
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const [resSites, resProjects] = await Promise.all([
        fetch(`${API_BASE}/wordpress-sites/`),
        fetch(`${API_BASE}/projects/`)
      ])
      if (resSites.ok) {
        const dataSites = await resSites.json()
        setSites(dataSites)
      }
      if (resProjects.ok) {
        const dataProjects = await resProjects.json()
        setProjects(dataProjects)
        if (dataProjects.length > 0 && !projectId) {
          setProjectId(String(dataProjects[0].id))
        }
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối máy chủ API: ${err.message}`, type: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchSitesAndProjects()
  }, [])

  const resetForm = () => {
    setIsEditing(false)
    setEditingSiteId(null)
    setName('')
    setSiteUrl('')
    setUsername('')
    setAppPassword('')
    if (projects.length > 0) {
      setProjectId(String(projects[0].id))
    }
  }

  const handleStartEdit = (site: WordPressSite) => {
    setIsEditing(true)
    setEditingSiteId(site.id)
    setProjectId(String(site.project_id || '1'))
    setName(site.name)
    setSiteUrl(site.site_url)
    setUsername(site.username)
    setAppPassword('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setStatusMsg({ text: 'Đang lưu và kiểm tra kết nối tới trang WordPress...', type: 'info' })

    try {
      const API_BASE = getApiBase()
      let url = `${API_BASE}/wordpress-sites/`
      let method = 'POST'
      let bodyData: any = {
        project_id: parseInt(projectId) || 1,
        name: name.trim(),
        site_url: siteUrl.trim(),
        username: username.trim(),
      }

      if (isEditing && editingSiteId) {
        url = `${API_BASE}/wordpress-sites/${editingSiteId}`
        method = 'PUT'
        if (appPassword.trim()) {
          bodyData.application_password = appPassword.trim()
        }
      } else {
        bodyData.application_password = appPassword.trim()
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      })

      if (res.ok) {
        const savedSite = await res.json()
        setStatusMsg({
          text: isEditing 
            ? `Cập nhật website WordPress "${savedSite.name}" thành công! Kết nối: ${savedSite.is_verified ? 'HỢP LỆ' : 'CẦN KIỂM TRA LẠI'}`
            : `Thêm mới website WordPress "${savedSite.name}" thành công! Kết nối: ${savedSite.is_verified ? 'HỢP LỆ' : 'CẦN KIỂM TRA LẠI'}`,
          type: savedSite.is_verified ? 'success' : 'info'
        })
        resetForm()
        fetchSitesAndProjects()
      } else {
        const err = await res.json()
        setStatusMsg({ text: `Lỗi: ${err.detail || 'Không thể lưu cài đặt website WordPress'}`, type: 'error' })
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (siteId: number, siteName: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa website WordPress "${siteName}" không?`)) {
      return
    }

    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/wordpress-sites/${siteId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setStatusMsg({ text: `Đã xóa website "${siteName}" thành công!`, type: 'success' })
        if (editingSiteId === siteId) {
          resetForm()
        }
        fetchSitesAndProjects()
      } else {
        const err = await res.json()
        setStatusMsg({ text: `Xóa thất bại: ${err.detail || 'Không thể xóa website'}`, type: 'error' })
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
    }
  }

  const handleTestConnection = async (siteId: number) => {
    setTestingId(siteId)
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/wordpress-sites/${siteId}/test`, {
        method: 'POST',
      })
      const data = await res.json()
      if (data.success) {
        setStatusMsg({ text: `Kiểm tra kết nối thành công: ${data.message}`, type: 'success' })
      } else {
        setStatusMsg({ text: `Kết nối thất bại: ${data.message}`, type: 'error' })
      }
      fetchSitesAndProjects()
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kiểm tra kết nối: ${err.message}`, type: 'error' })
    } finally {
      setTestingId(null)
    }
  }

  return (
    <div className="p-8 w-full max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <Globe className="w-8 h-8 text-indigo-600" />
            Quản Lý Website WordPress & Cài Đặt
          </h1>
          <p className="text-slate-500 mt-1">
            Thêm mới, lưu trữ, chỉnh sửa và quản lý kết nối REST API Application Password cho các website WordPress.
          </p>
        </div>
        {isEditing && (
          <button
            onClick={resetForm}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition text-sm"
          >
            <X className="w-4 h-4" /> Hủy Chế Độ Chỉnh Sửa
          </button>
        )}
      </div>

      {/* Alert Status */}
      {statusMsg && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between font-medium text-sm transition-all ${
          statusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' :
          statusMsg.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-900' :
          'bg-indigo-50 border-indigo-200 text-indigo-900'
        }`}>
          <span>{statusMsg.text}</span>
          <button onClick={() => setStatusMsg(null)} className="text-xs font-bold underline opacity-70 hover:opacity-100">Đóng</button>
        </div>
      )}

      {/* Form Cấu Hình / Thêm / Sửa */}
      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b pb-4">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            {isEditing ? <Edit3 className="w-5 h-5 text-amber-500" /> : <Plus className="w-5 h-5 text-indigo-600" />}
            {isEditing ? `Chỉnh Sửa Website WordPress (ID: ${editingSiteId})` : 'Thêm Mới Website WordPress'}
          </h2>
          {isEditing && (
            <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-black rounded-lg uppercase">
              Đang Chỉnh Sửa
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                Dự Án Trực Thuộc
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl bg-white font-bold text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
              >
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.name} (Mã #{proj.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                Tên Gọi Nhãn Website
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Font Chữ Việt, Tin Tức Bất Động Sản..."
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl font-bold text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                Địa Chỉ URL Trang Web (HTTPS)
              </label>
              <input
                type="url"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                placeholder="https://fontchuviet.com"
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl font-mono text-sm text-slate-900 focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                Tên Đăng Nhập Quản Trị WP (Username)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl font-medium text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                Mật Khẩu Ứng Dụng (Application Password)
                {isEditing && <span className="text-slate-400 lowercase font-normal ml-2">(để trống nếu không đổi)</span>}
              </label>
              <input
                type="password"
                value={appPassword}
                onChange={(e) => setAppPassword(e.target.value)}
                placeholder={isEditing ? 'Để trống nếu giữ nguyên mật khẩu cũ' : 'xxxx xxxx xxxx xxxx'}
                className="w-full px-4 py-3 border border-slate-200 rounded-2xl font-mono text-sm text-slate-900 focus:ring-2 focus:ring-indigo-500"
                required={!isEditing}
              />
            </div>
          </div>

          <div className="flex items-center gap-4 pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className={`flex-1 py-4 font-black rounded-2xl text-white shadow-xl transition flex items-center justify-center gap-2 ${
                isEditing
                  ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-100'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-100'
              }`}
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" /> Đang Lưu Cài Đặt...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" /> {isEditing ? 'Cập Nhật Cài Đặt Website' : 'Thêm & Kiểm Tra Kết Nối WordPress'}
                </>
              )}
            </button>
            {isEditing && (
              <button
                type="button"
                onClick={resetForm}
                className="px-6 py-4 bg-slate-100 text-slate-700 font-bold rounded-2xl hover:bg-slate-200 transition"
              >
                Hủy
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Danh Sách Website WordPress Đã Cấu Hình */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900">
            Danh Sách Website Đã Cấu Hình ({sites.length})
          </h2>
          <button
            onClick={fetchSitesAndProjects}
            className="flex items-center gap-2 text-xs font-bold text-indigo-600 hover:text-indigo-800"
          >
            <RefreshCw className="w-4 h-4" /> Làm mới danh sách
          </button>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 font-medium">
            Đang nạp danh sách website WordPress...
          </div>
        ) : sites.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-400 space-y-2">
            <Globe className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
            <p className="font-bold text-slate-600">Chưa có website WordPress nào được thêm</p>
            <p className="text-xs">Hãy điền thông tin vào biểu mẫu phía trên để kết nối website WordPress đầu tiên của bạn.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {sites.map((site) => (
              <div
                key={site.id}
                className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md">
                        Dự Án #{site.project_id}
                      </span>
                      <h3 className="text-lg font-black text-slate-900 mt-2 flex items-center gap-2">
                        {site.name}
                      </h3>
                    </div>
                    {site.is_verified ? (
                      <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-black">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Hợp Lệ
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-black">
                        <XCircle className="w-4 h-4 text-rose-600" /> Lỗi Kết Nối
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-400 font-bold">Địa Chỉ URL:</span>
                      <a
                        href={site.site_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-indigo-600 hover:underline flex items-center gap-1 font-bold"
                      >
                        {site.site_url} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-400 font-bold">Tài Khoản WP:</span>
                      <span className="font-bold text-slate-800 font-mono">{site.username}</span>
                    </div>
                    {site.last_synced_at && (
                      <div className="flex items-center justify-between py-1.5">
                        <span className="text-slate-400 font-bold">Kiểm Tra Lần Cuối:</span>
                        <span className="text-slate-500">{new Date(site.last_synced_at).toLocaleString('vi-VN')}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => handleTestConnection(site.id)}
                    disabled={testingId === site.id}
                    className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingId === site.id ? 'animate-spin text-indigo-600' : ''}`} />
                    {testingId === site.id ? 'Đang Test...' : 'Test Kết Nối'}
                  </button>

                  <button
                    onClick={() => handleStartEdit(site)}
                    className="py-2.5 px-4 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-xl text-xs transition flex items-center gap-1.5"
                    title="Chỉnh sửa cấu hình website này"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Sửa
                  </button>

                  <button
                    onClick={() => handleDelete(site.id, site.name)}
                    className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs transition flex items-center gap-1.5"
                    title="Xóa website này"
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