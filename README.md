# Cutloom

A local montage editor built with React and Remotion. Select highlights with on-device visual clustering, adjust cuts on a timeline and export an H.264 MP4. An optional vision endpoint can pick and order shots from a text brief. The editor interface is in Indonesian.

**Quick start** — Install Node.js 24, run `npm ci` and `npm start`, then open [Cutloom locally](http://127.0.0.1:4317). On Windows, extract the entire archive and double-click `Start-Windows.bat`. Try the included Afterglow project before importing your own media.

![The Cutloom editor with four animated demo clips, preview and timeline](docs/editor.png)

## Mulai di Windows

1. Instal [Node.js 24](https://nodejs.org/). Gunakan komputer Windows x64 dengan Chrome atau Edge.
2. Ekstrak semua isi ZIP ke folder yang bisa ditulis, misalnya `C:\Projects\cutloom`. Klik dua kali **Start-Windows.bat**. Saat pertama kali dijalankan, skrip menginstal dependensi dengan `npm ci`.
3. Biarkan terminal terbuka. Jika browser belum muncul, buka [http://127.0.0.1:4317](http://127.0.0.1:4317). Gunakan alamat IP tersebut persis.
4. Tekan Play untuk mencoba empat klip demo dan musik Afterglow. Saat pertama kali mengekspor, Remotion bisa mengunduh browser render. Siapkan internet untuk tahap ini.
5. Tekan Ctrl+C di terminal untuk menghentikan server setelah selesai. Proyek hanya tersimpan di memori tab. Ekspor hasil sebelum memuat ulang atau menutup tab.

### Jalankan lewat terminal

Buka terminal di folder yang berisi `package.json`. Perintah ini juga berlaku di Linux.

```sh
npm ci
npm start
```

## Buat montase pertama

1. Klik **Impor video** atau seret MP4/WebM ke editor. Impor pertama mengganti demo. Impor berikutnya menambah video. Klik thumbnail media untuk memakai video yang sama lagi.
2. Pilih rasio dan transisi. **Fade blur** mencampur dua gambar sambil memburamkan keduanya. **Dissolve** mencampur tanpa blur. **Cut** berpindah langsung.
3. Pilih **Santai** (5 detik), **Normal** (3 detik), atau **Cepat** (1,5 detik). Klik **Susun otomatis** untuk membangun ulang timeline dari seluruh media. **Urungkan** mengembalikan susunan klip sebelumnya.
4. Pilih klip di timeline. Gunakan **Mulai** dan **Durasi** untuk memangkasnya. Tombol panah memindahkan klip. Tombol tempat sampah menghapusnya dari timeline. Klik penggaris waktu untuk berpindah posisi.
5. Aktifkan atau matikan **Audio video**. Tambahkan satu lagu MP3/WAV dan atur volumenya. Musik dimulai pada detik nol dan berhenti saat lagu atau video berakhir, mana yang lebih dahulu.
6. Tekan **Ekspor MP4**. Biarkan tab dan terminal terbuka selama proses. File hasil masuk ke unduhan browser.

## Cara kerja Auto Cut

Browser membaca hingga 60 frame per video dengan laju sampel maksimum sekitar dua frame per detik. Setiap sampel menghasilkan 36 nilai warna dari kisi 4 × 3. Algoritma k-means mengelompokkan sampel yang mirip dalam tiap video. Pemilihan cuplikan mempertimbangkan kontras, tingkat terang, serta perubahan warna antarframe sebagai perkiraan gerak. Tempo menentukan durasi dan bobot gerakan. Mode lokal mempertahankan urutan sumber dan waktu. Satu video menghasilkan paling banyak empat cuplikan otomatis.

Mode lokal bisa melewatkan kejadian singkat dan tidak memahami dialog. Tempo merupakan pilihan durasi, tanpa deteksi ketukan musik. Untuk video panjang, pilih potongan dengan slider atau potong dahulu agar sampling lebih rapat.

### Arahan teks dengan model vision opsional

Auto Cut lokal berfungsi tanpa API key. Untuk menyaring atau mengurutkan cuplikan lewat instruksi teks, gunakan layanan yang menerima gambar JPEG data URL melalui format Chat Completions.

1. Salin `.env.example` menjadi `.env`. Isi `VISION_URL` dengan URL endpoint lengkap, `VISION_MODEL` dengan ID model vision, dan `VISION_KEY` hanya jika layanan memerlukannya. Gunakan layanan tepercaya. Simpan kunci di server lokal dan jangan unggah file tersebut.
2. Mulai ulang aplikasi. Kolom arahan akan muncul di bagian **Auto Cut**.
3. Coba “Buka dengan laut, lanjutkan ke kota, tutup dengan jalan saat matahari terbenam.” Saat arahan diisi dan **Susun otomatis** ditekan, aplikasi mengirim teks dan satu thumbnail JPEG per kandidat ke host yang ditampilkan. Gunakan hanya materi yang boleh dibagikan ke penyedia tersebut. Biaya layanan mungkin berlaku.
4. Model dapat memilih dan mengurutkan kandidat melalui JSON seperti `{"order":[1,0]}`. Editor memvalidasi indeks sebelum mengubah timeline. Kosongkan kolom untuk memakai mode lokal lagi.

## Batas versi 0.1

| Aspek | Batas |
| --- | --- |
| Media | Maksimal 24 video, 512 MB per file, 60 menit per sumber. MP4 H.264 paling disarankan. Dukungan WebM bergantung pada codec. |
| Timeline | 48 klip manual, 24 klip otomatis, maksimal 3 menit per ekspor. Satu ekspor pada satu waktu. |
| Gambar | 16:9 pada 1280 × 720, 9:16 pada 720 × 1280, 1:1 pada 1080 × 1080. Seluruhnya 30 fps dengan pemotongan tengah. |
| Status proyek | Isi tab bersifat sementara. Belum ada penyimpanan dan pembukaan kembali proyek. |
| Pengujian | Instalasi bersih, build, antarmuka Chromium dan ekspor horizontal serta vertikal diuji di Linux. Launcher Windows belum dijalankan di Windows. Integrasi vision diuji dengan server simulasi. |

## Pemecahan masalah

- **Port terpakai** — Salin `.env.example` ke `.env`, ubah `PORT` menjadi misalnya `4318`, lalu buka alamat yang ditampilkan terminal.
- **Video gagal dibaca** — Coba MP4 dengan video H.264 dan audio AAC. Pastikan ukuran per file di bawah batas.
- **Unduhan browser render gagal** — Jalankan `npx remotion browser ensure` saat terhubung ke internet, lalu ulangi ekspor.
- **Instalasi bermasalah** — Pastikan `node -v` menunjukkan Node.js 24. Jalankan kembali `npm ci`, kemudian `npm start`.

## Development

- `npm run check` checks formatting, runs the Node tests, and builds the browser client.
- `npm run studio` opens the bundled demo composition. The editor constructs the timeline dynamically from clip data. Edit individual imported clips in Cutloom. Studio opens the default demo, independently of the editor tab.
- `src/engine.mjs` implements sampling features, clustering, frame windows and transition math. The player and the renderer share `src/Composition.jsx`.
- `server.mjs` serves the local app, relays optional vision requests and exports using Remotion. During export, the browser copies the selected media to a temporary directory on the same computer. The server removes job files after the download. Allow enough disk space for temporary copies. This development app is intended for one trusted user on a local machine. Do not expose it as a public server.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the test workflow.

## License

Original Cutloom code and demo media are provided under the [MIT license](LICENSE). Third-party packages and fonts retain their respective licenses. Remotion has [separate license terms](https://www.remotion.dev/docs/license). Review them for your use case. The optional `REMOTION_LICENSE_KEY` setting is forwarded to the renderer.
