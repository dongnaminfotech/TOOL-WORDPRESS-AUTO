'use client'

import { useState } from 'react'
import { Settings, Cpu, Sliders } from 'lucide-react'
import AIProvidersTab from '@/components/AIProvidersTab'
import ArticleSettingsTab from '@/components/ArticleSettingsTab'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'ai-provider' | 'article-settings'>('ai-provider')

  return (
    <div className="p-8 w-full max-w-full space-y-6">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          <Settings className="w-8 h-8 text-indigo-600" />
          Cài Đặt
        </h1>
        <p className="text-slate-500 mt-1">Cấu hình hệ thống tự động hóa bài viết AI.</p>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 p-1.5 rounded-2xl space-x-1">
        <button
          type="button"
          onClick={() => setActiveTab('ai-provider')}
          className={`flex-1 py-3 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 ${
            activeTab === 'ai-provider' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Cpu className="w-4 h-4" /> Cấu Hình AI Provider
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('article-settings')}
          className={`flex-1 py-3 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 ${
            activeTab === 'article-settings' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sliders className="w-4 h-4" /> Cấu Hình Bài Viết
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'ai-provider' ? (
        <AIProvidersTab />
      ) : (
        <ArticleSettingsTab />
      )}
    </div>
  )
}