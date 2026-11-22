# CapyPlanner

Ứng dụng lập kế hoạch cá nhân cho một người, chạy cục bộ bằng Docker Compose (Next.js + PostgreSQL).

## Phạm vi MVP

- `PLAN`, `GOAL`, `STATS`, `WEEKS` và trợ lý nổi CapyBot.
- Cấu trúc công việc `Goal → Project → Session`.
- Weekly Plan do người dùng tạo; Daily Plan được xếp hạng xác định từ Session chưa hoàn thành của tuần bao phủ ngày mai.
- Tối đa ba Session chính và ba dự phòng; người dùng xác nhận trước khi đổi ngày phân bổ.
- Thống kê tiến độ theo tuần, thứ trong tuần và streak.
- Không tích hợp Google Calendar trong MVP.

## Tài liệu

- [Đặc tả sản phẩm và hệ thống](docs/SDD.md)
- [Thiết kế giao diện](docs/DESIGN.md)
- [Hành vi CapyBot](docs/CAPYBOT_SYSTEM_PROMPT.md)
- [Quy tắc làm việc cho Claude Code](CLAUDE.md)
- [Kiến trúc source](docs/ARCHITECTURE.md)
- [Vận hành, backup/restore](docs/OPERATIONS.md)
- [Danh mục UI và asset](UI/README.md)

Ảnh tham khảo nằm trong `references/`.

## Chạy cục bộ

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run db:migrate
npm run dev            # http://127.0.0.1:3000
```

Kiểm tra: `npm run typecheck`, `npm test` (kiểm thử quy tắc thuần), `npm run build`.

Hoặc chạy toàn bộ trong Docker: `docker compose up -d --build` (web tại `http://127.0.0.1:${WEB_PORT:-3000}`).

Xem [docs/OPERATIONS.md](docs/OPERATIONS.md) cho backup/restore và khởi động lại sau khi thêm migration.

Sau lần chạy đầu, dùng `start.cmd` (hoặc shortcut **CapyPlanner** trên Desktop): nó khởi động Docker Desktop nếu cần, bật stack, chờ web sẵn sàng rồi mở `http://127.0.0.1:3000`.
