'use client'

import { useState, useEffect } from 'react'

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000/api/v1`
  }
  return 'http://127.0.0.1:8000/api/v1'
}

const getBackendHost = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '127.0.0.1'
    return `http://${host}:8000`
  }
  return 'http://127.0.0.1:8000'
}

export default function AIProvidersPage() {
  const [providerId, setProviderId] = useState<number | null>(null)
  const [baseUrl, setBaseUrl] = useState('https://r7l9nre.abc-tunnel.us/v1')
  const [apiKey, setApiKey] = useState('sk-7c84234cff1b0c51-br7v7t-0c3d429e')
  const [primaryModel, setPrimaryModel] = useState('cx/gpt-5.5')
  const [fallbackModel, setFallbackModel] = useState('ag/gemini-3.6-flash-high')
  const [imageModel, setImageModel] = useState('cx/gpt-5.5-image')
  
  const [fetchedTextModels, setFetchedTextModels] = useState<string[]>([])
  const [fetchedImageModels, setFetchedImageModels] = useState<string[]>([
    'cx/gpt-5.5-image',
    'ag/gemini-3.1-flash-image',
  ])
  const [isFetchingModels, setIsFetchingModels] = useState(false)

  const [statusMsg, setStatusMsg] = useState('')
  const [testResultMsg, setTestResultMsg] = useState('')
  const [testImageUrl, setTestImageUrl] = useState<string | null>(null)
  const [testImageAssetId, setTestImageAssetId] = useState<number | null>(null)
  const [testingType, setTestingType] = useState<string | null>(null)

  const [testConnStatus, setTestConnStatus] = useState<boolean | null>(null)
  const [testTextStatus, setTestTextStatus] = useState<boolean | null>(null)
  const [testImageStatus, setTestImageStatus] = useState<boolean | null>(null)

  const fetchProviders = async () => {
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/ai-providers/`)
      if (res.ok) {
        const data = await res.json()
        if (data.length > 0) {
          const current = data[0]
          setProviderId(current.id)
          setBaseUrl(current.base_url || 'https://r7l9nre.abc-tunnel.us/v1')
          setPrimaryModel(current.primary_text_model || 'cx/gpt-5.5')
          setFallbackModel(current.fallback_text_model || 'ag/gemini-3.6-flash-high')
          setImageModel(current.image_model || 'cx/gpt-5.5-image')
          setTestConnStatus(current.status_test_connection)
          setTestTextStatus(current.status_test_text)
          setTestImageStatus(current.status_test_image)
          
          if (current.image_model && !fetchedImageModels.includes(current.image_model)) {
            setFetchedImageModels((prev) => Array.from(new Set([...prev, current.image_model])))
          }
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchProviders()
  }, [])

  const handleFetchModels = async () => {
    let currentId = providerId
    if (!currentId) {
      try {
        const API_BASE = getApiBase()
        const saveRes = await fetch(`${API_BASE}/ai-providers/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Remote OpenAI Compatible Provider',
            base_url: baseUrl,
            api_key: apiKey,
            primary_text_model: primaryModel,
            fallback_text_model: fallbackModel,
            image_model: imageModel,
            is_active: true,
            is_default: true,
          }),
        })
        if (saveRes.ok) {
          const savedData = await saveRes.json()
          currentId = savedData.id
          setProviderId(savedData.id)
        }
      } catch (err) {
        console.error(err)
      }
    }

    if (!currentId) {
      setStatusMsg('Vui lòng lưu cấu hình trước khi quét danh sách models.')
      return
    }

    setIsFetchingModels(true)
    setStatusMsg('Đang quét danh sách models và phân loại theo tính năng (Văn bản / Tạo ảnh)...')
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/ai-providers/${currentId}/fetch-models`, {
        method: 'POST',
      })
      const data = await res.json()
      if (data.success) {
        if (data.text_models && data.text_models.length > 0) {
          setFetchedTextModels(data.text_models)
        }
        const combinedImageModels = Array.from(
          new Set(['cx/gpt-5.5-image', 'ag/gemini-3.1-flash-image', ...(data.image_models || [])])
        )
        setFetchedImageModels(combinedImageModels)
        setStatusMsg(`Đã phân loại thành công ${data.text_models?.length || 0} Text models và ${combinedImageModels.length} Image models!`)
      } else {
        const errDetail = data.message || data.detail || 'Không lấy được danh sách models'
        setStatusMsg(`Lỗi tải models: ${errDetail}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    } finally {
      setIsFetchingModels(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatusMsg('Đang lưu cấu hình AI Provider...')

    const payload: any = {
      name: 'Remote OpenAI Compatible Provider',
      base_url: baseUrl,
      primary_text_model: primaryModel,
      fallback_text_model: fallbackModel,
      image_model: imageModel,
      is_active: true,
      is_default: true,
    }

    if (apiKey && apiKey.trim().length > 0) {
      payload.api_key = apiKey
    }

    try {
      const API_BASE = getApiBase()
      let res
      if (providerId) {
        res = await fetch(`${API_BASE}/ai-providers/${providerId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      } else {
        res = await fetch(`${API_BASE}/ai-providers/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, api_key: apiKey }),
        })
      }

      if (res.ok) {
        const data = await res.json()
        setProviderId(data.id)
        setStatusMsg('Đã lưu cấu hình AI Provider thành công!')
      } else {
        const err = await res.json()
        setStatusMsg(`Lỗi: ${err.detail || 'Không thể lưu cấu hình'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Lỗi kết nối mạng: ${err.message}`)
    }
  }

  const runTestConnection = async () => {
    if (!providerId) {
      setTestResultMsg('Vui lòng bấm Lưu Cấu Hình trước khi kiểm tra kết nối!')
      return
    }
    setTestingType('connection')
    setTestImageUrl(null)
    setTestResultMsg('Đang kiểm tra kết nối API...')
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/ai-providers/${providerId}/test-connection`, {
        method: 'POST',
      })
      const data = await res.json()
      setTestConnStatus(data.success)
      setTestResultMsg(data.success ? `Kết Nối Thành Công: ${data.message}` : `Kết Nối Thất Bại: ${data.message}`)
    } catch (err: any) {
      setTestConnStatus(false)
      setTestResultMsg(`Lỗi hệ thống: ${err.message}`)
    } finally {
      setTestingType(null)
    }
  }

  const runTestText = async () => {
    if (!providerId) {
      setTestResultMsg('Vui lòng bấm Lưu Cấu Hình trước khi kiểm tra sinh văn bản!')
      return
    }
    setTestingType('text')
    setTestImageUrl(null)
    setTestResultMsg('Đang gửi prompt kiểm tra sinh văn bản AI...')
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/ai-providers/${providerId}/test-text`, {
        method: 'POST',
      })
      const data = await res.json()
      setTestTextStatus(data.success)
      if (data.success) {
        setTestResultMsg(`Sinh Văn Bản Thành Công! Kết quả AI: "${data.result}"`)
      } else {
        setTestResultMsg(`Sinh Văn Bản Thất Bại: ${data.error}`)
      }
    } catch (err: any) {
      setTestTextStatus(false)
      setTestResultMsg(`Lỗi hệ thống: ${err.message}`)
    } finally {
      setTestingType(null)
    }
  }

  const runTestImage = async () => {
    if (!providerId) {
      setTestResultMsg('Vui lòng bấm Lưu Cấu Hình trước khi kiểm tra sinh ảnh AI!')
      return
    }
    setTestingType('image')
    setTestImageUrl(null)
    setTestResultMsg(`Đang gọi API sinh ảnh AI với model [${imageModel}]...`)
    try {
      const API_BASE = getApiBase()
      const res = await fetch(`${API_BASE}/ai-providers/${providerId}/test-image`, {
        method: 'POST',
      })
      const data = await res.json()
      setTestImageStatus(data.success)
      if (data.success && data.file_path) {
        const HOST = getBackendHost()
        const fullImgUrl = `${HOST}/${data.file_path}`
        setTestImageUrl(fullImgUrl)
        setTestImageAssetId(data.asset_id)
        setTestResultMsg(`Sinh Ảnh AI Thành Công với model [${imageModel}]! Ảnh đã được lưu và hiển thị bên dưới.`)
      } else {
        setTestResultMsg(`Sinh Ảnh Thất Bại: ${data.error}`)
      }
    } catch (err: any) {
      setTestImageStatus(false)
      setTestResultMsg(`Lỗi hệ thống: ${err.message}`)
    } finally {
      setTestingType(null)
    }
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Cài Đặt Cấu Hình AI Provider</h1>
        <p className="text-slate-500">Phân loại tự động các Model hỗ trợ Văn Bản vs Model Tạo Ảnh (`cx/gpt-5.5-image` và `ag/gemini-3.1-flash-image`), hiển thị ảnh trực quan.</p>
      </div>

      <form onSubmit={handleSave} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Địa Chỉ Remote Base URL Endpoint</label>
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            required
            placeholder="https://r7l9nre.abc-tunnel.us/v1"
            className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Khóa API Key (Mã hóa lưu trong DB)</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-7c84234cff1b0c51-br7v7t-0c3d429e"
            className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
          />
        </div>

        {/* Nút Quét Models Tự Động */}
        <div className="flex items-center justify-between p-4 bg-slate-50 border rounded-xl">
          <div>
            <span className="font-bold text-sm text-slate-800">Quét & Lọc Models Tự Động Theo Tính Năng</span>
            <p className="text-xs text-slate-500">Tự động phân loại Text models và Image models; hỗ trợ cx/gpt-5.5-image và ag/gemini-3.1-flash-image.</p>
          </div>
          <button
            type="button"
            onClick={handleFetchModels}
            disabled={isFetchingModels}
            className="px-5 py-2.5 bg-emerald-600 text-white font-bold text-xs rounded-xl hover:bg-emerald-700 transition shadow-md shadow-emerald-100 disabled:opacity-50"
          >
            {isFetchingModels ? 'Đang Quét Models...' : 'Quét & Lọc Danh Sách Models'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Text Model Primary */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Model Văn Bản Chính (Text)</label>
            {fetchedTextModels.length > 0 ? (
              <select
                value={primaryModel}
                onChange={(e) => setPrimaryModel(e.target.value)}
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
              >
                {fetchedTextModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={primaryModel}
                onChange={(e) => setPrimaryModel(e.target.value)}
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
              />
            )}
          </div>

          {/* Text Model Fallback */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Model Văn Bản Phụ (Fallback)</label>
            {fetchedTextModels.length > 0 ? (
              <select
                value={fallbackModel}
                onChange={(e) => setFallbackModel(e.target.value)}
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
              >
                {fetchedTextModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={fallbackModel}
                onChange={(e) => setFallbackModel(e.target.value)}
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm"
              />
            )}
          </div>

          {/* Image Model */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Model Tạo Ảnh AI (Image)</label>
            <select
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value)}
              className="w-full px-4 py-3 border border-indigo-300 rounded-xl font-mono text-sm bg-indigo-50/40 font-bold text-indigo-900 focus:ring-2 focus:ring-indigo-500"
            >
              {fetchedImageModels.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">Hỗ trợ: ag/gemini-3.1-flash-image hoặc cx/gpt-5.5-image</p>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition shadow-lg shadow-indigo-100"
        >
          Lưu Cấu Hình AI Provider
        </button>

        {statusMsg && <div className="p-4 bg-slate-100 rounded-xl font-medium text-slate-800 border">{statusMsg}</div>}
      </form>

      {/* Bảng Kiểm Tra Kết Nối AI Setup */}
      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <h2 className="text-xl font-black text-slate-900">Bảng Kiểm Tra Kết Nối API Setup (Testing Suite)</h2>
        <p className="text-sm text-slate-500">Chạy kiểm thử trực tiếp các tính năng của Remote AI API sau khi cài đặt.</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Test 1: Connection */}
          <div className="p-6 border rounded-xl bg-slate-50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-slate-800">1. Test Connection</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                  testConnStatus === true ? 'bg-emerald-100 text-emerald-800' : testConnStatus === false ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-600'
                }`}>
                  {testConnStatus === true ? 'Thành Công' : testConnStatus === false ? 'Thất Bại' : 'Chưa Test'}
                </span>
              </div>
              <p className="text-xs text-slate-500">Kiểm tra khả năng kết nối HTTP GET/POST tới địa chỉ Base URL.</p>
            </div>
            <button
              onClick={runTestConnection}
              disabled={testingType !== null}
              className="w-full py-2.5 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {testingType === 'connection' ? 'Đang kiểm tra...' : 'Test Connection'}
            </button>
          </div>

          {/* Test 2: Text Generation */}
          <div className="p-6 border rounded-xl bg-slate-50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-slate-800">2. Test Sinh Văn Bản</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                  testTextStatus === true ? 'bg-emerald-100 text-emerald-800' : testTextStatus === false ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-600'
                }`}>
                  {testTextStatus === true ? 'Thành Công' : testTextStatus === false ? 'Thất Bại' : 'Chưa Test'}
                </span>
              </div>
              <p className="text-xs text-slate-500">Gửi prompt thử nghiệm và nhận phản hồi văn bản từ Model chính/phụ.</p>
            </div>
            <button
              onClick={runTestText}
              disabled={testingType !== null}
              className="w-full py-2.5 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {testingType === 'text' ? 'Đang sinh thử văn bản...' : 'Test Sinh Văn Bản'}
            </button>
          </div>

          {/* Test 3: Image Generation */}
          <div className="p-6 border rounded-xl bg-slate-50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-slate-800">3. Test Sinh Ảnh AI</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                  testImageStatus === true ? 'bg-emerald-100 text-emerald-800' : testImageStatus === false ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-600'
                }`}>
                  {testImageStatus === true ? 'Thành Công' : testImageStatus === false ? 'Thất Bại' : 'Chưa Test'}
                </span>
              </div>
              <p className="text-xs text-slate-500">Gọi API sinh ảnh với model [{imageModel}] và lưu file vào ổ đĩa local storage.</p>
            </div>
            <button
              onClick={runTestImage}
              disabled={testingType !== null}
              className="w-full py-2.5 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {testingType === 'image' ? 'Đang sinh thử ảnh...' : 'Test Sinh Ảnh AI'}
            </button>
          </div>
        </div>

        {testResultMsg && (
          <div className="p-4 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl font-mono text-xs break-all">
            {testResultMsg}
          </div>
        )}

        {/* Khung Hiển Thị Ảnh Trực Quan Sau Khi Test Sinh Ảnh AI Thành Công */}
        {testImageUrl && (
          <div className="p-6 bg-slate-50 border rounded-2xl space-y-4 text-center">
            <span className="text-xs font-bold uppercase text-slate-500">Hình Ảnh AI Vừa Được Sinh & Decode Lưu Cục Bộ (Media Asset ID: {testImageAssetId})</span>
            <div className="flex justify-center">
              <img
                src={testImageUrl}
                alt="AI Generated Test Result"
                className="max-w-md rounded-2xl border-2 border-slate-200 shadow-xl object-cover hover:scale-[1.02] transition"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
