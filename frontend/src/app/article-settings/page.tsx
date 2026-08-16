'use client'

import { useState, useEffect } from 'react'
import { Sliders, ImageIcon, Link2, CheckCircle } from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

export default function ArticleSettingsPage() {
  const [enableInlineImages, setEnableInlineImages] = useState(true)
  const [inlineImageCount, setInlineImageCount] = useState(2)
  const [imageSize, setImageSize] = useState('1024px')
  const [imageAspectRatio, setImageAspectRatio] = useState('16:9')
  const [enableInternalLinking, setEnableInternalLinking] = useState(true)
  const [internalLinkCount, setInternalLinkCount] = useState(2)
  const [internalLinkMode, setInternalLinkMode] = useState('search')
  const [postTypeParam, setPostTypeParam] = useState('product')

  const [statusMsg, setStatusMsg] = useState('')

  const fetchConfig = async () => {
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/settings/article-config`)
      if (res.ok) {
        const data = await res.json()
        setEnableInlineImages(data.enable_inline_images)
        setInlineImageCount(data.inline_image_count)
        setImageSize(data.image_size)
        setImageAspectRatio(data.image_aspect_ratio)
        setEnableInternalLinking(data.enable_internal_linking)
        setInternalLinkCount(data.internal_link_count)
        setInternalLinkMode(data.internal_link_mode || 'search')
        setPostTypeParam(data.post_type_param || 'product')
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatusMsg('Đang lưu cấu hình bài viết...')
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/settings/article-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enable_inline_images: enableInlineImages,
          inline_image_count: inlineImageCount,
          image_size: imageSize,
          image_aspect_ratio: imageAspectRatio,
          enable_internal_linking: enableInternalLinking,
          internal_link_count: internalLinkCount,
          internal_link_mode: internalLinkMode,
          post_type_param: postTypeParam,
        }),
      })

      if (res.ok) {
        setStatusMsg('Đã lưu quy tắc và cấu hình bài viết thành công!')
      } else {
        const err = await res.json()
        setStatusMsg(`Lỗi: ${err.detail || 'Không thể lưu cấu hình'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    }
  }

  return (
    <div className="p-8 w-full max-w-full space-y-8">
      <div>
        <div className="flex items-center space-x-3 mb-2">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
            <Sliders className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Cấu Hình Quy Tắc Bài Viết & Hình Ảnh AI</h1>
        </div>
        <p className="text-slate-500 text-sm">Thiết lập số lượng hình ảnh, tỷ lệ khung hình, kích thước và quy tắc chèn liên kết nội bộ (Internal Linking).</p>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        {/* Phần 1: Cấu Hình Hình Ảnh AI */}
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
            <ImageIcon className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-800">1. Quy Tắc Sinh Hình Ảnh AI</h2>
          </div>
          
          <div className="flex flex-col md:flex-row md:items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100 gap-4">
            <div>
              <span className="font-bold text-sm text-slate-900">Tạo Hình Ảnh Trong Thân Bài Viết (Inline Images)</span>
              <p className="text-xs text-slate-500 mt-0.5">Nếu chọn "Không", bài viết vẫn bắt buộc được sinh 1 hình ảnh đại diện (Thumbnail).</p>
            </div>
            <select
              value={enableInlineImages ? 'yes' : 'no'}
              onChange={(e) => setEnableInlineImages(e.target.value === 'yes')}
              className="px-4 py-2.5 border border-slate-300 rounded-xl font-bold text-sm bg-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="yes">Có (Tạo Ảnh Trong Thân Bài)</option>
              <option value="no">Không (Chỉ Tạo 1 Ảnh Thumbnail)</option>
            </select>
          </div>

          {enableInlineImages && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 border border-indigo-100 rounded-2xl bg-indigo-50/20">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Số Lượng Ảnh Thân Bài
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={inlineImageCount}
                  onChange={(e) => setInlineImageCount(parseInt(e.target.value) || 1)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl font-bold text-slate-900 bg-white"
                />
                <span className="text-[11px] text-slate-500 mt-2 block font-medium">
                  Tổng ảnh sinh: {inlineImageCount} ảnh thân bài + 1 Thumbnail = <strong className="text-indigo-600">{inlineImageCount + 1} ảnh</strong>.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Kích Thước Khung Hình</label>
                <select
                  value={imageSize}
                  onChange={(e) => setImageSize(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl font-bold text-sm bg-white"
                >
                  <option value="1024px">Rộng (1024px)</option>
                  <option value="786px">Vừa (786px)</option>
                  <option value="500px">Nhỏ (500px)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Tỷ Lệ Khung Hình</label>
                <select
                  value={imageAspectRatio}
                  onChange={(e) => setImageAspectRatio(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl font-bold text-sm bg-white"
                >
                  <option value="16:9">Chữ Nhật Nằm (16:9)</option>
                  <option value="1:1">Vuông (1:1)</option>
                  <option value="9:16">Chữ Nhật Dọc (9:16)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Phần 2: Cấu Hình Chèn Link Nội Bộ */}
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
            <Link2 className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-800">2. Quy Tắc Liên Kết Nội Bộ (Internal Interlinking)</h2>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100 gap-4">
            <div>
              <span className="font-bold text-sm text-slate-900">Chèn Link Bài Cùng Chuyên Mục</span>
              <p className="text-xs text-slate-500 mt-0.5">Tự động tạo liên kết ngữ cảnh vào các đoạn văn theo cấu trúc cấu hình.</p>
            </div>
            <select
              value={enableInternalLinking ? 'yes' : 'no'}
              onChange={(e) => setEnableInternalLinking(e.target.value === 'yes')}
              className="px-4 py-2.5 border border-slate-300 rounded-xl font-bold text-sm bg-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="yes">Có (Chèn Link Nội Bộ)</option>
              <option value="no">Không Chèn Link</option>
            </select>
          </div>

          {enableInternalLinking && (
            <div className="space-y-6 p-6 border border-slate-200 rounded-2xl bg-slate-50/50">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Kiểu Cấu Trúc Link Chèn
                  </label>
                  <select
                    value={internalLinkMode}
                    onChange={(e) => setInternalLinkMode(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl font-bold text-sm bg-white"
                  >
                    <option value="search">Dạng Tìm Kiếm URL (?s=Từ+Khóa&post_type=product)</option>
                    <option value="rss">Dạng Quét RSS Feed Domain (/feed/)</option>
                    <option value="permalink">Dạng Bài Viết Slug (/slug.html)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Tham Số post_type (Cho Dạng Tìm Kiếm)
                  </label>
                  <input
                    type="text"
                    value={postTypeParam}
                    onChange={(e) => setPostTypeParam(e.target.value)}
                    placeholder="product"
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Số Lượng Link Chèn Vào Bài Đăng
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={internalLinkCount}
                    onChange={(e) => setInternalLinkCount(parseInt(e.target.value) || 1)}
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl font-bold bg-white"
                  />
                </div>
              </div>

              <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl font-mono text-xs text-indigo-900">
                {internalLinkMode === 'search' && (
                  <span>Ví dụ cấu trúc URL chèn: https://fontchuviet.com/?s=B%E1%BA%A3ng+Gi%C3%A1+Thi%E1%BA%BFt+K%E1%BA%BF+Web&post_type={postTypeParam}</span>
                )}
                {internalLinkMode === 'rss' && (
                  <span>Ví dụ cấu trúc: Tự động quét các bài đăng từ https://fontchuviet.com/feed/ và chèn link ngẫu nhiên.</span>
                )}
                {internalLinkMode === 'permalink' && (
                  <span>Ví dụ cấu trúc: https://fontchuviet.com/ten-bai-viet.html</span>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition shadow-xl shadow-indigo-100 text-base"
        >
          Lưu Quy Tắc & Cấu Hình Bài Viết
        </button>

        {statusMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl font-bold text-sm flex items-center">
            <CheckCircle className="w-5 h-5 mr-2 text-emerald-600" />
            {statusMsg}
          </div>
        )}
      </form>
    </div>
  )
}
