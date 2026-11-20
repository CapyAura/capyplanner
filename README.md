# CapyPlanner

Ứng dụng web lập kế hoạch cá nhân cho một người, dùng PostgreSQL. Tài liệu hiện mô tả MVP; phần mã ứng dụng chưa được triển khai.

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

Ảnh tham khảo nằm trong `references/`; logo và nút CapyBot nằm trong `UI/`.

## Trạng thái

Đặc tả MVP và quyết định kiến trúc đã được ghi nhận. Mã ứng dụng, cấu hình Docker Compose, migration PostgreSQL và POC API Vilao vẫn cần triển khai.
