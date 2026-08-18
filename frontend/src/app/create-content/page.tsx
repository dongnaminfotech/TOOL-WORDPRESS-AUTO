'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Sparkles, Globe, ListFilter, Link as LinkIcon, Search, CheckCircle2, BookOpen } from 'lucide-react'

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
}

export default function CreateContentPage() {
  const [activeTab, setActiveTab] = useState<'keyword' | 'title' | 'url'>('keyword')
  const [projects, setProjects] = useState<Project[]>([])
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
    const fetchProjects = async () => {
      try {
        const API_BASE = getApiBase()
        const res = await fetch(`${API_BASE}/projects/`)
        if (res.ok) {
          const data = await res.json()
          setProjects(data)
          if (data.length > 0) {
            setSelectedProjectId(String(data[0].id))
          }
        }
      } catch (err) {
        console.error('Error fetching projects:', err)
      }
    }
    fetchProjects()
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
        setStatusMsg(`Đã tìm thấy ${data.topics.length} chủ đề HOT chuẩn SEO! Bạn có thể chọn từng bài hoặc giữ tất cả rồi bấm Bắt Đầu Viết Bài.`)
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
      } else if (activeTab === 'keyword') {
        if (selectedTopics.length === 0) {
          if (!keywordInput.trim()) {
            setStatusMsg('Vui lòng nhập từ khóa hoặc tìm chủ đề trước khi bắt đầu!')
            return
          }
          endpoint = `${API_BASE}/jobs/keyword`
          bodyData.keyword = keywordInput.trim()
        } else {
          endpoint = `${API_BASE}/jobs/title-batch`
          bodyData.titles = selectedTopics
        }
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      })

      const data = await res.json()
      if (res.ok) {
        setIsSuccessQueued(true)
        setStatusMsg(`Đã tạo thành công hàng chờ xử lý bài viết tự động (Mã Batch #${data.batch_id || data.job_id || 'OK'})!`)
        if (activeTab === 'title') setTitleList('')
        if (activeTab === 'url') setUrlInput('')
      } else {
        setStatusMsg(`Lỗi: ${data.detail || 'Không thể bắt đầu tiến trình'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối máy chủ: ${err.message}`)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-indigo-600" /> Tạo Bài Viết AI Chuẩn SEO
        </h1>
        <p className="text-slate-500 font-medium text-sm mt-1">
          Hỗ trợ 3 phương thức: Nghiên cứu từ khóa HOT, Nhập hàng loạt tiêu đề, hoặc Cào & Viết lại từ đường dẫn URL.
        </p>
      </div>

      {/* Main Card Form */}
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        {/* Chọn Dự Án / Website */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            Thuộc Dự Án / Website Đích
          </label>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                Dự Án #{p.id} - {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* 3 Tabs Lựa Chọn */}
        <div className="grid grid-cols-3 gap-3 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab('keyword')}
            className={`py-3 text-xs font-black rounded-xl transition flex items-center justify-center gap-2 ${
              activeTab === 'keyword' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="w-4 h-4" /> 1. Từ Khóa Hot
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('title')}
            className={`py-3 text-xs font-black rounded-xl transition flex items-center justify-center gap-2 ${
              activeTab === 'title' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListFilter className="w-4 h-4" /> 2. Danh Sách Tiêu Đề
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`py-3 text-xs font-black rounded-xl transition flex items-center justify-center gap-2 ${
              activeTab === 'url' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LinkIcon className="w-4 h-4" /> 3. Đường Dẫn URL
          </button>
        </div>

        {/* Tab 1: Keyword */}
        {activeTab === 'keyword' && (
          <div className="space-y-4">
            <label className="block text-xs font-black uppercase text-slate-500 tracking-wider">
              Nhập Từ Khóa Mục Tiêu Để AI Nghiên Cứu Chủ Đề
            </label>
            <div className="flex gap-3">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                placeholder="Ví dụ: máy lọc nước công nghiệp, thiết kế web wordpress, bí quyết seo top..."
                className="flex-1 px-4 py-3 border border-slate-200 rounded-2xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleSearchKeywordTopics}
                disabled={isSearchingTopics}
                className="px-6 py-3 bg-slate-900 text-white text-xs font-black rounded-2xl hover:bg-slate-800 transition flex items-center gap-2 whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                {isSearchingTopics ? 'Đang Phân Tích...' : 'Tìm 10 Chủ Đề'}
              </button>
            </div>

            {suggestedTopics.length > 0 && (
              <div className="mt-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                    Đã chọn {selectedTopics.length}/{suggestedTopics.length} chủ đề để viết bài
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
                              Ý định tìm kiếm: {topicItem.search_intent} • Độ dài dự kiến: {topicItem.estimated_words || 1200} từ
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

        {/* Tab 2: Title List */}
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

        {/* Tab 3: URL */}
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
