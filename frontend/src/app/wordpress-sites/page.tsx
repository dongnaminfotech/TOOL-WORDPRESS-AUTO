'use client'

import { useState } from 'react'

export default function WordPressSitesPage() {
  const [projectId, setProjectId] = useState('1')
  const [name, setName] = useState('')
  const [siteUrl, setSiteUrl] = useState('')
  const [username, setUsername] = useState('')
  const [appPassword, setAppPassword] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatusMsg('Đang kiểm tra và xác thực kết nối tới trang WordPress...')
    try {
      const res = await fetch('http://localhost:8000/api/v1/wordpress-sites/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: parseInt(projectId),
          name: name,
          site_url: siteUrl,
          username: username,
          application_password: appPassword,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setStatusMsg(`Thêm trang WordPress thành công! Xác thực kết nối REST API: ${data.is_verified ? 'THÀNH CÔNG' : 'THẤT BẠI'}`)
      } else {
        const err = await res.json()
        setStatusMsg(`Lỗi: ${err.detail || 'Không thể kết nối trang WordPress'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    }
  }

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="text-3xl font-black text-slate-900 mb-2">Quản Lý Trang Web WordPress</h1>
      <p className="text-slate-500 mb-8">Cấu hình kết nối tới các trang blog WordPress mục tiêu bằng tài khoản REST API Application Password.</p>

      <form onSubmit={handleSave} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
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

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Tên Gợi Nhớ Trang Blog</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Trang Blog Tin Tức Doanh Nghiệp"
            className="w-full px-4 py-3 border border-slate-300 rounded-xl"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Địa Chỉ URL Trang Web (Bắt đầu bằng HTTPS)</label>
          <input
            type="url"
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="https://myblog.com"
            className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Tên Đăng Nhập Quản Trị WP (Username)</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 rounded-xl"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Mật Khẩu Ứng Dụng (Application Password)</label>
            <input
              type="password"
              value={appPassword}
              onChange={(e) => setAppPassword(e.target.value)}
              placeholder="xxxx xxxx xxxx xxxx"
              className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition shadow-lg shadow-indigo-100"
        >
          Thêm Và Kiểm Tra Kết Nối WordPress
        </button>

        {statusMsg && <div className="p-4 bg-slate-100 rounded-xl font-medium text-slate-800">{statusMsg}</div>}
      </form>
    </div>
  )
}
