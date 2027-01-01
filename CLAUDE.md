# M Uninstall

App Windows 10 quản lý cài và gỡ app, có gỡ sâu. Electron, giao diện HTML/CSS/JS thuần, cập nhật bằng electron-updater qua GitHub Releases.

Chủ dự án là artist, không lập trình: trả lời bằng tiếng Việt, ngắn, dễ hiểu, không thuật ngữ. Nếu có cách tốt hơn yêu cầu thì đề xuất kèm lý do.

## Cách làm việc
1. Sửa và build ở máy local. Sửa xong thì mở lại bản DEV để chủ dự án xem.
2. Cuối ngày commit và push lên GitHub. Đẩy code không phải là phát hành.
3. Chỉ nâng version và phát hành khi chủ dự án nói "phát hành".
4. Không gửi file preview hay zip nếu không được nhờ.

Chạy DEV: `M Uninstall DEV.bat` lấy code mới, cài thứ còn thiếu, đóng bản DEV cũ rồi mở bản mới. Dữ liệu DEV nằm ở `dev-data/`, tách với bản cài. Riêng bản DEV báo trên tên cửa sổ, chặn tắt máy và hỏi lại khi đóng nếu còn code chưa lên GitHub (`dev.js`, không đóng gói vào bản cài).

**Hộp cát của Claude:** chương trình mở từ công cụ Bash / PowerShell của Claude thấy một bản sao riêng của AppData và registry người dùng, nên gỡ app sẽ sai chỗ. Mở bản DEV và chạy `test/real/` bằng tab Terminal (`run_in_terminal`), hoặc để chủ dự án bấm đúp file `.bat`.

## Các file chính
- `main.js`: cửa sổ và các lệnh giao diện gọi xuống. Có nhánh `--mu-worker` chạy phần cần quyền cao hơn. `preload.js`: danh sách lệnh được phép.
- `app/`: giao diện. `app.js` chạy được hai kiểu: app thật (có `window.mu`) và bản xem thử với `demo-data.js`.
- `lib/inventory.ps1`: đọc app, registry, dịch vụ, tác vụ, shortcut. Chỉ đọc, chỉ dùng ký tự ASCII.
- `lib/match.js`: quyết định thứ gì thuộc về app nào, mức "Chắc chắn" hay "Nghi ngờ". Hàm thuần, sửa là phải thêm test.
- `lib/scan.js`: quét và đo dung lượng. Chỉ đọc.
- `lib/clean.js`: nơi **duy nhất** được xoá và khôi phục.
- `lib/uninstall.js`: chạy trình gỡ và chờ xong. `lib/track.js`: cài có theo dõi. `lib/store.js`: cài đặt, lịch sử, sao lưu, bản ghi theo dõi.

## Quy tắc an toàn
- Mọi lệnh xoá đi qua `removeOne` trong `clean.js`, có `safeFile` / `safeKey` kiểm tra ngay trước khi xoá. Không nới các hàm này để một bài thử chạy qua.
- Giao diện chỉ gửi số thứ tự mục đã tick, không gửi đường dẫn cần xoá.
- Mục không chắc thì để "Nghi ngờ" và không tick sẵn. Thư mục đang chứa app khác thì không liệt kê.
- Không sao lưu được registry thì giữ nguyên, không xoá.
- Khi test không đụng app thật của chủ dự án, chỉ dùng app giả trong `test/real/`.

## Test
Kết quả ghi ra `test-out/`, không đưa lên Git.
- `npm test`: luật nhận diện, lớp an toàn, theo dõi. Chạy sau mỗi lần sửa.
- `python tools/preview.py` rồi `python test/preview.py`: bấm thử toàn bộ giao diện trên bản xem thử.
- `python test/real/remove.py` và `track.py`: gỡ thật trên app giả. Chạy trong tab Terminal, từng bài một. Thêm `--pack` để thử bản đóng gói. Bài bị dừng giữa chừng thì dọn bằng `unfake.ps1` (thêm `-Admin` cho phần còn lại).
- `python test/real/guard.py`: chặn tắt máy của bản DEV.
- Các bài Python cần `playwright`.

## Phát hành
1. Nâng `version` trong `package.json` (kèm `package-lock.json`), ghi `release-notes.json` cùng số (nhóm new / improved / fixed, tiếng Việt, viết cho người dùng).
2. Chạy `npm test`, `npm run dist`, rồi `remove.py --pack` và `track.py --pack`. Không đóng gói lại khi bài thử còn chạy.
3. Commit, push. `node tools/notes.js > dist/notes.md`.
4. `gh release create vX.Y.Z` kèm 3 file trong `dist/`: file `.exe`, file `.exe.blockmap`, `latest.yml`. Thiếu `latest.yml` thì nút cập nhật không chạy.
5. Tải lại `latest.yml` từ Release và so mã với file đã thử rồi mới báo là đã phát hành.

## Quy tắc giao diện
- Theo skill `m-skill` nếu có. Nền tối, màu nhấn đỏ `#E5383B`, chữ tiếng Việt ngắn, có "Created by Mondiro".
- Chỉ kiểm tra cập nhật khi người dùng bấm nút. Không có bảng "What's new".
- Danh sách xếp theo cột, chạy ngang. App mới cài có nền đỏ. Nút gỡ nằm dưới danh sách.
- Không dính tới Microsoft Store, không làm tính năng cài lại app.
- Không chạy ngầm. Bản ghi theo dõi tối đa 100 MB và tự xoá khi app đã gỡ.

## Lưu ý
- Repo public: không ghi thông tin cá nhân, mật khẩu, token.
- Chưa thử thật: app cài kiểu `.msi`, bộ cài của app thật, tải và cài bản mới từ nút cập nhật (cần có bản thứ hai).
