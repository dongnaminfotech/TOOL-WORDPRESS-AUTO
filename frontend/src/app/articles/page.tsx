'use client'

import { useState, useEffect } from 'react'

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

export default function ArticlesPage() {
  const [articles, setArticles] = useState<any[]>([])
  const [selectedArticle, setSelectedArticle] = useState<any>(null)
  const [wpSiteId, setWpSiteId] = useState('1')
  const [publishMode, setPublishMode] = useState('draft')
  const [publishStatusMsg, setPublishStatusMsg] = useState('')

  const fetchArticles = async () => {
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/articles/`)
      if (res.ok) {
        const data = await res.json()
        setArticles(data)
        if (data.length > 0 && !selectedArticle) {
          setSelectedArticle(data[0])
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchArticles()
  }, [])

  const handlePublish = async (articleId: number) => {
    setPublishStatusMsg('Đang gửi lệnh đăng bài sang WordPress...')
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/wordpress-sites/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article_id: articleId,
          wordpress_site_id: parseInt(wpSiteId),
          publish_mode: publishMode,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setPublishStatusMsg(`Đăng bài thành công! Mã bài viết WordPress: ${data.wp_id || 'Nội bộ'}`)
        fetchArticles()
      } else {
        setPublishStatusMsg(`Đăng bài thất bại: ${data.error || 'Lỗi không xác định'}`)
      }
    } catch (err: any) {
      setPublishStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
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

  return (
    <div className="p-8 w-full max-w-full space-y-8">
      <div>
        <h1 className="text-3xl font-black text-slate-900 mb-2">Danh Sách Bài Viết & Biên Tập Nội Dung</h1>
        <p className="text-slate-500 text-sm">Xem trước bài viết đã hoàn thành ở trạng thái READY trước khi đăng lên trang WordPress.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider px-2 border-b pb-2">Danh Mục Bài Viết ({articles.length})</h2>
          {articles.map((art) => (
            <div
              key={art.id}
              onClick={() => setSelectedArticle(art)}
              className={`p-4 rounded-2xl border cursor-pointer transition ${
                selectedArticle?.id === art.id ? 'border-indigo-600 bg-indigo-50/60 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <h3 className="font-bold text-slate-900 text-sm line-clamp-2">{art.title}</h3>
              <div className="mt-3 flex items-center justify-between">
                <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-black uppercase">
                  {art.status}
                </span>
                <span className="text-xs text-slate-500 font-mono font-bold">SEO: {art.seo_score}/100</span>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-3">
          {selectedArticle ? (
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Tiêu Đề Bài Viết</span>
                <h2 className="text-2xl font-black text-slate-900 mt-1">{selectedArticle.title}</h2>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Mô Tả SEO Meta Description</span>
                <p className="text-sm text-slate-600 mt-1">{selectedArticle.meta_description || 'Chưa có'}</p>
              </div>

              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Quyết Định Đăng Bài Sang WordPress</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Mã Website WordPress (ID)</label>
                    <input
                      type="number"
                      value={wpSiteId}
                      onChange={(e) => setWpSiteId(e.target.value)}
                      className="w-full px-4 py-2.5 border rounded-xl text-sm font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Chế Độ Đăng Bài</label>
                    <select
                      value={publishMode}
                      onChange={(e) => setPublishMode(e.target.value)}
                      className="w-full px-4 py-2.5 border rounded-xl text-sm font-bold bg-white"
                    >
                      <option value="draft">Lưu Bản Nháp (WP Draft)</option>
                      <option value="publish_now">Đăng Công Khai Ngay</option>
                      <option value="schedule">Hẹn Giờ Đăng Bài</option>
                      <option value="local_only">Chỉ Lưu Tại Máy Cục Bộ</option>
                    </select>
                  </div>
                </div>

                <button
                  onClick={() => handlePublish(selectedArticle.id)}
                  className="w-full py-3.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition shadow-lg shadow-indigo-100"
                >
                  Gửi Quyết Định Đăng Bài Sang WordPress
                </button>

                {publishStatusMsg && <div className="p-3.5 bg-white border text-sm font-medium rounded-xl">{publishStatusMsg}</div>}
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Nội Dung Thân Bài HTML (Demo Preview)</span>
                <div
                  className="mt-3 p-8 border rounded-2xl bg-white prose max-w-none text-base font-sans text-slate-800 space-y-4"
                  dangerouslySetInnerHTML={{ __html: formatDemoContentHtml(selectedArticle.content_html) }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 font-medium">
              Vui lòng chọn một bài viết từ danh mục bên trái để xem trước hoặc đăng sang WordPress.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
