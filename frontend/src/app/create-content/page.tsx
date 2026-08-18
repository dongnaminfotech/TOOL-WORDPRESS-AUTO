'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Sparkles, Globe, ListFilter, Link as LinkIcon, Search, CheckCircle2 } from 'lucide-react'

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
  is_verified: boolean
}

export default function CreateContentPage() {
  const [activeTab, setActiveTab] = useState<'keyword' | 'title' | 'url'>('keyword')
  const [sites, setSites] = useState<WordPressSite[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string>('1')

  const [titleList, setTitleList] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [keywordInput, setKeywordInput] = useState('')

  // Keyword Research Topics State
  const [suggestedTopics, setSuggestedTopics] = useState<any[]>([])
  const [selectedTopics, setSelectedTopics] = useState<string[]>([])
  const [isSearchingTopics, setIsSearchingTopics] = useState(false)

  const [statusMsg, setStatusMsg] = useState('')
  const [isSuccessQueued, setIsSuccessQueued] = useState(false)

  useEffect(() => {
    const fetchSites = async () => {
      try {
        const API_BASE = getApiBase()
        const res = await fetch(`${API_BASE}/wordpress-sites/`)
        if (res.ok) {
          const data = await res.json()
          setSites(data)
          if (data.length > 0) {
            setSelectedProjectId(String(data[0].project_id))
          }
        }
      } catch (err) {
        console.error('Error fetching wordpress sites:', err)
      }
    }
    fetchSites()
  }, [])

  const handleSearchKeywordTopics = async () => {
    if (!keywordInput.trim()) {
      setStatusMsg('Vui lòng nhập từ khóa chính trước khi tìm chủ đề!')
      setIsSuccessQueued(false)
      return
    }

    setIsSearchingTopics(true)
    setIsSuccessQueued(false)
    setStatusMsg(`Đang dùng AI phân tích và tìm kiếm 5 - 10 chủ đề HOT chuẩn SEO cho từ khóa: "${keywordInput}"...`)
    setSuggestedTopics([])
    setSelectedTopics([])

    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/jobs/keyword-topics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword: keywordInput,
          language: 'vi',
          count: 10,
        }),
      })

      const data = await res.json()
      if (res.ok && data.topics) {
        setSuggestedTopics(data.topics)
        const topicTitles = data.topics.map((t: any) => t.title || t)
        setSelectedTopics(topicTitles)
        setStatusMsg(`Đã tìm thấy ${data.topics.length} chủ đề HOT chuẩn SEO! Bạn có thể chọn từng bài hoặc giữ tất cả rồi bấm Bắt đầu Viết Bài.`)
      } else {
        setStatusMsg(`Lỗi tìm chủ đề: ${data.detail || 'Không thể lấy dữ liệu AI'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    } finally {
      setIsSearchingTopics(false)
    }
  }

  const toggleTopicSelection = (title: string) => {
    if (selectedTopics.includes(title)) {
      setSelectedTopics(selectedTopics.filter((t) => t !== title))
    } else {
      setSelectedTopics([...selectedTopics, title])
    }
  }

  const toggleSelectAllTopics = () => {
    if (selectedTopics.length === suggestedTopics.length) {
      setSelectedTopics([])
    } else {
      setSelectedTopics(suggestedTopics.map((t) => t.title || t))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSuccessQueued(false)
    setStatusMsg('Đang khởi tạo tiến trình sinh bài viết từ AI...')

    try {
      const API_BASE = getApiBase()
      let endpoint = `${API_BASE}/jobs/title-batch`
      let bodyData: any = { project_id: parseInt(selectedProjectId) || 1 }

      if (activeTab === 'title') {
        const titles = titleList.split(/\r?\n/).filter((t) => t.trim().length > 0)
        if (titles.length === 0) {
          setStatusMsg('Vui lòng nhập ít nhất 1 tiêu đề bài viết!')
          return
        }
        bodyData.titles = titles
      } else if (activeTab === 'url') {
        if (!urlInput.trim()) {
          setStatusMsg('Vui lòng nhập đường dẫn URL bài viết!')
          return
        }
        endpoint = `${API_BASE}/jobs/url`
        bodyData.url = urlInput.trim()
      } else {
        endpoint = `${API_BASE}/jobs/keyword`
        if (selectedTopics.length === 0) {
          setStatusMsg('Vui lòng chọn ít nhất 1 chủ đề trước khi bắt đầu viết bài!')
          return
        }
        bodyData.keyword = keywordInput.trim()
        bodyData.selected_topics = selectedTopics
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      })

      if (res.ok) {
        setIsSuccessQueued(true)
        setStatusMsg('Bài viết đã được đưa vào hàng chờ tự động! Bấm Hàng chờ & Tiến độ để xem quá trình xử lý.')
      } else {
        const err = await res.json()
        setStatusMsg(`Lỗi: ${err.detail || 'Khởi tạo không thành công'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    }
  }

  return (
    <div className="p-8 w-full max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-indigo-600" />
          Tạo Bài Viết Tự Động Với AI
        </h1>
        <p className="text-slate-500 mt-1">
          Chọn Dự Án / Website WordPress mục tiêu và chọn phương thức tạo nội dung phù hợp.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        {/* Chọn Dự Án / Website WordPress */}
        <div className="p-6 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-3">
          <label className="block text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-600" />
            Chọn Dự Án / Website WordPress Cần Viết Bài
          </label>
          {sites.length === 0 ? (
            <div className="flex items-center justify-between text-sm text-slate-600 bg-white p-4 rounded-xl border">
              <span>Chưa cấu hình website WordPress nào. Bài viết sẽ thuộc dự án mặc định.</span>
              <Link href="/wordpress-sites" className="font-bold text-indigo-600 hover:underline">
                + Thêm Website WordPress
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sites.map((site) => (
                <div
                  key={site.id}
                  onClick={() => setSelectedProjectId(String(site.project_id))}
                  className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between ${
                    selectedProjectId === String(site.project_id)
                      ? 'border-indigo-600 bg-white shadow-md shadow-indigo-100 ring-2 ring-indigo-500'
                      : 'border-slate-200 bg-white/70 hover:bg-white'
                  }`}
                >
                  <div>
                    <h4 className="font-black text-slate-900 text-sm">{site.name}</h4>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">{site.site_url}</p>
                  </div>
                  {selectedProjectId === String(site.project_id) && (
                    <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tab Phương Thức Tạo Bài */}
        <div className="flex bg-slate-100 p-1.5 rounded-2xl space-x-1">
          <button
            type="button"
            onClick={() => setActiveTab('keyword')}
            className={`flex-1 py-3 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 ${
              activeTab === 'keyword' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="w-4 h-4" /> Nghiên Cứu Từ Khóa (Hot SEO)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('title')}
            className={`flex-1 py-3 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 ${
              activeTab === 'title' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListFilter className="w-4 h-4" /> Danh Sách Tiêu Đề
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`flex-1 py-3 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 ${
              activeTab === 'url' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LinkIcon className="w-4 h-4" /> Dẫn Link Bài Viết (URL)
          </button>
        </div>

        {/* Nội dung Tab 1: Keyword */}
        {activeTab === 'keyword' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                Từ Khóa Chính Cần Viết Bài
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder="VD: thành lập công ty bình dương, thiết kế web wordpress..."
                  className="flex-1 px-4 py-3 border border-slate-200 rounded-2xl font-bold text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleSearchKeywordTopics}
                  disabled={isSearchingTopics}
                  className="px-6 py-3 bg-slate-900 text-white font-bold rounded-2xl hover:bg-slate-800 transition text-sm flex items-center gap-2 shadow-lg shadow-slate-200"
                >
                  <Search className="w-4 h-4" />
                  {isSearchingTopics ? 'Đang Tìm Chủ Đề...' : 'Tìm Kiếm Chủ Đề Hot (SEO)'}
                </button>
              </div>
            </div>

            {/* Danh Sách Chủ Đề AI Đã Gợi Ý */}
            {suggestedTopics.length > 0 && (
              <div className="p-6 border border-slate-200 rounded-3xl bg-slate-50/50 space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <span className="font-black text-sm text-slate-900">
                    Danh Sách Chủ Đề Gợi Ý ({suggestedTopics.length} Bài Viết Chuẩn SEO)
                  </span>
                  <button
                    type="button"
                    onClick={toggleSelectAllTopics}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    {selectedTopics.length === suggestedTopics.length ? 'Bỏ Chọn Tất Cả' : 'Chọn Tất Cả'}
                  </button>
                </div>

                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {suggestedTopics.map((topicItem, idx) => {
                    const titleText = topicItem.title || topicItem
                    const isChecked = selectedTopics.includes(titleText)
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleTopicSelection(titleText)}
                        className={`p-4 rounded-2xl border cursor-pointer flex items-start space-x-3 transition ${
                          isChecked ? 'border-indigo-600 bg-white shadow-sm ring-1 ring-indigo-500' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1">
                          <p className="font-bold text-sm text-slate-900">{titleText}</p>
                          {topicItem.search_intent && (
                            <p className="text-xs text-slate-500 mt-1">
                              Ý định tìm kiếm: {topicItem.search_intent} • Độ dài: {topicItem.estimated_words || 1200} từ
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Nội dung Tab 2: Title List */}
        {activeTab === 'title' && (
          <div>
            <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
              Dán Danh Sách Tiêu Đề (Mỗi tiêu đề một dòng)
            </label>
            <textarea
              rows={8}
              value={titleList}
              onChange={(e) => setTitleList(e.target.value)}
              placeholder="Top 10 Dịch Vụ Thành Lập Công Ty Bình Dương Uy Tín Nhất 2026&#10;Kinh Nghiệm Thiết Kế Website Chuẩn SEO Thu Hút Khách Hàng"
              className="w-full px-4 py-3 border border-slate-200 rounded-2xl font-medium text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        {/* Nội dung Tab 3: URL */}
        {activeTab === 'url' && (
          <div>
            <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
              Địa Chỉ URL Bài Viết Gốc
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://vnexpress.net/bai-viet-mau.html"
              className="w-full px-4 py-3 border border-slate-200 rounded-2xl font-mono text-sm text-slate-900 focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        <button
          type="submit"
          className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl hover:bg-indigo-700 transition shadow-xl shadow-indigo-100 flex items-center justify-center gap-2"
        >
          <Sparkles className="w-5 h-5" />
          {activeTab === 'keyword' && selectedTopics.length > 0
            ? `Bắt Đầu Viết Bài Cho ${selectedTopics.length} Bài Viết Đã Chọn`
            : 'Bắt Đầu Viết Bài AI Tự Động'}
        </button>

        {statusMsg && (
          <div className={`p-4 rounded-2xl font-medium border ${isSuccessQueued ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-100 border-slate-200 text-slate-800'}`}>
            {isSuccessQueued ? (
              <div className="flex items-center justify-between">
                <span>{statusMsg}</span>
                <Link href="/queue" className="font-black text-indigo-600 underline hover:text-indigo-800 ml-2">
                  Xem Hàng Chờ & Tiến Độ
                </Link>
              </div>
            ) : (
              statusMsg
            )}
          </div>
        )}
      </form>
    </div>
  )
}