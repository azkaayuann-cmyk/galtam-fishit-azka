# GALATAMA AZKA

Dashboard turnamen Fish It dengan leaderboard 20 peserta, podium, timer, lookup profil Roblox, auto OCR chat dari layar yang dibagikan, dan overlay OBS/TikTok Live Studio.

## Jalankan lokal
1. Install Node.js 18 atau lebih baru.
2. Buka folder project di terminal.
3. Jalankan `npm install` lalu `npm start`.
4. Buka `http://localhost:3000`.
5. Overlay: `http://localhost:3000/overlay`.

## Deploy ke Render
1. Upload seluruh isi folder ini ke repository GitHub baru.
2. Di Render pilih **New → Blueprint**, hubungkan repository tersebut.
3. Render membaca `render.yaml`; tunggu deploy selesai.
4. Dashboard memakai URL utama, overlay memakai `https://NAMA-APP.onrender.com/overlay`.

## Auto chat OCR
- Buka dashboard melalui HTTPS (localhost juga didukung).
- Daftarkan peserta memakai **Roblox username** yang tampil di awal baris chat, bukan display name. Tombol Cek Profil mengisi display name/avatar dari Roblox jika API tersedia.
- Klik Bagikan Layar dan pilih jendela Roblox yang memperlihatkan chat. Browser akan meminta izin screen share.
- OCR memproses teks di browser. Baris dengan pola `username obtained a ...` dikenali. Default poin: Forgotten +10, Secret +2, Mythic +1, Frostborn +1. Bonus manual Mutasi/Shiny/Big masing-masing +1.
- Browser harus tetap terbuka selama scanner berjalan. Scanner hanya membaca teks yang terlihat dan terbaca pada layar yang dibagikan. Teks kecil, tertutup, bergerak cepat, atau bahasa/format chat berbeda bisa tidak terbaca.

## Catatan deploy
- Server menyimpan state ke `data.json`. Pada Render Free, filesystem dapat bersifat sementara dan data bisa hilang saat instance restart/redeploy. Untuk turnamen penting, gunakan persistent disk Render atau tambahkan database eksternal.
- Semua pengunjung dashboard dapat mengubah data; gunakan URL dashboard secara privat. Overlay bersifat read-only.
- Overlay transparan di browser source. Set ukuran Browser Source 1920×1080 dan aktifkan refresh browser bila diperlukan.
