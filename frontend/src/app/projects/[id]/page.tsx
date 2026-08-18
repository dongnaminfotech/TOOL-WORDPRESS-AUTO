'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { 
  FolderKanban, 
  FileText, 
  ShoppingBag, 
  Tag, 
  Settings, 
  Globe, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  RefreshCw, 
  Plus, 
  Edit3, 
  Trash2, 
  ExternalLink,
  BookOpen,
  Layers,
  Send,
  Save,
  ArrowLeft,
  X,
  Search
} from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

interface ProjectSummary {
  project: {
    id: number
    name: string
    description?: string
    primary_domain?: string
    is_pinned?: boolean
    health_status?: string
  }
  counts: {
    posts: number
    pages: number
    products: number
    categories: number
    published: number
    drafts: number
    ready: number
    sync_required: number
  }
  destinations: {
    wordpress: Array<{ id: number; name: string; url: string; verified: boolean }>
    blogger: Array<{ id: number; name: string; url: string; verified: boolean }>
  }
}

interface Article {
  id: number
  project_id: number
  content_type: string
  title: string
  slug: string
  status: string
  sync_status: string
  category_name?: string
  seo_score: number
  updated_at?: string
}

interface Product {
  id: number
  project_id: number
  name: string
  slug: string
  sku?: string
  regular_price?: number
  sale_price?: number
  currency: string
  stock_status: string
  category_name?: string
  status: string
}

interface Category {
  id: number
  project_id: number
  name: string
  slug: string
  type: string
}

