# AI Auto-Blogging Engine

An automated content generation and publishing system that turns RSS feeds and News APIs into SEO-optimized blog posts using AI.

## Giới thiệu (Tiếng Việt)

Đây là hệ thống tự động tạo và đăng bài lên WordPress bằng AI — lấy nội dung từ RSS/News API, viết lại bằng OpenAI/Gemini, tối ưu SEO (tiêu đề, meta, cấu trúc H1-H3), quản lý ảnh và lên lịch đăng tự động lên WordPress/Webflow/webhook.

Nếu công cụ hữu ích, hãy Star repo và Fork repo này để tự deploy một bản cho riêng bạn.

## Fork & tự deploy

1. Bấm Fork ở góc phải trên GitHub để tạo bản sao về tài khoản của bạn.
2. Clone bản fork về máy.
3. Copy `.env.example` thành `.env` và điền API key OpenAI/Gemini.
4. Chạy `docker-compose up --build`.

## Features

- **RSS & News API Ingestion**: Automatically fetch the latest articles from your favorite sources.
- **AI-Powered Rewriting**: Uses OpenAI or Google Gemini to rewrite content from scratch, ensuring 0% plagiarism.
- **SEO Optimization**: Automatically generates SEO-friendly titles, meta descriptions, and structured HTML (H1-H3).
- **Automated Publishing**: Push content directly to WordPress, Webflow, or custom webhooks.
- **Smart Scheduling**: Configure how often you want to publish.
- **Media Management**: Extracts or generates images for your posts.

## Tech Stack

- **Backend**: FastAPI (Python)
- **Database**: PostgreSQL with SQLModel
- **Task Queue**: Celery with Redis
- **Frontend**: Next.js, Tailwind CSS, Lucide React
- **Infrastructure**: Docker & Docker Compose
- **AI**: OpenAI GPT-4, Google Gemini Pro

## Getting Started

### Prerequisites

- Docker and Docker Compose
- OpenAI or Gemini API Key

### Setup

1. Clone the repository.
2. Copy `.env.example` to `.env` and fill in your API keys.
3. Run `docker-compose up --build`.

### Environment Variables

See [.env](.env) for the required configuration.

## Project Structure

- `backend/`: FastAPI application, database models, and Celery tasks.
- `frontend/`: Next.js dashboard for managing projects and sources.
- `infrastructure/`: Additional configuration for deployment.

## License

Dự án này được phát hành theo giấy phép MIT — xem [LICENSE](LICENSE) để biết chi tiết.

## Screenshots

<img width="1917" height="862" alt="image" src="https://github.com/user-attachments/assets/154c6742-a1ba-4083-a5c0-4fea696050ed" />

<img width="1900" height="840" alt="image" src="https://github.com/user-attachments/assets/fe9ccec5-92d3-4cfb-8276-517175ecdc65" />

<img width="1505" height="642" alt="image" src="https://github.com/user-attachments/assets/176aae58-a28b-4900-9d4d-de3d1de5e7dc" />

<img width="1887" height="850" alt="image" src="https://github.com/user-attachments/assets/f0687729-27dc-446d-a2c7-79573cdb5693" />

<img width="1532" height="807" alt="image" src="https://github.com/user-attachments/assets/7c5a2afd-15aa-4604-b73a-9b473d52075f" />
