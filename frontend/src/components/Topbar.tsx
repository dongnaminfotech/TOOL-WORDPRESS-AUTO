'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { 
  Search, 
  FolderKanban, 
  Sparkles, 
  Globe, 
  CheckCircle2, 
  Pin, 
  ChevronDown,
  Plus
} from 'lucide-react'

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
  is_pinned?: boolean
  primary_domain?: string
}

export default function Topbar() {
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  const [isOpenDropdown, setIsOpenDropdown] = useState(false)
  const [searchProj, setSearchProj] = useState('')

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const API_BASE = getApiBase()
        const res = await fetch(`${API_BASE}/projects/`)
        if (res.ok) {
          const data = await res.json()
          setProjects(data)
          if (data.length > 0 && !selectedProjectId) {
            setSelectedProjectId(String(data[0].id))
          }
        }
      } catch (err) {}
    }
    fetchProjects()
  }, [])

  const filteredProjects = projects.filter(p => 
    !searchProj.trim() || p.name.toLowerCase().includes(searchProj.toLowerCase())
  )

  const currentProject = projects.find(p => String(p.id) === selectedProjectId)

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between sticky top-0 z-30 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)]">
      {/* Left: Quick Project Switcher */}
      <div className="flex items-center gap-4 relative">
        <div className="relative">
          <button
            onClick={() => setIsOpenDropdown(!isOpenDropdown)}
            className="flex items-center gap-2.5 px-3.5 py-2 bg-slate-100/90 hover:bg-slate-200/80 rounded-xl text-xs font-black text-slate-800 transition border border-slate-200/60"
          >
            <FolderKanban className="w-4 h-4 text-indigo-600" />
            <span className="max-w-[200px] truncate">
              {currentProject ? currentProject.name : 'Chọn Dự Án / Website'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {/* Project Dropdown */}
          {isOpenDropdown && (
            <div className="absolute left-0 top-full mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-50 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchProj}
                  onChange={(e) => setSearchProj(e.target.value)}
                  placeholder="Tìm dự án..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                {filteredProjects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedProjectId(String(p.id))
                      setIsOpenDropdown(false)
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between ${
                      String(p.id) === selectedProjectId
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">#{p.id} - {p.name}</span>
                    {p.is_pinned && <Pin className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href="/projects"
                  onClick={() => setIsOpenDropdown(false)}
                  className="text-[11px] font-black text-indigo-600 hover:underline"
                >
                  Quản lý tất cả dự án &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>

        {currentProject && (
          <Link
            href={`/projects/${currentProject.id}`}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600"
          >
            <span>Tổng quan dự án #{currentProject.id}</span>
          </Link>
        )}
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-3">
        <Link
          href="/create-content"
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs transition shadow-md shadow-indigo-100 flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" /> + Viết Bài Mới
        </Link>
      </div>
    </header>
  )
}