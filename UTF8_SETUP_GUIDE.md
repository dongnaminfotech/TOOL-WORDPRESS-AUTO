# 🔤 CẤU HÌNH UTF-8 CHO MÃ NGUỒN & MÔI TRƯỜNG CHẠY

> **Ghi chú SKILL khi chạy**: Luôn cấu hình bảng mã UTF-8 trước khi chạy để tránh lỗi `UnicodeDecodeError` hoặc hiển thị sai tiếng Việt.

---

## 1. Vấn đề

Mã nguồn chứa ký tự tiếng Việt (UTF-8), nhưng môi trường chạy (Windows CMD hoặc Docker) mặc định không phải UTF-8, dẫn đến lỗi:

```
UnicodeDecodeError: 'ascii' codec can't decode byte 0xc4 in position ...
```

---

## 2. Cấu hình đã áp dụng

### a) Khai báo encoding trong file Python (bắt buộc)

Mỗi file Python chứa ký tự tiếng Việt phải có dòng đầu tiên:

```python
# -*- coding: utf-8 -*-
```

Các file đã thêm:
- `backend/app/main.py`
- `backend/app/services/ai_adapter.py`
- `backend/app/services/content_pipeline.py`
- `backend/app/services/keyword_pipeline.py`
- `backend/app/services/cms.py`
- `backend/app/schemas/project.py`
- `backend/app/api/v1/endpoints/jobs.py`
- `backend/app/api/v1/endpoints/projects.py`
- `backend/app/api/v1/endpoints/wordpress_sites.py`
- `backend/app/tests/test_phase3.py`
- `backend/app/tests/test_phase6.py`

### 2.2 Cấu hình Docker (backend + worker)

**`backend/Dockerfile`**:
```dockerfile
ENV PYTHONUTF8=1 \
    PYTHONIOENCODING=utf-8 \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8
```

**`docker-compose.yml`** — thêm vào cả `backend` và `worker`:
```yaml
environment:
  - PYTHONUTF8=1
  - PYTHONIOENCODING=utf-8
  - LANG=C.UTF-8
  - LC_ALL=C.UTF-8
```

### 2.3 Cấu hình chạy local trên Windows (package.json)

```json
"dev:backend": "cd backend && set PYTHONUTF8=1 && set PYTHONIOENCODING=utf-8 && .\\venv\\Scripts\\activate && python -m uvicorn app.main:app --reload"
```

Hoặc chạy trực tiếp trong CMD:
```cmd
chcp 65001
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
python -m uvicorn app.main:app --reload
```

---

## 3. Lệnh kiểm tra nhanh

```bash
# Kiểm tra Python đọc được file UTF-8
python -c "print(open('backend/app/services/ai_adapter.py', encoding='utf-8').read()[:100])"

# Kiểm tra môi trường Docker
docker exec autoblogger-backend python -c "import sys; print(sys.getdefaultencoding()); print(sys.stdout.encoding)"
```

Kết quả mong đợi: `utf-8` cho cả default encoding và stdout encoding.

---

## 4. Cách chạy đúng

### Docker
```bash
docker-compose up --build
```

### Local (Windows CMD)
```cmd
cd backend
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
venv\Scripts\activate
python -m uvicorn app.main:app --reload
```

### Local (PowerShell)
```powershell
$env:PYTHONUTF8=1
$env:PYTHONIOENCODING='utf-8'
cd backend
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload
```

---

## 5. Lưu ý khi code mới

- Luôn thêm `# -*- coding: utf-8 -*-` ở đầu mỗi file Python mới chứa ký tự tiếng Việt.
- Không dùng ký tự `—` (em-dash) hoặc ký tự đặc biệt khác không cần thiết.
- Nếu tạo file mới chứa tiếng Việt, mở bằng VS Code → chọn encoding `UTF-8`.