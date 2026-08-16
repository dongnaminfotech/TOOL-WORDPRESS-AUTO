'use client'

import { useState } from 'react'
import Link from 'next/link'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

export default function CreateContentPage() {
  const [activeTab, setActiveTab] = useState<'title' | 'url' | 'keyword'>('keyword')
  const [projectId, setProjectId] = useState('1')
  const [titleList, setTitleList] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [keywordInput, setKeywordInput] = useState('')

  // Keyword Research Topics State
  const [suggestedTopics, setSuggestedTopics] = useState<any[]>([])
  const [selectedTopics, setSelectedTopics] = useState<string[]>([])
  const [isSearchingTopics, setIsSearchingTopics] = useState(false)

  const [statusMsg, setStatusMsg] = useState('')
  const [isSuccessQueued, setIsSuccessQueued] = useState(false)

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
      let bodyData: any = { project_id: parseInt(projectId) }

      if (activeTab === 'title') {
        const titles = titleList.split(/\r?\n/).filter((t) => t.trim().length > 0)
        bodyData.titles = titles
      } else if (activeTab === 'url') {
        endpoint = `${API_BASE}/jobs/url`
        bodyData.url = urlInput
      } else {
        endpoint = `${API_BASE}/jobs/keyword`
        if (selectedTopics.length === 0) {
          setStatusMsg('Vui lòng chọn ít nhất 1 chủ đề trước khi bắt đầu viết bài!')
          return
        }
        bodyData.keyword = keywordInput
        bodyData.selected_topics = selectedTopics
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      })

      if (res.ok) {
        setIsSuccessQueued(true)
        setStatusMsg('Bài viết đã list vào bài viết vào hàng chờ tự động! Bấm Hàng chờ & Tiến độ để xem bài viết')
      } else {
        const err = await res.json()
        setStatusMsg(`Lỗi: ${err.detail || 'Khởi tạo không thành công'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    }
  }

  return (
    <div className="p-8 w-full max-w-full space-y-8">
      <div>
        <h1 className="text-3xl font-black text-slate-900 mb-2">Tạo Bài Viết Tự Động Với AI</h1>
        <p className="text-slate-500">Nghiên cứu từ khóa tìm chủ đề Hot SEO, sinh bài từ danh sách tiêu đề hoặc nhập liên kết URL.</p>
      </div>

      <div className="flex space-x-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('keyword')}
          className={`pb-4 px-6 font-bold border-b-2 transition ${
            activeTab === 'keyword' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          Nghiên Cứu Từ Khóa (SEO Topics)
        </button>
        <button
          onClick={() => setActiveTab('title')}
          className={`pb-4 px-6 font-bold border-b-2 transition ${
            activeTab === 'title' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          Danh Sách Tiêu Đề (Hàng Loạt)
        </button>
        <button
          onClick={() => setActiveTab('url')}
          className={`pb-4 px-6 font-bold border-b-2 transition ${
            activeTab === 'url' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          Nhập URL (Viết Lại / Dịch Thuật)
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Mã Dự Án (Project ID)</label>
          <input
            type="number"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full px-4 py-3 border border-slate-300 rounded-xl"
            required
          />
        </div>

        {activeTab === 'keyword' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Từ Khóa SEO Chính</label>
              <div className="flex space-x-3">
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder="thành lập công ty Bình Dương"
                  className="flex-1 px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={handleSearchKeywordTopics}
                  disabled={isSearchingTopics}
                  className="px-6 py-3 bg-emerald-600 text-white font-bold text-sm rounded-xl hover:bg-emerald-700 transition disabled:opacity-50 shadow-md shadow-emerald-100"
                >
                  {isSearchingTopics ? 'Đang Tìm Chủ Đề...' : 'Tìm Kiếm Chủ Đề Hot (SEO)'}
                </button>
              </div>
            </div>

            {/* Danh Sách Chủ Đề AI Đã Gợi Ý */}
            {suggestedTopics.length > 0 && (
              <div className="p-6 border rounded-2xl bg-slate-50 space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <span className="font-bold text-sm text-slate-800">
                    Danh Sách Chủ Đề Gợi Ý Gồm ({suggestedTopics.length} Bài Viết Chuẩn SEO)
                  </span>
                  <button
                    type="button"
                    onClick={toggleSelectAllTopics}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    {selectedTopics.length === suggestedTopics.length ? 'Bỏ Chọn Tất Cả' : 'Chọn Tất Cả'}
                  </button>
                </div>

                <div className="space-y-3">
                  {suggestedTopics.map((topicItem, idx) => {
                    const titleText = topicItem.title || topicItem
                    const isChecked = selectedTopics.includes(titleText)
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleTopicSelection(titleText)}
                        className={`p-3.5 rounded-xl border cursor-pointer flex items-start space-x-3 transition ${
                          isChecked ? 'border-indigo-600 bg-indigo-50/60' : 'border-slate-200 bg-white'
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
                              Ý định tìm kiếm: {topicItem.search_intent} • Ước tính: {topicItem.estimated_words || 1200} từ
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

        {activeTab === 'title' && (
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Dán Danh Sách Tiêu Đề (Mỗi tiêu đề một dòng)</label>
            <textarea
              rows={8}
              value={titleList}
              onChange={(e) => setTitleList(e.target.value)}
              placeholder="Top 10 Dịch Vụ Thành Lập Công Ty Bình Dương&#10;Hướng Dẫn Mua Nhà Ở Xã Hội Chi Tiết 2026"
              className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
            />
          </div>
        )}

        {activeTab === 'url' && (
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Địa Chỉ URL Bài Viết Gốc</label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/baivietgoc"
              className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
            />
          </div>
        )}

        <button
          type="submit"
          className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition shadow-lg shadow-indigo-100"
        >
          {activeTab === 'keyword' && selectedTopics.length > 0
            ? `Bắt Đầu Viết Bài (${selectedTopics.length} Bài Viết Đã Chọn)`
            : 'Bắt Đầu Viết Bài AI'}
        </button>

        {statusMsg && (
          <div className={`p-4 rounded-xl font-medium border ${isSuccessQueued ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-100 border-slate-200 text-slate-800'}`}>
            {isSuccessQueued ? (
              <div>
                Bài viết đã list vào bài viết vào hàng chờ tự động! Bấm{' '}
                <Link href="/queue" className="font-black text-indigo-600 underline hover:text-indigo-800">
                  Hàng chờ & Tiến độ
                </Link>{' '}
                để xem bài viết.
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