# Bảng giá nhựa thế giới

Trang hiển thị giá nhựa kiểu bảng chứng khoán (giá gốc + quy đổi VND) và bot Telegram tự gửi thông báo đúng các mốc giờ sàn mở/đóng cửa.

## Dữ liệu

| Nhóm | Mã | Nguồn |
|---|---|---|
| Nhựa nguyên sinh | PP, LLDPE (PE), PVC, PET chai | Sàn Đại Liên (DCE), Trịnh Châu (ZCE), qua Sina Finance |
| Nguyên liệu | Styrene (SM, dùng cho PS/ABS/EPS), Propylene, MEG, PTA, PX, Benzen | DCE, ZCE |
| Tham chiếu | Dầu Brent, WTI | Sina Finance |
| Tỷ giá | CNY, USD → VND | Vietcombank (bán ra), dự phòng open.er-api.com |

Thêm/bớt mã: sửa `src/lib/products.ts`.

**Nguồn dự phòng:** file dữ liệu chính thức hằng ngày của sàn Trịnh Châu (ZCE): PET, PTA, PX, Propylene, giá cuối ngày.

**Chỉ số giá nhựa quốc tế (theo tháng):** BLS (Mỹ: nhựa tổng hợp, nhiệt dẻo, nhiệt rắn, giá xuất xưởng) và Eurostat (EU: nhựa nguyên sinh). Cả hai là API chính thức, miễn phí. Trên Vercel cần thêm `FRED_API_KEY` (đăng ký miễn phí tại https://fred.stlouisfed.org/docs/api/api_key.html) để có chỉ số Mỹ, vì API của BLS chặn máy chủ Vercel.

## Lịch báo Telegram (giờ VN, thứ Hai đến thứ Sáu)

| Giờ VN | Sự kiện |
|---|---|
| 08:00 | Mở cửa phiên ngày |
| 14:00 | Đóng cửa phiên ngày |
| 20:00 | Mở cửa phiên đêm |
| 22:00 | Đóng cửa phiên đêm |

Cách chạy: cron-job.org gọi `/api/cron` mỗi phút trong 15 phút đầu của mỗi mốc. Tới giờ, API kiểm tra giá trên sàn mỗi 4 giây, có giá mới là gửi ngay (thường trễ vài giây). Supabase ghi lại từng lần báo nên **mỗi mốc chỉ gửi 1 lần**. Ngày sàn nghỉ lễ thì không có giá mới, nên không gửi.

## Cài đặt (chỉ làm 1 lần)

### 1. Supabase
1. Tạo project tại https://supabase.com (gói Free).
2. Vào **SQL Editor**, dán nội dung `supabase/schema.sql` rồi bấm Run.
3. Vào **Project Settings → API**, lấy `Project URL` và khoá `service_role` (giữ bí mật).

### 2. Deploy lên Vercel
1. Đưa thư mục này lên GitHub, rồi vào Vercel → **Add New Project** → chọn repo đó.
2. Thêm **Environment Variables**:

| Biến | Giá trị |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Token từ @BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Chuỗi ngẫu nhiên bất kỳ (chỉ dùng chữ, số, `_`, `-`) |
| `CRON_SECRET` | Một chuỗi ngẫu nhiên dài khác |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Khoá service_role |
| `TELEGRAM_CHAT_IDS` | (Tuỳ chọn) kênh/nhóm luôn nhận tin, VD `@kenh_gia_nhua` |

3. Deploy.

### 3. Kết nối bot
1. Mở trình duyệt: `https://<tên-miền>.vercel.app/api/telegram/setup?key=<CRON_SECRET>`, thấy `"ok": true` là xong.
2. Mở bot trên Telegram, gõ `/start` để đăng ký nhận tin. Muốn gửi vào **kênh** thì thêm bot làm admin kênh và đặt `TELEGRAM_CHAT_IDS`.
3. Gửi thử ngay: `https://<tên-miền>.vercel.app/api/cron?key=<CRON_SECRET>&event=day_close&force=1`

### 4. Cron (cron-job.org, miễn phí)
1. Đăng ký https://cron-job.org → **Create cronjob**.
2. URL: `https://<tên-miền>.vercel.app/api/cron?key=<CRON_SECRET>`
3. Schedule → **Custom**:
   - Timezone: `Asia/Ho_Chi_Minh`
   - Days of week: Monday đến Friday
   - Hours: `8, 14, 20, 22`
   - Minutes: `0` đến `15`
4. Lưu. Ở tab **History** sẽ thấy các lần gọi: `waiting` (đang chờ sàn có giá), `sent` (đã gửi), `already` (đã gửi trước đó, bỏ qua).

> Cũng có thể cho chạy mỗi phút cả ngày. Ngoài khung giờ, API trả `idle` ngay, không tốn gì.

## Lệnh bot
- `/start`, `/stop`: đăng ký / huỷ đăng ký
- `/gianhua`: bảng giá nhựa mới nhất (lấy giá ngay lúc gõ lệnh)
- `/gianhua PP`: giá một mã
- `/news`: 3 tin mới nhất về thị trường nhựa, kèm link (nguồn: Plastics News, ICIS, ChemOrbis, Argus, S&P Global… qua Google News)

> Đã deploy rồi thì mở lại `/api/telegram/setup?key=...` một lần để menu lệnh của bot cập nhật.

## Chạy trên máy
```bash
cp .env.example .env.local   # điền giá trị
npm install
npm run dev                  # http://localhost:3000
```
Xem trước tin nhắn mà không gửi: `/api/cron?key=<CRON_SECRET>&event=day_open&dry=1`
