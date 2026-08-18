'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { 
  FileText, 
  Globe, 
  Send, 
  Trash2, 
  Download, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  Layers, 
  Eye, 
  Search,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  FolderOpen
} from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

const getBackendHost = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000`
  }
  return 'http://127.0.0.1:8000'
}

interface WordPressSite {
  id: number
  project_id: number
  name: string
  site_url: string
}

interface Project {
  id: number
  name: string
}

interface Article {
  id: number
  project_id: number
  title: string
  slug: string
  excerpt?: string
  content_html: string
  language: string
  tone: string
  focus_keyword?: string
  meta_title?: string
  meta_description?: string
  category_name?: string
  seo_score: number
  status: string
  created_at?: string
  updated_at?: string
}

export default function ArticlesPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [sites, setSites] = useState<WordPressSite[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')

  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)
  const [targetSiteId, setTargetSiteId] = useState<string>('1')
  const [publishMode, setPublishMode] = useState<'draft' | 'publish_now' | 'schedule' | 'local_only'>('draft')
  
  const [isLoading, setIsLoading] = useState(true)
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishStatusMsg, setPublishStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null)

  const fetchData = async () => {
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const [resProjects, resSites, resArticles] = await Promise.all([
        fetch(`${API_BASE}/projects/`),
        fetch(`${API_BASE}/wordpress-sites/`),
        fetch(`${API_BASE}/articles/`)
      ])

      if (resProjects.ok) {
        const pData = await resProjects.json()
        setProjects(pData)
      }
      if (resSites.ok) {
        const sData = await resSites.json()
        setSites(sData)
        if (sData.length > 0) {
          setTargetSiteId(String(sData[0].id))
        }
      }
      if (resArticles.ok) {
        const aData = await resArticles.json()
        setArticles(aData)
        if (aData.length > 0) {
          setSelectedArticle(aData[0])
        }
      }
    } catch (err) {
      console.error('Error fetching data:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // Filter articles based on project selection, status and search query
  const filteredArticles = articles.filter((art) => {
    const matchesProject = selectedProjectId === 'all' || art.project_id === selectedProjectId
    const matchesStatus = statusFilter === 'all' || art.status.toLowerCase() === statusFilter.toLowerCase()
    const matchesSearch = !searchQuery.trim() || art.title.toLowerCase().includes(searchQuery.toLowerCase()) || (art.focus_keyword && art.focus_keyword.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchesProject && matchesStatus && matchesSearch
  })

  // When project tab changes, automatically select the first article in that project
  const handleSelectProject = (projId: number | 'all') => {
    setSelectedProjectId(projId)
    const artsInProj = articles.filter((art) => projId === 'all' || art.project_id === projId)
    if (artsInProj.length > 0) {
      setSelectedArticle(artsInProj[0])
    } else {
      setSelectedArticle(null)
    }

    // Also auto-select matching wordpress site for publishing
    if (projId !== 'all') {
      const matchedSite = sites.find((s) => s.project_id === projId)
      if (matchedSite) {
        setTargetSiteId(String(matchedSite.id))
      }
    }
  }

  const handlePublish = async (articleId: number) => {
    setIsPublishing(true)
    setPublishStatusMsg({ text: 'Đang gửi lệnh và upload media tự động sang WordPress...', type: 'info' })
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/wordpress-sites/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article_id: articleId,
          wordpress_site_id: parseInt(targetSiteId) || 1,
          publish_mode: publishMode,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setPublishStatusMsg({
          text: `Đồng bộ bài sang WordPress thành công! Mã bài viết: #${data.wp_id || 'Mới'} • Chế độ: ${publishMode.toUpperCase()}`,
          type: 'success'
        })
        fetchData()
      } else {
        setPublishStatusMsg({
          text: `Đồng bộ bài thất bại: ${data.error || 'Lỗi không xác định'}`,
          type: 'error'
        })
      }
    } catch (err: any) {
      setPublishStatusMsg({ text: `Lỗi kết nối mạng: ${err.message}`, type: 'error' })
    } finally {
      setIsPublishing(false)
    }
  }

  const handleDeleteArticle = async (articleId: number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bài viết này không?')) return
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/articles/${articleId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setArticles(articles.filter((a) => a.id !== articleId))
        if (selectedArticle?.id === articleId) {
          const remaining = articles.filter((a) => a.id !== articleId)
          setSelectedArticle(remaining.length > 0 ? remaining[0] : null)
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  const formatDemoContentHtml = (htmlStr: string) => {
    if (!htmlStr) return ''
    const HOST = getBackendHost()
    let formatted = htmlStr.replace(/src="\/storage\//g, `src="${HOST}/storage/`)
    formatted = formatted.replace(/src="http:\/\/localhost:3000\/storage\//g, `src="${HOST}/storage/`)
    formatted = formatted.replace(/src="http:\/\/127.0.0.1:3000\/storage\//g, `src="${HOST}/storage/`)
    return formatted
  }

  const getProjectName = (projId: number) => {
    const site = sites.find((s) => s.project_id === projId)
    if (site) return site.name
    const proj = projects.find((p) => p.id === projId)
    if (proj) return proj.name
    return `Dự Án #${projId}`
  }

  const getProjectSiteUrl = (projId: number) => {
    const site = sites.find((s) => s.project_id === projId)
    return site?.site_url || ''
  }

  return (
    <div className="p-8 w-full max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <FileText className="w-8 h-8 text-indigo-600" />
            Quản Lý Bài Viết Theo Dự Án
          </h1>
          <p className="text-slate-500 mt-1">
            Xem và biên tập bài viết theo từng Website WordPress / Dự án, kiểm tra điểm SEO và đồng bộ bài lên web.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/create-content"
            className="flex items-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl transition shadow-lg shadow-indigo-100 text-sm"
          >
            <Sparkles className="w-4 h-4" /> Viết Bài Mới
          </Link>
        </div>
      </div>

      {/* Tabs Chọn Dự Án / Website WordPress */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b pb-2 px-2">
          <span className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-indigo-600" />
            Chọn Dự Án / Website WordPress Cần Xem:
          </span>
          <span className="text-xs font-bold text-slate-500">
            Tổng cộng {articles.length} bài viết trên toàn hệ thống
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {/* Nút Tất Cả Dự Án */}
          <button
            onClick={() => handleSelectProject('all')}
            className={`px-5 py-3 rounded-2xl font-bold text-sm transition flex items-center gap-2.5 whitespace-nowrap ${
              selectedProjectId === 'all'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Tất Cả Dự Án</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
              selectedProjectId === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {articles.length}
            </span>
          </button>

          {/* Các Dự Án / Website WordPress Riêng Biệt */}
          {sites.map((site) => {
            const count = articles.filter((a) => a.project_id === site.project_id).length
            const isSelected = selectedProjectId === site.project_id
            return (
              <button
                key={site.id}
                onClick={() => handleSelectProject(site.project_id)}
                className={`px-5 py-3 rounded-2xl font-bold text-sm transition flex items-center gap-2.5 whitespace-nowrap ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>{site.name}</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Grid: Left Column List - Right Column Preview & Action */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Danh Sách Bài Viết Của Dự Án */}
        <div className="lg:col-span-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col h-[820px]">
          {/* Bộ Lọc Tìm Kiếm & Trạng Thái */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm bài theo tiêu đề, từ khóa..."
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
              <span>{filteredArticles.length} bài viết</span>
              <div className="flex gap-1">
                {['all', 'ready', 'published', 'draft'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg uppercase text-[10px] font-black transition ${
                      statusFilter === st ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'all' ? 'Tất Cả' : st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* List Scroll */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {isLoading ? (
              <div className="p-8 text-center text-slate-400 font-medium text-sm">
                Đang tải danh sách bài viết...
              </div>
            ) : filteredArticles.length === 0 ? (
              <div className="p-12 text-center text-slate-400 space-y-3">
                <FileText className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
                <p className="font-bold text-slate-600 text-sm">Chưa có bài viết nào</p>
                <p className="text-xs">
                  {selectedProjectId === 'all' 
                    ? 'Chưa có bài viết nào được tạo trên hệ thống.' 
                    : `Dự Án "${getProjectName(selectedProjectId as number)}" chưa có bài viết.`}
                </p>
                <Link
                  href="/create-content"
                  className="inline-block mt-2 px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl text-xs"
                >
                  + Viết bài cho dự án này
                </Link>
              </div>
            ) : (
              filteredArticles.map((art) => {
                const isSelected = selectedArticle?.id === art.id
                return (
                  <div
                    key={art.id}
                    onClick={() => setSelectedArticle(art)}
                    className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col justify-between space-y-2.5 group ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm ring-1 ring-indigo-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {getProjectName(art.project_id)}
                        </span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                          art.status === 'published' ? 'bg-emerald-100 text-emerald-800' :
                          art.status === 'ready' ? 'bg-indigo-100 text-indigo-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {art.status}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-sm line-clamp-2 group-hover:text-indigo-600 transition">
                        {art.title}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100 font-mono">
                      <span>Điểm SEO: <strong className="text-slate-800 font-sans">{art.seo_score}/100</strong></span>
                      {art.focus_keyword && (
                        <span className="text-[11px] truncate max-w-[120px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-sans">
                          {art.focus_keyword}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Cột Chi Tiết & Preview Bài Viết */}
        <div className="lg:col-span-8 space-y-6">
          {selectedArticle ? (
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              {/* Header Bài Viết */}
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b pb-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-3 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-black rounded-lg uppercase flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      Dự Án: {getProjectName(selectedArticle.project_id)}
                    </span>
                    <span className="px-3 py-1 bg-slate-100 text-slate-700 text-xs font-bold rounded-lg font-mono">
                      Mã: #{selectedArticle.id}
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-slate-900 leading-snug">
                    {selectedArticle.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`http://127.0.0.1:8000/api/v1/articles/${selectedArticle.id}/export-json`}
                    target="_blank"
                    className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition text-xs font-bold flex items-center gap-1.5"
                    title="Export JSON bài viết"
                  >
                    <Download className="w-4 h-4" /> JSON
                  </Link>
                  <button
                    onClick={() => handleDeleteArticle(selectedArticle.id)}
                    className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition text-xs font-bold"
                    title="Xóa bài viết"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Bảng Đồng Bộ Bài Sang WordPress */}
              <div className="p-6 bg-indigo-50/60 rounded-3xl border border-indigo-100 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-indigo-950 uppercase tracking-wider flex items-center gap-2">
                    <Send className="w-4 h-4 text-indigo-600" />
                    Đồng Bộ Bài Viết Này Sang Website WordPress
                  </h3>
                  <span className="text-xs font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                    Tự động upload hình Thumbnail & Inline
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Website WordPress Mục Tiêu
                    </label>
                    <select
                      value={targetSiteId}
                      onChange={(e) => setTargetSiteId(e.target.value)}
                      className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500"
                    >
                      {sites.map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.name} ({site.site_url})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Chế Độ Xuất Bản
                    </label>
                    <select
                      value={publishMode}
                      onChange={(e) => setPublishMode(e.target.value as any)}
                      className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="draft">Lưu Bản Nháp (WordPress Draft)</option>
                      <option value="publish_now">Đồng Công Khai Ngay (Publish)</option>
                      <option value="schedule">Lên Lịch Tự Động (Schedule)</option>
                      <option value="local_only">Chỉ Lưu Bản Cục Bộ</option>
                    </select>
                  </div>
                </div>

                <button
                  onClick={() => handlePublish(selectedArticle.id)}
                  disabled={isPublishing}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl transition shadow-xl shadow-indigo-100 flex items-center justify-center gap-2"
                >
                  {isPublishing ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" /> Đang Xử Lý Đồng Bộ...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" /> Gửi Quyết Định Đồng Bộ Sang WordPress
                    </>
                  )}
                </button>

                {publishStatusMsg && (
                  <div className={`p-4 rounded-2xl border text-sm font-bold ${
                    publishStatusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' :
                    publishStatusMsg.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-900' :
                    'bg-white border-indigo-200 text-indigo-900'
                  }`}>
                    {publishStatusMsg.text}
                  </div>
                )}
              </div>

              {/* Thông Tin SEO Meta */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
                <div>
                  <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">Từ Khóa Chính</span>
                  <span className="font-bold text-slate-800">{selectedArticle.focus_keyword || 'Chưa thiết lập'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">Chuyên Mục (Category)</span>
                  <span className="font-bold text-slate-800">{selectedArticle.category_name || 'Mặc định'}</span>
                </div>
                <div className="md:col-span-2">
                  <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">Mô Tả Meta Description</span>
                  <p className="text-slate-700 font-medium">{selectedArticle.meta_description || 'Không có'}</p>
                </div>
              </div>

              {/* Xem Trước Nội Dung Thân Bài HTML */}
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-slate-400 block mb-3">
                  Nội Dung Bài Viết (Xem Trước)
                </span>
                <div
                  className="p-8 border border-slate-200 rounded-3xl bg-white prose max-w-none text-base font-sans text-slate-800 space-y-4"
                  dangerouslySetInnerHTML={{ __html: formatDemoContentHtml(selectedArticle.content_html) }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-white p-16 rounded-3xl border border-slate-200 text-center text-slate-400 font-medium space-y-2">
              <Eye className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
              <p className="text-base font-bold text-slate-600">Chọn một bài viết để xem chi tiết</p>
              <p className="text-xs">Bấm vào bài viết bên cột trái để xem trước nội dung và đồng sang WordPress.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}