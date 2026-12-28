# Tarik Tali Ilmu

Kuiz tarik tali untuk dua pasukan pada satu skrin. Laman statik (GitHub Pages) dengan database Google Sheets melalui Apps Script.

- `index.html`: permainan
- `guru.html`: panel guru (markah, soalan, muat naik fail)
- `js/config.js`: URL database
- `alat/proses_gambar.py`: menukar gambar skrin hijau kepada sprite dalam `assets/`

Lihat [PANDUAN-PEMASANGAN.md](PANDUAN-PEMASANGAN.md).

## Pentas 3D

- `js/pentas3d.js`: dunia Three.js (cahaya, bayang, air, kabut, pasca proses). Watak masih dilukis oleh `js/arena.js`.
- `alat/blender_pentas.py`: membina `assets/3d/` dengan Blender (pokok fraktal, batu, lampu, tekstur PBR).
- `alat/three.entry.js`: senarai modul untuk membina semula `vendor/three.tarik.min.js`.
