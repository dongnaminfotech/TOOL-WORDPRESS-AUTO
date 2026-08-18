'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { 
  LayoutDashboard, 
  FolderKanban,
  PlusCircle, 
  FileText, 
  Settings, 
  Zap,
  Globe,
  ListTodo,
  Layers,
  ShoppingBag,
  Tag
} from 'lucide-react'

const navigation = [
  { name: 'Bảng Điều Khiển', href: '/', icon: LayoutDashboard },
  { name: 'Quản Lý Dự Án', href: '/projects', icon: FolderKanban },
  { name: 'Tạo Bài Viết AI', href: '/create-content', icon: PlusCircle },
  { name: 'Hàng Chờ & Tiến Độ', href: '/queue', icon: ListTodo },
  { name: 'Danh Sách Bài Viết', href: '/articles', icon: FileText },
  { name: 'Quản Lý Website', href: '/wordpress-sites', icon: Globe },
  { name: 'Cài Đặt', href: '/settings', icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <div className="flex flex-col w-72 bg-white border-r border-slate-200/80 shadow-[1px_0_0_0_rgba(0,0,0,0.04)] shrink-0">
      <div className="flex items-center h-16 px-6 border-b border-slate-100">
        <div className="relative">
          <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 rounded-full animate-pulse" />
          <Zap className="w-8 h-8 text-indigo-600 fill-indigo-600 relative z-10" />
        </div>
        <div className="ml-3">
          <span className="text-lg font-black tracking-tight text-slate-900 uppercase">CRM Content V3</span>
          <span className="block text-[10px] font-bold text-slate-400 -mt-1">WP & Blogger Studio</span>
        </div>
      </div>
      
      <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
          Menu Chính
        </div>
        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center px-4 py-3 text-xs font-bold rounded-2xl transition-all duration-200 group ${
                isActive 
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <item.icon className={`w-4 h-4 mr-3 transition-colors ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-600'}`} />
              {item.name}
            </Link>
          )
        })}
      </nav>

      <div className="p-4 border-t border-slate-100 bg-slate-50/50">
        <div className="p-3.5 bg-indigo-600 rounded-2xl text-white shadow-lg shadow-indigo-100">
          <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-0.5">Trạng Thái Hệ Thống</p>
          <p className="text-xs font-black">Content CRM V3.0 Hoạt Động</p>
        </div>
      </div>
    </div>
  )
}