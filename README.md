# Pendaki Terakhir

Misteri Gunung Prau adalah game pendakian 3D berbasis WebGL. Pilih Patak Banteng, Dieng, atau Wates. Mode Cerita mengikuti pencarian Nisa, sedangkan mode Klasik berfokus pada pendakian.

## Mainkan secara lokal

Buka **Pendaki Terakhir.html** di Chrome atau Edge. Game solo bisa dimainkan luring. Di HP, gunakan tampilan landscape dan kontrol sentuh.

- WASD untuk bergerak, Shift untuk lari, dan Space untuk lompat.
- Ctrl untuk mengunci atau melepas kamera. Esc membuka jeda.
- Untuk mabar Wi-Fi, jalankan **Mulai Mabar.cmd** di Windows atau `node host.cjs` di komputer tuan rumah. Lihat [panduan bermain](BACA%20DULU.txt) untuk langkah lengkap.

## Bangun dari sumber

```sh
cd sumber
npm ci
npm run build
```

Hasil build ada di `outputs/Pendaki Terakhir.html`. Untuk memperbarui salinan di akar repo, salin hasil tersebut ke atas **Pendaki Terakhir.html** di akar. Versi Node.js modern diperlukan untuk build dan server mabar.

Aset game ada di `sumber/assets`. Lihat [panduan tekstur](Panduan%20Tekstur.md) untuk detail material.
