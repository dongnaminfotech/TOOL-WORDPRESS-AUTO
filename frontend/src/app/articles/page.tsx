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
  RefreshCw, 
  BookOpen, 
  Save, 
  History, 
  RotateCcw, 
  Code, 
  Layout, 
  X,
  Plus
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

interface BloggerSite {
  id: number
  project_id: number
  name: string
  blog_id: string
  blog_url: string
}

interface Project {
  id: number
  name: string
}

interface ArticleVersion {
  id: number
  version_number: number
  title: string
  content_html: string
  meta_title?: string
  meta_description?: string
  change_summary?: string
  created_at: string
}

interface Article {
  id: number
  project_id: number
  content_type: string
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
  sync_status: string
  created_at?: string
  updated_at?: string
}

export default function ArticlesPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [wpSites, setWpSites] = useState<WordPressSite[]>([])
  const [bloggerSites, setBloggerSites] = useState<BloggerSite[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')

  // Selected Article & Editor State
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)
  const [editorMode, setEditorMode] = useState<'visual' | 'html' | 'preview'>('visual')
  const [editTitle, setEditTitle] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [editContent, setEditContent] = useState('')
  const [editExcerpt, setEditExcerpt] = useState('')
  const [editMetaTitle, setEditMetaTitle] = useState('')
  const [editMetaDesc, setEditMetaDesc] = useState('')
  const [editKeyword, setEditKeyword] = useState('')
  const [editCategory, setEditCategory] = useState('')

  // Versions & Save State
  const [versions, setVersions] = useState<ArticleVersion[]>([])
  const [showVersionsModal, setShowVersionsModal] = useState(false)
  const [isSavingLocal, setIsSavingLocal] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [targetPlatform, setTargetPlatform] = useState<'wordpress' | 'blogger'>('wordpress')
  const [targetSiteId, setTargetSiteId] = useState<string>('')
  const [publishMode, setPublishMode] = useState<'draft' | 'publish_now' | 'schedule' | 'local_only'>('draft')
  
  const [isLoading, setIsLoading] = useState(true)
  const [publishStatusMsg, setPublishStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info'; url?: string } | null>(null)

  const fetchData = async () => {
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const [resProjects, resWp, resBlogger, resArticles] = await Promise.all([
        fetch(`${API_BASE}/projects/`),
        fetch(`${API_BASE}/wordpress-sites/`),
        fetch(`${API_BASE}/blogger-sites/`),
        fetch(`${API_BASE}/articles/`),
      ])

      if (resProjects.ok) setProjects(await resProjects.json())
      if (resWp.ok) {
        const wpData = await resWp.json()
        setWpSites(wpData)
        if (wpData.length > 0 && targetPlatform === 'wordpress' && !targetSiteId) {
          setTargetSiteId(String(wpData[0].id))
        }
      }
      if (resBlogger.ok) {
        const bgData = await resBlogger.json()
        setBloggerSites(bgData)
        if (bgData.length > 0 && targetPlatform === 'blogger' && !targetSiteId) {
          setTargetSiteId(String(bgData[0].id))
        }
      }
      if (resArticles.ok) {
        const aData = await resArticles.json()
        setArticles(aData)
        if (aData.length > 0 && !selectedArticle) {
          loadArticleIntoEditor(aData[0])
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

  const loadArticleIntoEditor = (art: Article) => {
    setSelectedArticle(art)
    setEditTitle(art.title || '')
    setEditSlug(art.slug || '')
    setEditContent(art.content_html || '')
    setEditExcerpt(art.excerpt || '')
    setEditMetaTitle(art.meta_title || art.title || '')
    setEditMetaDesc(art.meta_description || art.excerpt || '')
    setEditKeyword(art.focus_keyword || '')
    setEditCategory(art.category_name || '')
    fetchVersions(art.id)
  }

  const fetchVersions = async (artId: number) => {
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/articles/${artId}/versions`)
      if (res.ok) setVersions(await res.json())
    } catch (err) {}
  }

  const generateSlug = (str: string) => {
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')
  }

  const handleTitleChange = (newTitle: string) => {
    setEditTitle(newTitle)
    if (!editSlug || editSlug === generateSlug(editTitle)) {
      setEditSlug(generateSlug(newTitle))
    }
  }

  const handleSaveLocal = async () => {
    if (!selectedArticle) return
    setIsSavingLocal(true)
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/articles/${selectedArticle.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle,
          slug: editSlug,
          content_html: editContent,
          excerpt: editExcerpt,
          meta_title: editMetaTitle,
          meta_description: editMetaDesc,
          focus_keyword: editKeyword,
          category_name: editCategory,
          change_summary: 'Lưu thủ công từ trình soạn thảo V3',
        }),
      })

      if (res.ok) {
        const updated = await res.json()
        setSelectedArticle(updated)
        setPublishStatusMsg({ text: 'Đã lưu cục bộ bài viết thành công (Tạo phiên bản mới)!', type: 'success' })
        fetchVersions(selectedArticle.id)
        fetchData()
      }
    } catch (err: any) {
      setPublishStatusMsg({ text: `Lỗi khi lưu: ${err.message}`, type: 'error' })
    } finally {
      setIsSavingLocal(false)
    }
  }

  const handleRestoreVersion = async (versionId: number) => {
    if (!selectedArticle) return
    if (!confirm('Bạn có chắc chắn muốn khôi phục lại phiên bản này?')) return
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/articles/${selectedArticle.id}/versions/${versionId}/restore`, {
        method: 'POST'
      })
      if (res.ok) {
        const restored = await res.json()
        loadArticleIntoEditor(restored)
        setShowVersionsModal(false)
        setPublishStatusMsg({ text: 'Đã phục hồi phiên bản thành công!', type: 'success' })
      }
    } catch (err: any) {
      setPublishStatusMsg({ text: `Lỗi: ${err.message}`, type: 'error' })
    }
  }

  const handlePublish = async () => {
    if (!selectedArticle || !targetSiteId) {
      setPublishStatusMsg({ text: 'Vui lòng chọn website đích trước khi xuất bản!', type: 'error' })
      return
    }

    setIsPublishing(true)
    const platformName = targetPlatform === 'wordpress' ? 'WordPress' : 'Google Blogger'
    setPublishStatusMsg({ text: `Đang gửi lệnh xuất bản sang ${platformName}...`, type: 'info' })
    
    try {
      const API_BASE = getApiBase()
      let endpoint = targetPlatform === 'wordpress' ? `${API_BASE}/wordpress-sites/publish` : `${API_BASE}/blogger-sites/publish`
      let payload: any = {
        article_id: selectedArticle.id,
        publish_mode: publishMode,
      }
      if (targetPlatform === 'wordpress') payload.wordpress_site_id = parseInt(targetSiteId)
      else payload.blogger_site_id = parseInt(targetSiteId)

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (res.ok && data.success) {
        setPublishStatusMsg({
          text: `Xuất bản thành công sang ${platformName}! Chế độ: ${publishMode.toUpperCase()}`,
          type: 'success',
          url: data.published_url || ''
        })
        fetchData()
      } else {
        setPublishStatusMsg({ text: `Lỗi: ${data.error || data.detail || 'Thất bại'}`, type: 'error' })
      }
    } catch (err: any) {
      setPublishStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
    } finally {
      setIsPublishing(false)
    }
  }

  const filteredArticles = articles.filter((art) => {
    const matchesProject = selectedProjectId === 'all' || art.project_id === selectedProjectId
    const matchesStatus = statusFilter === 'all' || art.status.toLowerCase() === statusFilter.toLowerCase()
    const matchesSearch = !searchQuery.trim() || art.title.toLowerCase().includes(searchQuery.toLowerCase()) || (art.focus_keyword && art.focus_keyword.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchesProject && matchesStatus && matchesSearch
  })

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <FileText className="w-8 h-8 text-indigo-600" /> Trình Quản Trị & Soạn Thảo Bài Viết V3
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            Chỉnh sửa trực tiếp nội dung, tối ưu SEO, lịch sử phiên bản và xuất bản đa nền tảng <strong>WordPress</strong> & <strong>Blogger</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/create-content"
            className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs transition shadow-md shadow-indigo-100 flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" /> Viết Bài Mới
          </Link>
        </div>
      </div>

      {publishStatusMsg && (
        <div className={`p-4 rounded-2xl border text-sm font-bold flex items-center justify-between shadow-sm ${
          publishStatusMsg?.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' :
          publishStatusMsg?.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-900' :
          'bg-indigo-50 border-indigo-200 text-indigo-900'
        }`}>
          <div>
            <div>{publishStatusMsg?.text}</div>
            {publishStatusMsg?.url && (
              <a href={publishStatusMsg.url} target="_blank" rel="noreferrer" className="underline font-black text-indigo-700 text-xs inline-flex items-center gap-1 mt-1">
                Xem bài viết trực tiếp trên website <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <button onClick={() => setPublishStatusMsg(null)} className="p-1 hover:bg-black/5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Grid: Left = Articles Selector, Right = Full Editor & Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Articles List */}
        <div className="lg:col-span-4 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-black uppercase text-slate-500 tracking-wider">
              Danh Sách Bài Viết ({filteredArticles.length})
            </span>
            <button onClick={fetchData} className="p-1 text-slate-400 hover:text-slate-600 rounded">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tiêu đề, từ khóa..."
              className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-2 max-h-[700px] overflow-y-auto pr-1">
            {filteredArticles.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-medium text-xs">
                Không tìm thấy bài viết nào.
              </div>
            ) : (
              filteredArticles.map((art) => (
                <div
                  key={art.id}
                  onClick={() => loadArticleIntoEditor(art)}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-1.5 ${
                    selectedArticle?.id === art.id
                      ? 'bg-indigo-50/70 border-indigo-300 ring-2 ring-indigo-500 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                      #{art.id} • Dự án #{art.project_id}
                    </span>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md">
                      {art.status}
                    </span>
                  </div>

                  <h4 className="font-bold text-xs text-slate-900 line-clamp-2 leading-snug">
                    {art.title}
                  </h4>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                    <span>{art.category_name || 'Mặc định'}</span>
                    <span className="font-bold text-emerald-600">SEO: {art.seo_score || 90}/100</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Middle & Right: Full Editor & Publishing Sidebar */}
        <div className="lg:col-span-8 space-y-6">
          {selectedArticle ? (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              {/* Editor Mode Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setEditorMode('visual')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                      editorMode === 'visual' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layout className="w-3.5 h-3.5" /> Trực Quan (Visual)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('html')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                      editorMode === 'html' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Code className="w-3.5 h-3.5" /> Mã HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                      editorMode === 'preview' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> Xem Trước
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVersionsModal(true)}
                    className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 transition"
                  >
                    <History className="w-3.5 h-3.5 text-indigo-600" /> Lịch Sử Phiên Bản ({versions.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLocal}
                    disabled={isSavingLocal}
                    className="py-1.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5" /> {isSavingLocal ? 'Đang Lưu...' : 'Lưu Cục Bộ'}
                  </button>
                </div>
              </div>

              {/* Title & Slug Fields */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tiêu Đề Bài Viết (H1) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Nhập tiêu đề bài viết..."
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-2xl text-base font-black text-slate-900 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Đường Dẫn Tĩnh (Permalink Slug)
                  </label>
                  <input
                    type="text"
                    value={editSlug}
                    onChange={(e) => setEditSlug(e.target.value)}
                    placeholder="duong-dan-tinh-seo"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-mono text-slate-700 focus:ring-1 focus:ring-indigo-500 bg-slate-50"
                  />
                </div>
              </div>

              {/* Content Editor Area */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Nội Dung Thân Bài ({editorMode.toUpperCase()})
                </label>

                {editorMode === 'html' && (
                  <textarea
                    rows={16}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-xs font-mono text-slate-800 focus:ring-2 focus:ring-indigo-500 leading-relaxed bg-slate-900 text-slate-100"
                  />
                )}

                {editorMode === 'visual' && (
                  <textarea
                    rows={16}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-sans text-slate-900 focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                  />
                )}

                {editorMode === 'preview' && (
                  <div
                    className="p-6 border border-slate-200 rounded-2xl bg-slate-50/50 prose max-w-none text-sm text-slate-800 space-y-3 min-h-[350px]"
                    dangerouslySetInnerHTML={{ __html: editContent }}
                  />
                )}
              </div>

              {/* SEO Panel */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" /> Tối Ưu Hóa SEO & Google Snippet Preview
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Từ Khóa Chính (Focus Keyword)</label>
                    <input
                      type="text"
                      value={editKeyword}
                      onChange={(e) => setEditKeyword(e.target.value)}
                      placeholder="Ví dụ: máy lọc nước công nghiệp..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Chuyên Mục (Category)</label>
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      placeholder="Ví dụ: Tin Tức, Công Nghệ..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Tiêu Đề SEO (Meta Title)</label>
                    <input
                      type="text"
                      value={editMetaTitle}
                      onChange={(e) => setEditMetaTitle(e.target.value)}
                      placeholder="Tiêu đề hiển thị trên kết quả tìm kiếm Google..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Mô Tả SEO (Meta Description)</label>
                    <textarea
                      rows={2}
                      value={editMetaDesc}
                      onChange={(e) => setEditMetaDesc(e.target.value)}
                      placeholder="Đoạn mô tả tóm tắt hấp dẫn 150-160 ký tự..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                    />
                  </div>
                </div>

                {/* Live Google Search Snippet Preview */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Xem Trước Trên Google (SERP Preview):</span>
                  <div className="font-sans">
                    <div className="text-sm font-bold text-[#1a0dab] hover:underline cursor-pointer truncate">
                      {editMetaTitle || editTitle || 'Tiêu Đề Bài Viết'}
                    </div>
                    <div className="text-[11px] text-[#006621] truncate font-mono">
                      https://domain.com/{editSlug || 'duong-dan-bai-viet'}
                    </div>
                    <div className="text-xs text-[#545454] line-clamp-2 mt-0.5">
                      {editMetaDesc || editExcerpt || 'Mô tả bài viết sẽ xuất hiện tại đây khi hiển thị trên công cụ tìm kiếm Google...'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bảng Điều Khiển Xuất Bản (Publishing Panel) */}
              <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                    <Send className="w-4 h-4 text-indigo-600" /> Xuất Bản Đa Nền Tảng (WordPress & Blogger)
                  </h4>

                  <div className="flex items-center p-1 bg-slate-200/80 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setTargetPlatform('wordpress')}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition flex items-center gap-1 ${
                        targetPlatform === 'wordpress' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      <Globe className="w-3 h-3" /> WordPress
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetPlatform('blogger')}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition flex items-center gap-1 ${
                        targetPlatform === 'blogger' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      <BookOpen className="w-3 h-3" /> Blogger
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Website {targetPlatform === 'wordpress' ? 'WordPress' : 'Blogger'} Đích
                    </label>
                    {targetPlatform === 'wordpress' ? (
                      <select
                        value={targetSiteId}
                        onChange={(e) => setTargetSiteId(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-900"
                      >
                        {wpSites.map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.site_url})</option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={targetSiteId}
                        onChange={(e) => setTargetSiteId(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-900"
                      >
                        {bloggerSites.map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.blog_url})</option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Chế Độ Xuất Bản</label>
                    <select
                      value={publishMode}
                      onChange={(e) => setPublishMode(e.target.value as any)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-900"
                    >
                      <option value="draft">Lưu Bản Nháp (Draft)</option>
                      <option value="publish_now">Đăng Công Khai Ngay (Publish)</option>
                      <option value="schedule">Lên Lịch Tự Động (Schedule)</option>
                      <option value="local_only">Chỉ Lưu Cục Bộ (Local Only)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className={`w-full py-3.5 text-white font-black rounded-2xl transition shadow-lg flex items-center justify-center gap-2 text-xs ${
                    targetPlatform === 'wordpress'
                      ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-100'
                      : 'bg-amber-600 hover:bg-amber-700 shadow-amber-100'
                  }`}
                >
                  {isPublishing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Đang Xử Lý Xuất Bản...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {targetPlatform === 'wordpress' ? 'Xuất Bản Sang WordPress' : 'Xuất Bản Sang Google Blogger'}
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white p-16 rounded-3xl border border-slate-200 text-center text-slate-400 font-medium space-y-2">
              <Eye className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
              <p className="text-base font-bold text-slate-600">Chọn một bài viết để chỉnh sửa</p>
              <p className="text-xs">Bấm vào bài viết bên cột trái để mở trình soạn thảo đầy đủ.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal Lịch Sử Phiên Bản */}
      {showVersionsModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full rounded-3xl border border-slate-200 shadow-2xl p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <History className="w-5 h-5 text-indigo-600" /> Lịch Sử Phiên Bản #{selectedArticle?.id}
              </h3>
              <button onClick={() => setShowVersionsModal(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {versions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 font-medium text-xs">
                  Chưa có lịch sử phiên bản nào được ghi nhận.
                </div>
              ) : (
                versions.map((v) => (
                  <div key={v.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 font-black rounded-md text-[10px]">
                          Phiên bản v{v.version_number}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(v.created_at).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 mt-1">{v.title}</h4>
                      {v.change_summary && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{v.change_summary}</p>
                      )}
                    </div>

                    <button
                      onClick={() => handleRestoreVersion(v.id)}
                      className="py-2 px-3 bg-white hover:bg-indigo-50 text-indigo-600 border border-slate-200 hover:border-indigo-200 font-bold rounded-xl text-xs flex items-center gap-1 shrink-0 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Phục Hồi
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowVersionsModal(false)}
                className="py-2 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
