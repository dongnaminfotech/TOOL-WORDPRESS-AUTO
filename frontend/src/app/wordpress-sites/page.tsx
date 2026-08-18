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
  X,
  Layers,
  BookOpen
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

interface BloggerSite {
  id: number
  project_id: number
  name: string
  blog_id: string
  blog_url: string
  auth_mode: string
  default_labels?: string
  is_active: boolean
  is_verified: boolean
  has_oauth?: boolean
  last_synced_at?: string
  created_at?: string
}

interface Project {
  id: number
  name: string
}

export default function SitesManagementPage() {
  const [wpSites, setWpSites] = useState<WordPressSite[]>([])
  const [bloggerSites, setBloggerSites] = useState<BloggerSite[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [testingId, setTestingId] = useState<{ id: number; type: 'wordpress' | 'blogger' } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null)

  const [selectedCmsType, setSelectedCmsType] = useState<'wordpress' | 'blogger'>('wordpress')
  const [filterType, setFilterType] = useState<'all' | 'wordpress' | 'blogger'>('all')

  const [isEditing, setIsEditing] = useState(false)
  const [editingSiteId, setEditingSiteId] = useState<number | null>(null)
  const [editingCmsType, setEditingCmsType] = useState<'wordpress' | 'blogger'>('wordpress')
  const [projectId, setProjectId] = useState<string>('1')

  const [name, setName] = useState('')
  const [siteUrl, setSiteUrl] = useState('')
  const [username, setUsername] = useState('')
  const [appPassword, setAppPassword] = useState('')

  const [bloggerName, setBloggerName] = useState('')
  const [blogId, setBlogId] = useState('')
  const [blogUrl, setBlogUrl] = useState('')
  const [authMode, setAuthMode] = useState('api_key')
  const [apiKey, setApiKey] = useState('')
  const [credentialsJson, setCredentialsJson] = useState('')
  const [defaultLabels, setDefaultLabels] = useState('')
  const [authCode, setAuthCode] = useState('')
  const [isExchangingCode, setIsExchangingCode] = useState(false)

  const fetchAllSites = async () => {
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const [resWp, resBlogger, resProjects] = await Promise.all([
        fetch(`${API_BASE}/wordpress-sites/`),
        fetch(`${API_BASE}/blogger-sites/`),
        fetch(`${API_BASE}/projects/`),
      ])

      if (resWp.ok) setWpSites(await resWp.json())
      if (resBlogger.ok) setBloggerSites(await resBlogger.json())
      if (resProjects.ok) {
        const dataProjects = await resProjects.json()
        setProjects(dataProjects)
        if (dataProjects.length > 0 && !projectId) setProjectId(String(dataProjects[0].id))
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối máy chủ API: ${err.message}`, type: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { fetchAllSites() }, [])

  const resetForm = () => {
    setIsEditing(false)
    setEditingSiteId(null)
    setName('')
    setSiteUrl('')
    setUsername('')
    setAppPassword('')
    setBloggerName('')
    setBlogId('')
    setBlogUrl('')
    setApiKey('')
    setCredentialsJson('')
    setDefaultLabels('')
    if (projects.length > 0) setProjectId(String(projects[0].id))
  }

  const handleStartEditWp = (site: WordPressSite) => {
    setIsEditing(true)
    setEditingSiteId(site.id)
    setEditingCmsType('wordpress')
    setSelectedCmsType('wordpress')
    setProjectId(String(site.project_id || '1'))
    setName(site.name)
    setSiteUrl(site.site_url)
    setUsername(site.username)
    setAppPassword('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleStartEditBlogger = (site: BloggerSite) => {
    setIsEditing(true)
    setEditingSiteId(site.id)
    setEditingCmsType('blogger')
    setSelectedCmsType('blogger')
    setProjectId(String(site.project_id || '1'))
    setBloggerName(site.name)
    setBlogId(site.blog_id)
    setBlogUrl(site.blog_url)
    setAuthMode(site.auth_mode || 'api_key')
    setApiKey('')
    setCredentialsJson('')
    setDefaultLabels(site.default_labels || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const API_BASE = getApiBase()

    if (selectedCmsType === 'wordpress') {
      setStatusMsg({ text: 'Đang lưu và kiểm tra kết nối tới trang WordPress...', type: 'info' })
      try {
        let url = `${API_BASE}/wordpress-sites/`
        let method = 'POST'
        let bodyData: any = {
          project_id: parseInt(projectId) || 1,
          name: name.trim(),
          site_url: siteUrl.trim(),
          username: username.trim(),
        }

        if (isEditing && editingSiteId && editingCmsType === 'wordpress') {
          url = `${API_BASE}/wordpress-sites/${editingSiteId}`
          method = 'PUT'
          if (appPassword.trim()) bodyData.application_password = appPassword.trim()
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
          fetchAllSites()
        } else {
          const err = await res.json()
          setStatusMsg({ text: `Lỗi: ${err.detail || 'Không thể lưu cài đặt website WordPress'}`, type: 'error' })
        }
      } catch (err: any) {
        setStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
      } finally {
        setIsSaving(false)
      }
    } else {
      setStatusMsg({ text: 'Đang lưu và kiểm tra kết nối tới Google Blogger...', type: 'info' })
      try {
        let url = `${API_BASE}/blogger-sites/`
        let method = 'POST'
        let bodyData: any = {
          project_id: parseInt(projectId) || 1,
          name: bloggerName.trim(),
          blog_id: blogId.trim(),
          blog_url: blogUrl.trim(),
          auth_mode: authMode,
          default_labels: defaultLabels.trim() || undefined,
        }

        if (isEditing && editingSiteId && editingCmsType === 'blogger') {
          url = `${API_BASE}/blogger-sites/${editingSiteId}`
          method = 'PUT'
          if (apiKey.trim()) bodyData.api_key = apiKey.trim()
          if (credentialsJson.trim()) bodyData.credentials_json = credentialsJson.trim()
        } else {
          if (apiKey.trim()) bodyData.api_key = apiKey.trim()
          if (credentialsJson.trim()) bodyData.credentials_json = credentialsJson.trim()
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
              ? `Cập nhật website Blogger "${savedSite.name}" thành công! Kết nối: ${savedSite.is_verified ? 'HỢP LỆ' : 'CẦN KIỂM TRA LẠI'}`
              : `Thêm mới website Blogger "${savedSite.name}" thành công! Kết nối: ${savedSite.is_verified ? 'HỢP LỆ' : 'CẦN KIỂM TRA LẠI'}`,
            type: savedSite.is_verified ? 'success' : 'info'
          })
          resetForm()
          fetchAllSites()
        } else {
          const err = await res.json()
          setStatusMsg({ text: `Lỗi: ${err.detail || 'Không thể lưu cài đặt website Blogger'}`, type: 'error' })
        }
      } catch (err: any) {
        setStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
      } finally {
        setIsSaving(false)
      }
    }
  }

  const handleTestWp = async (siteId: number) => {
    setTestingId({ id: siteId, type: 'wordpress' })
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/wordpress-sites/${siteId}/test`, { method: 'POST' })
      const data = await res.json()
      setStatusMsg({
        text: data.success ? `Kiểm tra WordPress thành công: ${data.message}` : `Kiểm tra WordPress thất bại: ${data.message}`,
        type: data.success ? 'success' : 'error'
      })
      fetchAllSites()
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối: ${err.message}`, type: 'error' })
    } finally {
      setTestingId(null)
    }
  }

  const handleAuthorizeGoogle = async (siteId?: number) => {
    const targetId = siteId || editingSiteId
    if (!targetId) {
      setStatusMsg({ text: 'Vui lòng bấm Lưu Cấu Hình trước khi lấy link ủy quyền OAuth 2.0!', type: 'error' })
      return
    }

    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/blogger-sites/${targetId}/auth-url`)
      const data = await res.json()
      if (res.ok && data.auth_url) {
        window.open(data.auth_url, '_blank')
        setStatusMsg({
          text: 'Đã mở trang đăng nhập Google trong tab mới. Hãy cấp quyền cho Blogger, sau đó hệ thống sẽ tự động cập nhật token!',
          type: 'info',
        })
      } else {
        setStatusMsg({ text: `Lỗi tạo link ủy quyền: ${data.detail || data.error}`, type: 'error' })
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối: ${err.message}`, type: 'error' })
    }
  }

  const handleExchangeCode = async (siteId?: number) => {
    const targetId = siteId || editingSiteId
    if (!targetId) {
      setStatusMsg({ text: 'Vui lòng lưu cấu hình Blogger trước!', type: 'error' })
      return
    }
    if (!authCode.trim()) {
      setStatusMsg({ text: 'Vui lòng nhập mã Authorization Code từ Google!', type: 'error' })
      return
    }

    setIsExchangingCode(true)
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/blogger-sites/${targetId}/exchange-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: authCode.trim() }),
      })
      const data = await res.json()
      if (data.success) {
        setStatusMsg({ text: '🎉 Đã lấy và lưu OAuth 2.0 Token thành công! Bạn đã có quyền đăng bài lên Blogger.', type: 'success' })
        setAuthCode('')
        fetchAllSites()
      } else {
        setStatusMsg({ text: `Lỗi từ Google: ${data.error}`, type: 'error' })
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối: ${err.message}`, type: 'error' })
    } finally {
      setIsExchangingCode(false)
    }
  }

  const handleTestBlogger = async (siteId: number) => {
    setTestingId({ id: siteId, type: 'blogger' })
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/blogger-sites/${siteId}/test`, { method: 'POST' })
      const data = await res.json()
      setStatusMsg({
        text: data.success ? `Kiểm tra Blogger thành công: ${data.message}` : `Kiểm tra Blogger thất bại: ${data.message}`,
        type: data.success ? 'success' : 'error'
      })
      fetchAllSites()
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối: ${err.message}`, type: 'error' })
    } finally {
      setTestingId(null)
    }
  }

  const handleDeleteWp = async (siteId: number, siteName: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa website WordPress "${siteName}" không?`)) return
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/wordpress-sites/${siteId}`, { method: 'DELETE' })
      if (res.ok) {
        setStatusMsg({ text: `Đã xóa website WordPress "${siteName}" thành công!`, type: 'success' })
        fetchAllSites()
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi khi xóa: ${err.message}`, type: 'error' })
    }
  }

  const handleDeleteBlogger = async (siteId: number, siteName: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa website Blogger "${siteName}" không?`)) return
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/blogger-sites/${siteId}`, { method: 'DELETE' })
      if (res.ok) {
        setStatusMsg({ text: `Đã xóa website Blogger "${siteName}" thành công!`, type: 'success' })
        fetchAllSites()
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi khi xóa: ${err.message}`, type: 'error' })
    }
  }

  const totalSites = wpSites.length + bloggerSites.length

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <Globe className="w-8 h-8 text-indigo-600" /> Quản Lý Website
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            Kết nối và quản lý xuất bản đa nền tảng: <strong>WordPress</strong> (REST API) & <strong>Google Blogger</strong> (Blogger API v3).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterType('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${filterType === 'all' ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'}`}
          >
            Tất Cả ({totalSites})
          </button>
          <button
            onClick={() => setFilterType('wordpress')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${filterType === 'wordpress' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-indigo-600 border border-slate-200'}`}
          >
            <Globe className="w-3.5 h-3.5" /> WordPress ({wpSites.length})
          </button>
          <button
            onClick={() => setFilterType('blogger')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${filterType === 'blogger' ? 'bg-amber-600 text-white shadow-sm' : 'bg-white text-amber-600 border border-slate-200'}`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Blogger ({bloggerSites.length})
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

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl ${selectedCmsType === 'wordpress' ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`}>
              {selectedCmsType === 'wordpress' ? <Globe className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {isEditing ? `Chỉnh Sửa Website ${editingCmsType === 'wordpress' ? 'WordPress' : 'Blogger'}` : 'Thêm Website Mới'}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Chọn nền tảng và điền thông tin để kết nối tự động xuất bản bài viết chuẩn SEO.
              </p>
            </div>
          </div>

          {!isEditing && (
            <div className="flex items-center p-1 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => setSelectedCmsType('wordpress')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                  selectedCmsType === 'wordpress' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Globe className="w-4 h-4" /> WordPress
              </button>
              <button
                type="button"
                onClick={() => setSelectedCmsType('blogger')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                  selectedCmsType === 'blogger' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-4 h-4" /> Blogger
              </button>
            </div>
          )}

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
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Thuộc Dự Án Workspace
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Dự án #{p.id} - {p.name}
                </option>
              ))}
            </select>
          </div>

          {selectedCmsType === 'wordpress' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tên Gợi Nhớ Website <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Blog Tin Tức Công Nghệ"
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Địa Chỉ URL Website <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                  placeholder="https://mywordpressblog.com"
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tài Khoản WordPress (Username) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin hoặc email quản trị"
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  WordPress Application Password {isEditing ? '(Để trống nếu giữ nguyên)' : <span className="text-rose-500">*</span>}
                </label>
                <input
                  type="password"
                  required={!isEditing}
                  value={appPassword}
                  onChange={(e) => setAppPassword(e.target.value)}
                  placeholder="xxxx xxxx xxxx xxxx"
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Tạo trong WP Admin &rarr; Users &rarr; Profile &rarr; Application Passwords.
                </p>
              </div>
            </div>
          )}

          {selectedCmsType === 'blogger' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Tên Gợi Nhớ Blog <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={bloggerName}
                    onChange={(e) => setBloggerName(e.target.value)}
                    placeholder="Ví dụ: Trang Blogspot Tin Tức AZ"
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm text-slate-900 font-medium focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Blog ID trên Blogger <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={blogId}
                    onChange={(e) => setBlogId(e.target.value)}
                    placeholder="Ví dụ: 8273619283746192837"
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Lấy dãy số Blog ID từ đường link quản trị Blogger: blogger.com/blog/posts/<strong>[BLOG_ID]</strong>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Địa Chỉ URL Blog (Blog URL) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="url"
                    required
                    value={blogUrl}
                    onChange={(e) => setBlogUrl(e.target.value)}
                    placeholder="https://myblogname.blogspot.com"
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Phương Thức Xác Thực (Auth Mode)
                  </label>
                  <select
                    value={authMode}
                    onChange={(e) => setAuthMode(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold bg-white text-slate-900 focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="api_key">Google Blogger API Key (Đơn giản)</option>
                    <option value="oauth2_token">Google OAuth2 Access Token / Refresh Token</option>
                    <option value="service_account">Google Service Account JSON</option>
                  </select>
                </div>
              </div>

              {authMode === 'oauth2_token' && (
                <div className="p-6 bg-amber-50/40 border border-amber-200 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900 text-sm">Cấu Hình Google OAuth 2.0 (Toàn Quyền Đăng Bài)</span>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => handleAuthorizeGoogle()}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs shadow-sm transition"
                      >
                        🔗 Lấy Link Ủy Quyền Google
                      </button>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Client Secret JSON hoặc Access / Refresh Token {isEditing ? '(Để trống nếu giữ nguyên)' : <span className="text-rose-500">*</span>}
                    </label>
                    <textarea
                      rows={4}
                      required={!isEditing}
                      value={credentialsJson}
                      onChange={(e) => setCredentialsJson(e.target.value)}
                      placeholder='Dán nội dung file client_secret.json tải từ Google Cloud Console hoặc dán Access/Refresh token JSON:
{"installed": {"client_id": "...", "client_secret": "..."}}'
                      className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 bg-white focus:ring-2 focus:ring-amber-500"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      💡 <strong>Hướng dẫn:</strong> Tải file <code>client_secret_xxx.json</code> từ Google Cloud Console dán vào đây, sau đó bấm <strong>Lấy Link Ủy Quyền Google</strong> để cấp quyền đăng bài.
                    </p>
                  </div>
                  {isEditing && (
                    <div className="pt-3 border-t border-amber-200/60 flex items-center gap-3">
                      <input
                        type="text"
                        value={authCode}
                        onChange={(e) => setAuthCode(e.target.value)}
                        placeholder="Dán mã Authorization Code (4/0A...) nếu Google chuyển hướng localhost"
                        className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-mono bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleExchangeCode()}
                        disabled={isExchangingCode || !authCode.trim()}
                        className="px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition"
                      >
                        {isExchangingCode ? 'Đang đổi token...' : 'Xác Nhận & Lấy Token'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {authMode === 'service_account' && (
                <div className="p-6 bg-slate-50 border border-slate-200 rounded-3xl space-y-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Google Service Account JSON {isEditing ? '(Để trống nếu giữ nguyên)' : <span className="text-rose-500">*</span>}
                  </label>
                  <textarea
                    rows={4}
                    required={!isEditing}
                    value={credentialsJson}
                    onChange={(e) => setCredentialsJson(e.target.value)}
                    placeholder='{"type": "service_account", "client_email": "xxx@project.iam.gserviceaccount.com", "private_key": "-----BEGIN PRIVATE KEY-----..."}'
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 bg-white focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-slate-500">
                    ⚠️ Bạn phải thêm email của Service Account làm Tác giả (Author) hoặc Quản trị viên trong phần Cài đặt Blog trên Blogger.com.
                  </p>
                </div>
              )}

              {authMode === 'api_key' && (
                <div className="p-6 bg-slate-50 border border-slate-200 rounded-3xl space-y-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Google Blogger API Key {isEditing ? '(Để trống nếu giữ nguyên)' : <span className="text-rose-500">*</span>}
                  </label>
                  <input
                    type="password"
                    required={!isEditing}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono text-slate-900 bg-white focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-amber-700 font-medium">
                    ⚠️ API Key của Google chỉ cho phép Đọc / Test kết nối. Để Đăng bài, Google bắt buộc phải dùng OAuth 2.0.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nhãn (Labels) Mặc Định (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={defaultLabels}
                  onChange={(e) => setDefaultLabels(e.target.value)}
                  placeholder="Ví dụ: Công Nghệ, Tin Tức, Hướng Dẫn"
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm text-slate-900 font-medium focus:ring-2 focus:ring-amber-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Các nhãn phân cách nhau bằng dấu phẩy. Tự động được gắn vào bài viết khi xuất bản lên Blogger.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            {isEditing && (
              <button
                type="button"
                onClick={resetForm}
                className="py-3 px-6 rounded-2xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 transition"
              >
                Hủy Bỏ
              </button>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className={`py-3 px-8 text-white font-black rounded-2xl transition shadow-lg flex items-center gap-2 text-sm ${
                selectedCmsType === 'wordpress'
                  ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-100'
                  : 'bg-amber-600 hover:bg-amber-700 shadow-amber-100'
              }`}
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Đang Lưu & Kiểm Tra...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" /> {isEditing ? 'Cập Nhật Website' : 'Lưu & Kết Nối Website'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" /> Danh Sách Website Đã Cấu Hình ({totalSites})
          </h2>
          <button
            onClick={fetchAllSites}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-white rounded-xl border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Làm Mới
          </button>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-400 font-bold text-sm bg-white rounded-3xl border border-slate-200 animate-pulse">
            Đang tải danh sách website...
          </div>
        ) : totalSites === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 font-medium space-y-2">
            <Globe className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
            <p className="text-base font-bold text-slate-600">Chưa có website nào được kết nối</p>
            <p className="text-xs">Hãy điền thông tin vào biểu mẫu phía trên để kết nối website WordPress hoặc Blogger đầu tiên của bạn.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(filterType === 'all' || filterType === 'wordpress') &&
              wpSites.map((site) => (
                <div
                  key={`wp-${site.id}`}
                  className="bg-white p-6 rounded-3xl border border-indigo-100 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 group ring-1 ring-indigo-50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md flex items-center gap-1">
                            <Globe className="w-3 h-3" /> WordPress
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                            Dự Án #{site.project_id}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-slate-900 mt-2 flex items-center gap-2">
                          {site.name}
                        </h3>
                      </div>
                      {site.is_verified ? (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-black">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Hợp Lệ
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-black">
                          <XCircle className="w-3.5 h-3.5 text-rose-600" /> Lỗi Xác Thực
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
                      onClick={() => handleTestWp(site.id)}
                      disabled={testingId?.id === site.id && testingId?.type === 'wordpress'}
                      className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${testingId?.id === site.id && testingId?.type === 'wordpress' ? 'animate-spin text-indigo-600' : ''}`} />
                      {testingId?.id === site.id && testingId?.type === 'wordpress' ? 'Đang Test...' : 'Test Kết Nối'}
                    </button>

                    <button
                      onClick={() => handleStartEditWp(site)}
                      className="py-2.5 px-4 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-xl text-xs transition flex items-center gap-1.5"
                      title="Chỉnh sửa cấu hình website WordPress này"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Sửa
                    </button>

                    <button
                      onClick={() => handleDeleteWp(site.id, site.name)}
                      className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs transition flex items-center gap-1.5"
                      title="Xóa website WordPress này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

            {(filterType === 'all' || filterType === 'blogger') &&
              bloggerSites.map((site) => (
                <div
                  key={`blogger-${site.id}`}
                  className="bg-white p-6 rounded-3xl border border-amber-100 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 group ring-1 ring-amber-50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md flex items-center gap-1">
                            <BookOpen className="w-3 h-3" /> Blogger
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                            Dự Án #{site.project_id}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-slate-900 mt-2 flex items-center gap-2">
                          {site.name}
                        </h3>
                      </div>
                      {site.has_oauth ? (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-black">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> OAuth Sẵn Sàng
                        </span>
                      ) : site.is_verified ? (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-xs font-black">
                          ⚠️ Chỉ Đọc (Cần OAuth)
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-black">
                          <XCircle className="w-3.5 h-3.5 text-rose-600" /> Lỗi Kết Nối
                        </span>
                      )}
                    </div>

                    <div className="mt-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-400 font-bold">Blog URL:</span>
                        <a
                          href={site.blog_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-amber-600 hover:underline flex items-center gap-1 font-bold"
                        >
                          {site.blog_url} <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-400 font-bold">Blog ID:</span>
                        <span className="font-bold text-slate-800 font-mono">{site.blog_id}</span>
                      </div>
                      <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-400 font-bold">Phương Thức:</span>
                        <span className="font-bold text-slate-700 uppercase">{site.auth_mode}</span>
                      </div>
                      {site.default_labels && (
                        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                          <span className="text-slate-400 font-bold">Nhãn Mặc Định:</span>
                          <span className="text-slate-700 font-medium">{site.default_labels}</span>
                        </div>
                      )}
                      {site.last_synced_at && (
                        <div className="flex items-center justify-between py-1.5">
                          <span className="text-slate-400 font-bold">Kiểm Tra Lần Cuối:</span>
                          <span className="text-slate-500">{new Date(site.last_synced_at).toLocaleString('vi-VN')}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
                    {!site.has_oauth && (
                      <button
                        onClick={() => handleAuthorizeGoogle(site.id)}
                        className="w-full py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        🔗 Ủy Quyền Google OAuth 2.0 (Để Đăng Bài)
                      </button>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleTestBlogger(site.id)}
                        disabled={testingId?.id === site.id && testingId?.type === 'blogger'}
                        className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-700 font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${testingId?.id === site.id && testingId?.type === 'blogger' ? 'animate-spin text-amber-600' : ''}`} />
                        {testingId?.id === site.id && testingId?.type === 'blogger' ? 'Đang Test...' : 'Test Kết Nối'}
                      </button>

                      <button
                        onClick={() => handleStartEditBlogger(site)}
                        className="py-2.5 px-4 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-xl text-xs transition flex items-center gap-1.5"
                        title="Chỉnh sửa cấu hình website Blogger này"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Sửa
                      </button>

                      <button
                        onClick={() => handleDeleteBlogger(site.id, site.name)}
                        className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs transition flex items-center gap-1.5"
                        title="Xóa website Blogger này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  )
}
