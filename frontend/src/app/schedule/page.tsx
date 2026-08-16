'use client'

import { useState } from 'react'
import { Calendar as CalendarIcon, Clock, Plus, Play, Trash2, Info } from 'lucide-react'
import Card from '@/components/Card'

export default function SchedulePage() {
  const [schedules, setSchedules] = useState<any[]>([])

  return (
    <div className="p-8 w-full max-w-full space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">Lịch Đăng Bài Tự Động</h1>
          <p className="text-slate-500 mt-2 text-lg">Quản lý các lịch đặt giờ đăng bài tự động sang WordPress.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card title="Danh Sách Lịch Đã Thiết Lập">
            {schedules.length === 0 ? (
              <div className="py-12 text-center text-slate-400 font-medium">
                Chưa có lịch đăng bài nào được cấu hình.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {schedules.map((s) => (
                  <div key={s.id} className="py-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900">Lịch #{s.id}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
