# OMEGA FAMILY

Website komunitas Marga OMEGA FAMILY dengan seleksi anggota, nickname generator, peraturan GC, struktur pengurus, dan Owner Panel.

## Deploy

Project ditujukan untuk Vercel. Import folder project ke Vercel dan deploy. Endpoint seleksi berada di `api/cek-akun.js`; login Owner dan unduhan ZIP berada di `api/panel.js` dan `api/download-project.js`.

## Fitur pada build ini

- Halaman utama menekankan OMEGA FAMILY sebagai marga virtual.
- Nickname Generator menyediakan hanya `Namamu [𝐌𝐄𝐆𝐀]` dan `Namamu 𝐎𝐄'`; Bio menyediakan hanya dua format resmi.
- Seleksi tetap menerima akhiran `[𝐌𝐄𝐆𝐀]`, `𝐎𝐄'`, dan `𝐌𝐄𝐆𝐀` (termasuk tulisan MEGA biasa).
- Bagian Peraturan di GC menampilkan peraturan utama dan identitas anggota.
- Struktur utama: Founder di kiri, Rianz / Owner di tengah, Co-Owner di kanan. Founder dan Co-Owner dapat ditampilkan atau disembunyikan.
- Foto profil diunggah dari perangkat. Profil Founder, Owner, Co-Owner, dan Admin dapat memiliki tautan Cek Akun TikTok.
- Pengurus/Admin ditampilkan dalam satu baris horizontal yang dapat digeser.
- Owner Panel dapat mengatur status akses Gen 1 dan Gen 2 secara terpisah. Default: Gen 1 terkunci, Gen 2 terbuka.
- Owner Panel menyediakan Admin Management, Data Member Masuk, dan unduh source ZIP.

## Batasan penyimpanan yang wajib diketahui

- Pengaturan Founder/Co-Owner, foto, Admin/Pengurus, akses Gen, dan catatan member pada build ini masih menggunakan `localStorage` browser. Perubahan hanya terlihat pada browser/perangkat yang sama dan tidak tersinkron otomatis ke pengunjung lain. Ini belum merupakan database online bersama.
- Login Owner tetap diperiksa di server. PIN Owner belum dapat diganti secara permanen melalui panel karena belum tersedia penyimpanan backend persisten untuk kredensial. PIN dan secret sesi preview masih berada di `api/panel.js`; sebelum publikasi luas, kredensial dan secret wajib diganti serta dikelola dengan penyimpanan server yang aman.
- Form Admin Management mengelola data tampilan; autentikasi login Admin belum diaktifkan.
- Pemeriksaan kelulusan dan pencatatan member masih dilakukan di browser setelah data profil diambil dari API. Untuk produksi, validasi dan pencatatan harus dipindahkan ke server serta database online agar tidak dapat dipalsukan dan dapat dibagikan lintas perangkat.

## API seleksi

`POST /api/cek-akun` menerima `{ "username": "tiktok_username" }` dan mengambil profil melalui API Jerexd yang ditentukan di server.