export default function ProjectOverviewPage() {
  const params = useParams()
  const projectId = params?.id as string

  const [summary, setSummary] = useState<ProjectSummary | null>(null)
  const [activeTab, setActiveTab] = useState<'posts' | 'pages' | 'products' | 'categories' | 'settings'>('posts')
  const [isLoading, setIsLoading] = useState(true)
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null)

  // Tab Data
  const [articles, setArticles] = useState<Article[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])

  // Modal / Inline Add State
  const [newProdName, setNewProdName] = useState('')
  const [newProdPrice, setNewProdPrice] = useState('')
  const [newProdSku, setNewProdSku] = useState('')
  const [newCatName, setNewCatName] = useState('')
  const [newCatType, setNewCatType] = useState('post')
  const [isAddingItem, setIsAddingItem] = useState(false)

  const fetchProjectData = async () => {
    if (!projectId) return
    setIsLoading(true)
    try {
      const API_BASE = getApiBase()
      const [resSum, resArt, resProd, resCat] = await Promise.all([
        fetch(`${API_BASE}/projects/${projectId}/summary`),
        fetch(`${API_BASE}/articles/?project_id=${projectId}`),
        fetch(`${API_BASE}/products/?project_id=${projectId}`),
        fetch(`${API_BASE}/categories/?project_id=${projectId}`),
      ])

      if (resSum.ok) setSummary(await resSum.json())
      if (resArt.ok) setArticles(await resArt.json())
      if (resProd.ok) setProducts(await resProd.json())
      if (resCat.ok) setCategories(await resCat.json())
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi kết nối: ${err.message}`, type: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchProjectData()
  }, [projectId])

  const handleSyncProject = async () => {
    setStatusMsg({ text: 'Đang tiến hành đồng bộ hóa dữ liệu dự án...', type: 'info' })
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/projects/${projectId}/sync`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setStatusMsg({ text: data.message || 'Đồng bộ hóa hoàn tất!', type: 'success' })
        fetchProjectData()
      } else {
        setStatusMsg({ text: `Lỗi đồng bộ: ${data.detail || 'Thất bại'}`, type: 'error' })
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi mạng: ${err.message}`, type: 'error' })
    }
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProdName.trim()) return
    try {
      const API_BASE = getApiBase()
      const slug = newProdName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
      const res = await fetch(`${API_BASE}/products/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: parseInt(projectId),
          name: newProdName.trim(),
          slug: slug,
          sku: newProdSku.trim() || undefined,
          regular_price: parseFloat(newProdPrice) || 0,
          status: 'draft',
        })
      })
      if (res.ok) {
        setStatusMsg({ text: `Đã thêm sản phẩm "${newProdName}" thành công!`, type: 'success' })
        setNewProdName('')
        setNewProdPrice('')
        setNewProdSku('')
        setIsAddingItem(false)
        fetchProjectData()
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi: ${err.message}`, type: 'error' })
    }
  }

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCatName.trim()) return
    try {
      const API_BASE = getApiBase()
      const slug = newCatName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
      const res = await fetch(`${API_BASE}/categories/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: parseInt(projectId),
          name: newCatName.trim(),
          slug: slug,
          type: newCatType,
        })
      })
      if (res.ok) {
        setStatusMsg({ text: `Đã thêm danh mục "${newCatName}" thành công!`, type: 'success' })
        setNewCatName('')
        setIsAddingItem(false)
        fetchProjectData()
      }
    } catch (err: any) {
      setStatusMsg({ text: `Lỗi: ${err.message}`, type: 'error' })
    }
  }

  const handleDeleteArticle = async (id: number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa mục này không?')) return
    try {
      const API_BASE = getApiBase()
      await fetch(`${API_BASE}/articles/${id}`, { method: 'DELETE' })
      fetchProjectData()
    } catch (err) {}
  }

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này không?')) return
    try {
      const API_BASE = getApiBase()
      await fetch(`${API_BASE}/products/${id}`, { method: 'DELETE' })
      fetchProjectData()
    } catch (err) {}
  }

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa danh mục này không?')) return
    try {
      const API_BASE = getApiBase()
      await fetch(`${API_BASE}/categories/${id}`, { method: 'DELETE' })
      fetchProjectData()
    } catch (err) {}
  }

  const postsList = articles.filter(a => a.content_type !== 'page')
  const pagesList = articles.filter(a => a.content_type === 'page')

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 mb-1">
            <Link href="/projects" className="hover:text-slate-600 flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Danh Sách Dự Án
            </Link>
            <span>/</span>
            <span className="text-slate-700">Dự Án #{projectId}</span>
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <FolderKanban className="w-8 h-8 text-indigo-600" /> {summary?.project.name || 'Không Gian Dự Án'}
          </h1>
          {summary?.project.primary_domain && (
            <a
              href={summary.project.primary_domain}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono text-indigo-600 hover:underline inline-flex items-center gap-1 font-bold mt-1"
            >
              {summary.project.primary_domain} <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleSyncProject}
            className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs transition shadow-md shadow-emerald-100 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Đồng Bộ Dữ Liệu
          </button>
          <Link
            href="/create-content"
            className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs transition shadow-md shadow-indigo-100 flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> + Viết Bài Mới
          </Link>
          <Link
            href="/wordpress-sites"
            className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold rounded-2xl text-xs transition flex items-center gap-1"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600" /> Đích Xuất Bản
          </Link>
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

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Bài Viết</span>
          <span className="text-xl font-black text-slate-900">{summary?.counts.posts ?? 0}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Trang Tĩnh</span>
          <span className="text-xl font-black text-slate-900">{summary?.counts.pages ?? 0}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Sản Phẩm</span>
          <span className="text-xl font-black text-slate-900">{summary?.counts.products ?? 0}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-[10px] font-black uppercase text-slate-400 block">Danh Mục</span>
          <span className="text-xl font-black text-slate-900">{summary?.counts.categories ?? 0}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-[10px] font-black uppercase text-emerald-600 block">Đã Xuất Bản</span>
          <span className="text-xl font-black text-emerald-600">{summary?.counts.published ?? 0}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-[10px] font-black uppercase text-amber-600 block">Cần Đồng Bộ</span>
          <span className="text-xl font-black text-amber-600">{summary?.counts.sync_required ?? 0}</span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('posts')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
            activeTab === 'posts' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> Bài Viết ({postsList.length})
        </button>
        <button
          onClick={() => setActiveTab('pages')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
            activeTab === 'pages' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> Trang Tĩnh ({pagesList.length})
        </button>
        <button
          onClick={() => setActiveTab('products')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
            activeTab === 'products' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" /> Sản Phẩm ({products.length})
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
            activeTab === 'categories' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          <Tag className="w-3.5 h-3.5" /> Danh Mục ({categories.length})
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
            activeTab === 'settings' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          <Settings className="w-3.5 h-3.5" /> Cấu Hình & Đích Xuất Bản
        </button>
      </div>

      {/* Tab 1: Bài Viết */}
      {activeTab === 'posts' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-black text-sm text-slate-900">Danh Sách Bài Viết Thuộc Dự Án</h3>
            <Link
              href="/create-content"
              className="py-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm Bài Mới
            </Link>
          </div>

          {postsList.length === 0 ? (
            <div className="p-8 text-center text-slate-400 font-medium text-xs">
              Chưa có bài viết nào cho dự án này.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 font-black uppercase text-[10px] border-b border-slate-100">
                    <th className="pb-2.5">Tiêu Đề</th>
                    <th className="pb-2.5">Chuyên Mục</th>
                    <th className="pb-2.5">Trạng Thái</th>
                    <th className="pb-2.5">SEO</th>
                    <th className="pb-2.5 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {postsList.map(art => (
                    <tr key={art.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 font-bold text-slate-900 max-w-xs truncate">{art.title}</td>
                      <td className="py-3 text-slate-600">{art.category_name || 'Mặc định'}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-black rounded-md text-[10px] uppercase">
                          {art.status}
                        </span>
                      </td>
                      <td className="py-3 font-bold text-emerald-600">{art.seo_score || 90}/100</td>
                      <td className="py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link href="/articles" className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600">
                            <Edit3 className="w-3.5 h-3.5" />
                          </Link>
                          <button onClick={() => handleDeleteArticle(art.id)} className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-600">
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
      )}

      {/* Tab 2: Trang Tĩnh */}
      {activeTab === 'pages' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-black text-sm text-slate-900">Danh Sách Trang Tĩnh (Pages)</h3>
            <Link
              href="/create-content"
              className="py-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm Trang Mới
            </Link>
          </div>

          {pagesList.length === 0 ? (
            <div className="p-8 text-center text-slate-400 font-medium text-xs">
              Chưa có trang tĩnh nào. Bạn có thể tạo các trang: Giới Thiệu, Chính Sách, Liên Hệ...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 font-black uppercase text-[10px] border-b border-slate-100">
                    <th className="pb-2.5">Tên Trang</th>
                    <th className="pb-2.5">Đường Dẫn Slug</th>
                    <th className="pb-2.5">Trạng Thái</th>
                    <th className="pb-2.5 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagesList.map(page => (
                    <tr key={page.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 font-bold text-slate-900">{page.title}</td>
                      <td className="py-3 font-mono text-slate-500">/{page.slug}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-black rounded-md text-[10px] uppercase">
                          {page.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link href="/articles" className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600">
                            <Edit3 className="w-3.5 h-3.5" />
                          </Link>
                          <button onClick={() => handleDeleteArticle(page.id)} className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-600">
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
      )}

      {/* Tab 3: Sản Phẩm */}
      {activeTab === 'products' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-black text-sm text-slate-900">Quản Lý Sản Phẩm (WooCommerce / eCommerce)</h3>
            <button
              onClick={() => setIsAddingItem(!isAddingItem)}
              className="py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center gap-1 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm Sản Phẩm
            </button>
          </div>

          {/* Form Thêm Sản Phẩm Nhanh */}
          {isAddingItem && (
            <form onSubmit={handleAddProduct} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-700">Thêm Sản Phẩm Mới</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Tên sản phẩm *"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-indigo-500"
                />
                <input
                  type="number"
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  placeholder="Giá bán (VNĐ)"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={newProdSku}
                  onChange={(e) => setNewProdSku(e.target.value)}
                  placeholder="Mã SKU (tùy chọn)"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsAddingItem(false)} className="px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-200 rounded-lg">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white font-bold text-xs rounded-lg shadow-sm">
                  Lưu Sản Phẩm
                </button>
              </div>
            </form>
          )}

          {products.length === 0 ? (
            <div className="p-8 text-center text-slate-400 font-medium text-xs">
              Chưa có sản phẩm nào cho dự án này.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 font-black uppercase text-[10px] border-b border-slate-100">
                    <th className="pb-2.5">Sản Phẩm</th>
                    <th className="pb-2.5">SKU</th>
                    <th className="pb-2.5">Giá Bán</th>
                    <th className="pb-2.5">Tồn Kho</th>
                    <th className="pb-2.5 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map(prod => (
                    <tr key={prod.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 font-bold text-slate-900">{prod.name}</td>
                      <td className="py-3 font-mono text-slate-500">{prod.sku || 'N/A'}</td>
                      <td className="py-3 font-bold text-indigo-600">{prod.regular_price ? prod.regular_price.toLocaleString('vi-VN') + ' ' + prod.currency : 'Liên hệ'}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded-md text-[10px]">
                          {prod.stock_status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button onClick={() => handleDeleteProduct(prod.id)} className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Danh Mục */}
      {activeTab === 'categories' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-black text-sm text-slate-900">Quản Lý Danh Mục (Categories)</h3>
            <button
              onClick={() => setIsAddingItem(!isAddingItem)}
              className="py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center gap-1 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm Danh Mục
            </button>
          </div>

          {isAddingItem && (
            <form onSubmit={handleAddCategory} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-700">Thêm Danh Mục Mới</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Tên danh mục *"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-indigo-500"
                />
                <select
                  value={newCatType}
                  onChange={(e) => setNewCatType(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
                >
                  <option value="post">Danh mục Bài viết</option>
                  <option value="product">Danh mục Sản phẩm</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsAddingItem(false)} className="px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-200 rounded-lg">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white font-bold text-xs rounded-lg shadow-sm">
                  Lưu Danh Mục
                </button>
              </div>
            </form>
          )}

          {categories.length === 0 ? (
            <div className="p-8 text-center text-slate-400 font-medium text-xs">
              Chưa có danh mục nào.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 font-black uppercase text-[10px] border-b border-slate-100">
                    <th className="pb-2.5">Tên Danh Mục</th>
                    <th className="pb-2.5">Đường Dẫn Slug</th>
                    <th className="pb-2.5">Loại</th>
                    <th className="pb-2.5 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.map(cat => (
                    <tr key={cat.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 font-bold text-slate-900">{cat.name}</td>
                      <td className="py-3 font-mono text-slate-500">/{cat.slug}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded-md text-[10px]">
                          {cat.type === 'product' ? 'Sản Phẩm' : 'Bài Viết'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button onClick={() => handleDeleteCategory(cat.id)} className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Cấu Hình & Đích Xuất Bản */}
      {activeTab === 'settings' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div>
            <h3 className="font-black text-base text-slate-900">Đích Xuất Bản Thuộc Dự Án #{projectId}</h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Danh sách website WordPress và Google Blogger đã liên kết để xuất bản tự động.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary?.destinations.wordpress.map(site => (
              <div key={`wp-${site.id}`} className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-indigo-600" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-900">{site.name}</h4>
                    <p className="text-[11px] font-mono text-slate-500">{site.url}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-md">
                  WordPress
                </span>
              </div>
            ))}

            {summary?.destinations.blogger.map(site => (
              <div key={`bg-${site.id}`} className="p-4 rounded-2xl border border-amber-100 bg-amber-50/40 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <BookOpen className="w-5 h-5 text-amber-600" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-900">{site.name}</h4>
                    <p className="text-[11px] font-mono text-slate-500">{site.url}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-md">
                  Blogger
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Link
              href="/wordpress-sites"
              className="py-2.5 px-4 bg-indigo-600 text-white font-bold rounded-xl text-xs inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm / Quản Lý Website Xuất Bản &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
