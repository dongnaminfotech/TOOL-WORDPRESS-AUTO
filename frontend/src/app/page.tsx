'use client'

import { useState, useEffect } from 'react'
import { 
  Activity, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Plus,
  ArrowRight,
  Zap,
  Image as ImageIcon,
  Globe,
  Layers,
  Cpu
} from 'lucide-react'
import Card from '@/components/Card'
import Link from 'next/link'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

export default function Dashboard() {
  const [stats, setStats] = useState<any>({
    total: 0,
    pending: 0,
    queued: 0,
    processing: 0,
    ready: 0,
    published: 0,
    failed: 0,
    images_created: 0,
  })
  const [articles, setArticles] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const API_BASE = getApiBase()
        const [statsRes, articlesRes] = await Promise.all([
          fetch(`${API_BASE}/jobs/stats`),
          fetch(`${API_BASE}/articles/`)
        ])
        if (statsRes.ok) setStats(await statsRes.json())
        if (articlesRes.ok) setArticles(await articlesRes.json())
      } catch (err) {
        console.error('Lỗi kết nối dữ liệu:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const statCards = [
    { label: 'Tổng Số', value: stats.total, icon: Layers, textColor: 'text-slate-900', badge: 'Total Jobs' },
    { label: 'Chờ Xử Lý', value: stats.queued, icon: Clock, textColor: 'text-amber-600', badge: 'Queued' },
    { label: 'Đang Chạy AI', value: stats.processing, icon: Cpu, textColor: 'text-blue-600', badge: 'AI Engine' },
    { label: 'Hoàn Thành (READY)', value: stats.ready, icon: CheckCircle2, textColor: 'text-emerald-600', badge: 'Ready' },
    { label: 'Đã Đăng WP', value: stats.published, icon: Globe, textColor: 'text-indigo-600', badge: 'WordPress' },
    { label: 'Thất Bại', value: stats.failed, icon: AlertCircle, textColor: 'text-rose-600', badge: 'Failed' },
    { label: 'Số Hình Được Tạo', value: stats.images_created || 0, icon: ImageIcon, textColor: 'text-purple-600', badge: 'AI Assets' },
  ]

  const recentArticles = articles.slice(0, 5)

  if (loading) {
    return (
      <div className="h-[80vh] flex items-center justify-center bg-white rounded-3xl border border-slate-100 shadow-2xl mx-4 my-8">
        <div className="text-center">
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20 animate-pulse rounded-full" />
            <Zap className="w-16 h-16 text-indigo-600 animate-bounce relative z-10 mx-auto" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tighter">Đang Tải Dữ Liệu Hệ Thống...</h2>
          <p className="text-slate-400 mt-2 font-medium">Đang kết nối tới máy chủ tự động hóa AI</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8 p-8 w-full max-w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">Bảng Điều Khiển Tổng Quan</h1>
          <p className="text-slate-500 mt-2 text-lg">Trạng thái hệ thống: <span className="text-green-600 font-bold">Hoạt Động Bình Thường</span></p>
        </div>
        <Link 
          href="/create-content"
          className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white font-black uppercase tracking-widest rounded-xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 hover:-translate-y-1"
        >
          <Plus className="w-5 h-5 mr-2" />
          Tạo Bài Viết Mới
        </Link>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-3">
          <Card title="Danh Sách Bài Viết Mới Sinh" subtitle="Tiến độ tạo bài viết tự động từ AI Engine">
            {recentArticles.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-slate-400 font-medium">Chưa có bài viết nào được khởi tạo.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentArticles.map((art) => (
                  <div key={art.id} className="py-5 first:pt-0 last:pb-0 flex items-center justify-between group">
                    <div className="flex items-center space-x-4">
                      <div className={`w-3 h-3 rounded-full ${art.status === 'ready' ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'}`} />
                      <div>
                        <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{art.title}</h4>
                        <p className="text-sm text-slate-500 font-medium">Mã bài viết: #{art.id} • Điểm SEO: {art.seo_score}/100</p>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-slate-100 text-slate-800 rounded-full text-xs font-bold uppercase">
                      {art.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <Link href="/articles" className="mt-8 inline-flex items-center text-sm font-black text-indigo-600 hover:text-indigo-700 uppercase tracking-widest">
              Xem Toàn Bộ Danh Sách Bài Viết
              <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  )
}
