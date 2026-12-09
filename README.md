# 🏎️ DRAG RACE BYPASS JUANDA

> **3D Web Racing Game** — Karya **Wijaya Kusuma** (*J Studio*)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white)
![WebGL](https://img.shields.io/badge/WebGL-990000?style=for-the-badge&logo=webgl&logoColor=white)

**Drag Race Bypass Juanda** adalah game balap 3D berbasis browser (*WebGL / Three.js*) yang ringan, responsif di laptop maupun HP, dan dilengkapi model 3D `.glb` mandiri serta efek suara dinamis berbasis Web Audio API.

---

## ✨ Fitur Utama

- **Grafis 3D Real-Time (Three.js + Model `.glb` Mandiri)**
  - Mobil GT 3D dengan cat metalik, strip balap, spoiler, kaca kabin, dan lampu depan/rem menyala (`assets/models/gt-car.glb`).
  - Lingkungan 3D lengkap: pepohonan rindang (`tree-lush.glb`), pohon palem (`tree-palm.glb`), batu (`rock.glb`), koin emas berputar (`coin.glb`), kerb merah-putih, rambu **BYPASS JUANDA**, dan garis start kotak-kotak di awal balapan.
  - Pencahayaan matahari dengan bayangan real-time (`PCFSoftShadowMap`).
- **Audio Dinamis (Web Audio API)**
  - Suara mesin mobil yang berubah mengikuti kecepatan (`KM/H`).
  - Efek suara **Nitro Boost** saat berakselerasi.
  - Efek suara denting koin dan benturan tabrakan realistis.
- **Responsif di Laptop & HP (Multi-Touch)**
  - Menyesuaikan ukuran layar otomatis (desktop, tablet, HP portrait & landscape).
  - Mendukung geser jari (*drag*), tekan-tahan kiri/kanan, serta tombol sentuh **NITRO** secara bersamaan (*multi-touch*).
- **HUD Balap Lengkap**
  - Top HUD: `SCORE`, `TIME`, `LAP`, dan tombol `PAUSE`.
  - Bottom HUD: Indikator `NITRO` interaktif, Speedometer jarum `0–300 KM/H`, dan `POSITION`.

---

## 🎮 Cara Bermain

| Perangkat | Aksi | Kontrol |
| :--- | :--- | :--- |
| **Laptop / PC** | Belok Kiri / Kanan | `←` `→` atau `A` `D` |
| **Laptop / PC** | Aktifkan Nitro | Tahan `SPACE` |
| **Laptop / PC** | Pause / Resume | `P` atau `Esc` |
| **HP / Layar Sentuh** | Belok Kiri / Kanan | Geser jari (*drag*) atau tahan sisi kiri/kanan jalan |
| **HP / Layar Sentuh** | Aktifkan Nitro | Tekan & tahan tombol **NITRO** di kiri bawah |

---

## 📁 Struktur Project

```text
├── .github/workflows/
│   └── deploy.yml          # Workflow GitHub Actions untuk deploy ke GitHub Pages
├── assets/models/
│   ├── coin.glb            # Model 3D koin emas
│   ├── gt-car.glb          # Model 3D mobil GT
│   ├── rock.glb            # Model 3D batu
│   ├── tree-lush.glb       # Model 3D pohon rindang
│   └── tree-palm.glb       # Model 3D pohon palem
├── scripts/
│   └── generate_glb.py     # Script pembangun aset 3D .glb
├── index.html              # Halaman utama game
├── style.css               # Styling HUD & layout responsif
├── game.js                 # Engine 3D, fisika, kontrol sentuh & audio
└── README.md               # Dokumentasi project
```

---

## 🚀 Menjalankan Secara Lokal

Karena game memuat aset `.glb` melalui `GLTFLoader`, jalankan menggunakan server lokal:

```bash
python -m http.server 4173
```

Lalu buka di browser:

```text
http://127.0.0.1:4173/
```

---

## 🌐 Deploy Online dengan GitHub Pages

Repository ini sudah dilengkapi workflow `.github/workflows/deploy.yml`.

1. Push repository ini ke GitHub (branch `main` atau `master`).
2. Buka **Settings → Pages** di repository GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap kali melakukan `git push`, GitHub Actions akan otomatis mempublikasikan game ke URL GitHub Pages Anda.

---

## 👤 Pemilik & Pengembang

**Wijaya Kusuma** — *J Studio*  
© 2026 Wijaya Kusuma. All rights reserved.
