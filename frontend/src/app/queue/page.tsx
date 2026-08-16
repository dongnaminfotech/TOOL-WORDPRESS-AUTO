'use client'

import { useState, useEffect } from 'react'
import { 
  Layers, 
  Clock, 
  Cpu, 
  CheckCircle2, 
  Globe, 
  AlertTriangle, 
  Image as ImageIcon,
  RotateCw
} from 'lucide-react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

export default function QueuePage() {
  const [stats, setStats] = useState<any>({
    total: 0,
    queued: 0,
    processing: 0,
    ready: 0,
    published: 0,
    failed: 0,
    images_created: 0,
  })
  const [jobs, setJobs] = useState<any[]>([])
  const [actionMsg, setActionMsg] = useState('')

  const fetchQueueData = async () => {
    try {
      const API_BASE = getApiBase()
      const statsRes = await fetch(`${API_BASE}/jobs/stats`)
      if (statsRes.ok) setStats(await statsRes.json())

      const jobsRes = await fetch(`${API_BASE}/jobs/`)
      if (jobsRes.ok) setJobs(await jobsRes.json())
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchQueueData()
    const interval = setInterval(fetchQueueData, 3000)
    return () => clearInterval(interval)
  }, [])

  const handleRetry = async (jobId: number) => {
    setActionMsg(`Đang gửi lệnh chạy lại Job #${jobId}...`)
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/jobs/${jobId}/retry`, {
        method: 'POST',
      })
      const data = await res.json()
      if (data.success) {
        setActionMsg(`Đã đưa Job #${jobId} vào lại hàng chờ xử lý!`)
        fetchQueueData()
      } else {
        setActionMsg(`Lỗi: ${data.detail || 'Không thể chạy lại'}`)
      }
    } catch (err: any) {
      setActionMsg(`Lỗi mạng: ${err.message}`)
    }
  }

  const statCards = [
    { label: 'Tổng Số', value: stats.total, icon: Layers, textColor: 'text-slate-900', badge: 'Total Jobs' },
    { label: 'Chờ Xử Lý', value: stats.queued, icon: Clock, textColor: 'text-amber-600', badge: 'Queued' },
    { label: 'Đang Chạy AI', value: stats.processing, icon: Cpu, textColor: 'text-blue-600', badge: 'AI Engine' },
    { label: 'Hoàn Thành (READY)', value: stats.ready, icon: CheckCircle2, textColor: 'text-emerald-600', badge: 'Ready State' },
    { label: 'Đã Đăng WP', value: stats.published, icon: Globe, textColor: 'text-indigo-600', badge: 'WordPress' },
    { label: 'Thất Bại', value: stats.failed, icon: AlertTriangle, textColor: 'text-rose-600', badge: 'Failed' },
    { label: 'Số Hình Được Tạo', value: stats.images_created || 0, icon: ImageIcon, textColor: 'text-purple-600', badge: 'AI Assets' },
  ]

  return (
    <div className="p-8 w-full max-w-full space-y-8">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-2">Giám Sát Hàng Chờ & Tiến Độ AI Engine</h1>
        <p className="text-slate-500 text-sm">Bảng điều khiển thời gian thực theo dõi tiến trình sinh bài viết, ảnh AI và đăng bài tự động.</p>
      </div>

      {actionMsg && (
        <div className="p-4 bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold text-sm rounded-2xl shadow-sm">
          {actionMsg}
        </div>
      )}

      {/* Modern High-Tech Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        {statCards.map((c) => (
          <div key={c.label} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-slate-100 group-hover:bg-indigo-50 transition">
                <c.icon className={`w-5 h-5 ${c.textColor}`} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                {c.badge}
              </span>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500">{c.label}</p>
              <p className={`text-2xl font-black mt-1 ${c.textColor}`}>{c.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Task Monitor Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="font-bold text-slate-800 text-sm">Danh Sách Tiến Trình Công Việc (Job Monitor Timeline)</h2>
          <span className="text-xs text-slate-400 font-mono">Tự động cập nhật mỗi 3 giây</span>
        </div>

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-400">
              <th className="p-4">Mã Job</th>
              <th className="p-4">Loại Nguồn</th>
              <th className="p-4">Nội Dung Tiêu Đề / URL</th>
              <th className="p-4">Bước Xử Lý AI</th>
              <th className="p-4">Trạng Thái</th>
              <th className="p-4 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm font-medium">
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-12 text-center text-slate-400">
                  Chưa có công việc nào trong hàng chờ.
                </td>
              </tr>
            ) : (
              jobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/60 transition">
                  <td className="p-4 font-mono font-bold text-slate-700">#{job.id}</td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-[10px] font-black uppercase tracking-wider">
                      {job.source_type}
                    </span>
                  </td>
                  <td className="p-4 font-semibold text-slate-900 max-w-xs truncate">{job.source_value}</td>
                  <td className="p-4 font-mono text-xs text-slate-500">{job.current_stage}</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      job.status === 'ready' || job.status === 'ready_with_image_error'
                        ? 'bg-emerald-100 text-emerald-800'
                        : job.status === 'failed'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {job.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => handleRetry(job.id)}
                      className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-700 rounded-xl text-xs font-bold transition shadow-sm"
                    >
                      <RotateCw className="w-3.5 h-3.5 mr-1.5" />
                      Chạy Lại AI
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
