/* Watak, tali dan pergerakan (Canvas 2D) */
(() => {
  const S = window.SPRITE, FW = S.fw, FH = S.fh;
  const GAYA = {
    lelaki: {
      kepala: [['kopiah', 'Kopiah'], ['songkok', 'Songkok'], ['cap', 'Cap']],
      baju: [['b_melayu', 'Baju Melayu'], ['b_kurta', 'Kurta'], ['b_sukan', 'Baju sukan']]
    },
    perempuan: {
      kepala: [['bawal', 'Tudung bawal'], ['sarung', 'Tudung sarung'], ['khimar', 'Khimar labuh']],
      baju: [['g_kurung', 'Baju kurung'], ['g_jubah', 'Jubah'], ['g_sukan', 'Baju sukan']]
    }
  };
  // [nama, hue, saturasi x, cerah x, warna butang]
  const WARNA = {
    biru: ['Biru', 212, 1, 1, '#3b78c2'], maroon: ['Maroon', 350, 1.25, .95, '#a32a45'], hijau: ['Hijau', 152, 1, .9, '#2c8a62'],
    ungu: ['Ungu', 282, .9, 1, '#8a4fa3'], jingga: ['Jingga', 24, 1.15, 1.2, '#dd7a35'], firus: ['Firus', 184, 1, 1, '#2f9aa3'],
    // pastel: warna butang digunakan terus sebagai warna kain
    merahjambu: ['Merah jambu pastel', 0, 0, 0, '#f6bfd0'], pic: ['Pic pastel', 0, 0, 0, '#fbcfae'], kuning: ['Kuning pastel', 0, 0, 0, '#f7e6a1'],
    pudina: ['Hijau pudina pastel', 0, 0, 0, '#b5e3c8'], langit: ['Biru langit pastel', 0, 0, 0, '#b3d9f2'], lavender: ['Lavender pastel', 0, 0, 0, '#d3c3ee']
  };
  const BOLEH_WARNA = { cap: 'biru', bawal: 'ungu', sarung: 'ungu', khimar: 'ungu' };      // penutup kepala yang boleh ditukar warna + warna asal
  const warnaKepala = p => !BOLEH_WARNA[p.kepala] ? undefined : WARNA[p.warnaKepala] ? p.warnaKepala : BOLEH_WARNA[p.kepala];
  const rgb = w => [1, 3, 5].map(i => parseInt(WARNA[w][4].slice(i, i + 2), 16));
  const TERANG = { b_melayu: .77, b_kurta: .72, b_sukan: .77, g_sukan: .75, g_jubah: .6, g_kurung: .54 };   // kecerahan kain asal
  const gambar = {}, tukar = {};
  const muat = Promise.all([...Object.keys(S.body), ...Object.keys(S.head), ...Object.keys(S.kain).map(n => 'kain_' + n), 'tangan'].map(async n => {
    const i = new Image(); i.src = `assets/${n}.webp?v=10`; await i.decode(); gambar[n] = i;
  }));

  function cache(k, bina) {
    if (tukar[k]) { const c = tukar[k]; delete tukar[k]; return (tukar[k] = c); }
    const lama = Object.keys(tukar); if (lama.length > 19) delete tukar[lama[0]];   // had memori
    const c = bina(); if (!c.getContext) return (tukar[k] = c);
    const licin = document.createElement('canvas'); licin.width = c.width; licin.height = c.height; licin.getContext('2d').drawImage(c, 0, 0);   // salinan untuk kad grafik: lebih laju dilukis
    return (tukar[k] = licin);
  }
  // Warna cap atau tudung; muka, rambut dan garis luar tidak berubah. nama = helaian gambar
  function kainKepala(nama, warna, cap) {
    if (warna === (cap ? 'biru' : 'ungu')) return gambar[nama];
    return cache(nama + warna, () => {
      const im = gambar[nama], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      try {
        const d = x.getImageData(0, 0, c.width, c.height), p = d.data, W = rgb(warna), [h1, h2, asas] = cap ? [200, 262, .72] : [240, 312, .76];
        for (let i = 0; i < p.length; i += 4) {
          if (!p[i + 3]) continue;
          const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, g, b), q = mx - Math.min(r, g, b);
          if (mx < .06 || q / mx < .15) continue;
          let hu = mx === r ? ((g - b) / q) % 6 : mx === g ? (b - r) / q + 2 : (r - g) / q + 4; hu = (hu * 60 + 360) % 360;
          if (hu < h1 || hu > h2) continue;
          const m = Math.min(1, (q / mx - .15) / .15), k = Math.min(1.12, mx / asas);
          for (let j = 0; j < 3; j++) p[i + j] += (Math.min(255, W[j] * k) - p[i + j]) * m;
        }
        x.putImageData(d, 0, 0);
      } catch { return im; }
      return c;
    });
  }

  // Tukar warna kain sahaja; kulit, kasut, seluar gelap dan garis luar tidak berubah
  function badan(nama, warna) {
    return cache(nama + warna, () => {
    const im = gambar[nama], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    try {
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data, [, H, SX, VX] = WARNA[warna] || WARNA.biru, pastel = WARNA[warna] && !SX && rgb(warna);
      const vmin = nama === 'b_kurta' ? .4 : .2, lembut = nama === 'b_kurta' ? .05 : .1;
      for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), q = mx - mn;
        if (mx < vmin || q / mx < .28) continue;
        let hu = mx === r ? ((g - b) / q) % 6 : mx === g ? (b - r) / q + 2 : (r - g) / q + 4; hu = (hu * 60 + 360) % 360;
        if (hu < 195 || hu > 320) continue;
        if (pastel) {
          const m = nama === 'b_melayu' ? had((mx - .4) / .06, 0, 1) : Math.min(1, (mx - vmin) / lembut), k = Math.min(1.05, (mx / TERANG[nama]) ** .7);
          for (let j = 0; j < 3; j++) p[i + j] += (Math.min(255, pastel[j] * k) - p[i + j]) * m;
          continue;
        }
        const s = Math.min(1, q / mx * SX), v = Math.min(1, mx * VX), m = Math.min(1, (mx - vmin) / lembut);
        const f = n => { const t = (n + H / 60) % 6; return v - v * s * Math.max(0, Math.min(t, 4 - t, 1)); };
        p[i] += (f(5) * 255 - p[i]) * m; p[i + 1] += (f(3) * 255 - p[i + 1]) * m; p[i + 2] += (f(1) * 255 - p[i + 2]) * m;
      }
      x.putImageData(d, 0, 0);
    } catch { /* dibuka terus dari fail: kekalkan warna asal */ }
    return c;
    });
  }

  // Lukis seorang watak; (0,0) ialah titik di lantai di bawah badan, menghadap kanan.
  // Kepala berpusing pada pangkal leher, yang terletak tepat di kolar baju bagi setiap pose.
  function lukis(x, p, pose, muka, tunduk = 0) {
    const B = badan(p.baju, p.warna), wk = warnaKepala(p), H = wk ? kainKepala(p.kepala, wk, p.kepala === 'cap') : gambar[p.kepala], m = S.head[p.kepala], [nx, ny] = m.leher, [lx, ly] = S.body[p.baju][pose].leher;
    const b = () => x.drawImage(B, (pose % 3) * FW * 2, (pose / 3 | 0) * FH * 2, FW * 2, FH * 2, -FW / 2, -FH, FW, FH);
    const h = () => x.drawImage(H, muka * m.w, 0, m.w, m.h, -nx / 2, -ny / 2, m.w / 2, m.h / 2);
    if (p.baju[0] === 'g') {
      // badan -> kain tudung (dibentuk ikut bahu) -> muka; muka condong dari garis dagu supaya lipatan kain bersambung
      const k = S.kain[p.kepala];
      b(); x.save(); x.translate(lx - FW / 2, ly - FH);
      x.drawImage(kainKepala('kain_' + p.kepala, wk), pose * k.w, k.baris[p.baju] * k.h, k.w, k.h - 3, -k.leher[0] / 2, -k.leher[1] / 2, k.w / 2, (k.h - 3) / 2);
      const dagu = (m.ay - ny) / 2; x.translate(0, dagu); x.transform(1, 0, -tunduk, 1, 0, 0); x.translate(0, -dagu); h(); x.restore();
    } else {
      // kepala + leher -> badan (kolar menutup leher) -> kepala tanpa leher (dagu di hadapan bahu)
      const dagu = ny - 21, putar = () => { x.save(); x.translate(lx - FW / 2, ly - FH); x.rotate(tunduk); };
      putar(); h(); x.restore(); b();
      putar(); x.beginPath();
      [[-9, -260], [m.w + 9, -260], [m.w + 9, dagu + 4], [nx + 22, dagu + 4], [nx - 4, dagu - 9], [nx - 27, dagu - 27], [nx - 42, dagu - 22], [-9, dagu - 22]]
        .forEach(([a, c], i) => x[i ? 'lineTo' : 'moveTo']((a - nx) / 2, (c - ny) / 2));
      x.closePath(); x.clip(); h(); x.restore();
    }
  }
  // Buku lima dilukis semula di atas tali supaya tali kelihatan digenggam
  const BARIS = Object.keys(S.tangan);
  function genggam(x, p, pose) {
    S.tangan[p.baju][pose].forEach(([hx, hy], j) => x.drawImage(gambar.tangan, (pose * 2 + j) * 104, BARIS.indexOf(p.baju) * 104, 104, 104, hx - FW / 2 - 26, hy - FH - 26, 52, 52));
  }
  const TUNDUK = [0, -.03, -.1, .1, 0, .1];            // kepala bagi setiap pose; positif = tunduk ke hadapan

  function potret(canvas, p) {
    const w = canvas.clientWidth || 120, hh = canvas.clientHeight || 170, d = Math.min(4, Math.max(2, devicePixelRatio || 1));
    canvas.width = w * d; canvas.height = hh * d;
    const x = canvas.getContext('2d'), s = Math.min(canvas.height / 402, canvas.width / 215); x.imageSmoothingQuality = 'high';
    x.translate(canvas.width / 2, canvas.height - 5 * s); x.scale(s, s); lukis(x, p, 0, 0); genggam(x, p, 0);
  }

  const LEBAR = 1550, TINGGI = 440, LANTAI = 398, TALI = LANTAI - 200, GARIS = 130;
  const KEADAAN = new WeakMap();                     // keadaan animasi setiap pemain; tidak pernah disimpan bersama tetapan
  const perlahan = matchMedia('(prefers-reduced-motion: reduce)');
  const licin = t => t * t * (3 - 2 * t), had = (v, a, b) => Math.max(a, Math.min(b, v));

  const baca3 = (k, lain) => { try { return localStorage.getItem(k) ?? lain; } catch { return lain; } }, simpan3 = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storan disekat */ } };
  /** Benar jika ada kad grafik sebenar; WebGL perisian terlalu perlahan untuk pentas 3D */
  function kadGrafik() {
    try {
      const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false;
      const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext();
      return !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(n);
    } catch { return false; }
  }

  class Arena {
    constructor(canvas) {
      this.c = canvas; this.x = canvas.getContext('2d'); this.pasukan = { kiri: [], kanan: [] };
      this.reset(); this.lama = performance.now();
      new ResizeObserver(() => this.saiz()).observe(canvas); this.saiz();
      const gelung = t => { const ms = t - this.lama, dt = Math.min(.05, ms / 1000); this.lama = t; if (this.siap) { this.ukur(ms); this.lukis(t / 1000, dt); } requestAnimationFrame(gelung); };
      muat.then(() => { this.siap = true; });
      requestAnimationFrame(gelung);
    }
    saiz() {
      const d = Math.min(2, devicePixelRatio || 1), W = this.c.clientWidth, H = this.c.clientHeight; this.c.width = W * d; this.c.height = H * d;
      if (!this.p3 || !W || !H) return;
      const s = Math.min(W / LEBAR, H / TINGGI), k = this.k2, p = this.p3.piksel(devicePixelRatio || 1);
      k.width = Math.round(W * p); k.height = Math.round(H * p); this.p3.saiz(W, H, devicePixelRatio || 1, [-W / 2 / s / 100, (LANTAI - TINGGI) / 100, W / 2 / s / 100, (LANTAI - TINGGI + H / s) / 100]);
    }
    /** Pilihan grafik: 'auto', '3' (3D penuh), '1' (3D ringan) atau '2d'. Kembali ke 2D jika peranti tidak mampu. */
    async grafik(pilih) {
      const giliran = this.giliran3 = (this.giliran3 || 0) + 1, auto = pilih === 'auto'; let tahap = +pilih || 0;
      if (auto) { tahap = kadGrafik() ? had(+baca3('tt-tahap3d', matchMedia('(pointer:coarse)').matches ? 2 : 3), 0, 3) : 0; }
      this.auto = auto; this.sampel = [];
      if (!tahap) return this.tutup3();
      try {
        if (!this.asal3) {
          const k = document.createElement('canvas'); k.id = 'pentas'; k.setAttribute('aria-hidden', 'true'); this.c.before(k); this.k2 = document.createElement('canvas');
          this.asal3 = import('./pentas3d.js?v=10').then(m => m.buat(k, tahap, () => { this.asal3 = null; k.remove(); this.tutup3(); })).catch(e => { this.asal3 = null; k.remove(); throw e; });
        }
        const p = await this.asal3; if (giliran !== this.giliran3) return;
        if (p.tahap !== tahap) p.setTahap(tahap); p.suasana(!!this.gelap); this.p3 = p; this.c.parentNode.classList.add('tiga-d'); this.saiz();
      } catch (e) { console.warn('Pentas 3D tidak dapat dibuka:', e); this.tutup3(); }
    }
    tutup3() { this.p3 = null; this.c.parentNode.classList.remove('tiga-d'); this.saiz(); }
    malam(v) { if (this.gelap === v) return; this.gelap = v; this.p3?.suasana(v); }
    /** Mod automatik: turunkan kualiti jika permainan tersekat-sekat */
    ukur(ms) {
      if (!this.auto || !this.p3 || document.hidden || ms > 4000) return;
      const L = this.sampel; L.push(ms);
      if (L.length >= 12 && L.slice(-8).sort((a, b) => a - b)[4] > 150) { simpan3('tt-tahap3d', 0); return this.tutup3(); }   // terlalu perlahan: terus ke 2D
      if (L.length < 70) return;
      const tengah = L.slice(20).sort((a, b) => a - b)[25], t = this.p3.tahap; this.sampel = [];
      if (t > 1 ? tengah > 25 : tengah > 45) { simpan3('tt-tahap3d', t - 1); if (t > 1) { this.p3.setTahap(t - 1); this.saiz(); } else this.tutup3(); }
    }
    set(kiri, kanan) { this.pasukan = { kiri, kanan }; }
    reset() { this.pos = this.laju = this.sasar = 0; this.mod = 'sedia'; this.tarik = null; this.debu = []; this.reben = 0; this.rebenLaju = 0; this.menang = null; }
    mula() { this.mod = 'main'; }
    /** pasukan yang menjawab betul menarik; n = kedudukan -1..1 */
    hela(sisi, n) {
      this.sasar = n * GARIS; this.tarik = { sisi, t: 0 };
      this.rebenLaju += sisi === 'kiri' ? 2.2 : -2.2;
    }
    tamat(sisi) { this.menang = sisi; this.akhir = 0; this.mod = 'tamat'; }

    lukis(t, dt) {
      let x = this.x; const W = this.c.width, H = this.c.height, tenang = perlahan.matches;
      if (!W || !H) return;
      // Spring: laju di awal, berhenti lembut
      this.laju += ((this.sasar - this.pos) * 38 - this.laju * 9) * dt; this.pos += this.laju * dt;
      this.rebenLaju += (-this.reben * 60 - this.rebenLaju * 4) * dt; this.reben += this.rebenLaju * dt;
      if (this.tarik) { this.tarik.t += dt; if (this.tarik.t > 1.15) this.tarik = null; }
      if (this.mod === 'tamat') this.akhir += dt;

      const s = Math.min(W / LEBAR, H / TINGGI), p3 = this.p3, sedia = (y, w, h) => { const k = Math.min(w / LEBAR, h / TINGGI); y.imageSmoothingQuality = 'high'; y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, w, h); y.setTransform(k, 0, 0, k, w / 2, h - TINGGI * k); };
      sedia(x, W, H);
      const atas = x; if (p3) { x = this.k2.getContext('2d'); sedia(x, this.k2.width, this.k2.height); } else this.garisan(x);
      const sudah = this.mod === 'tamat' && this.akhir > .35, senarai = [];
      for (const sisi of ['kiri', 'kanan']) this.pasukan[sisi].forEach((p, i) => senarai.push(this.gerak(t, dt, sisi, p, i, tenang)));
      const jalur = this.laluan(t, senarai, sudah, tenang);
      this.tali(x, t, jalur, sudah, tenang);
      senarai.sort((a, b) => b.i - a.i);
      for (const w of senarai) this.watak(x, w, sudah ? null : jalur);
      if (p3) {
        x = atas; const n = senarai.length ? this.pos / GARIS : 0;
        p3.lukis(t, dt, this.k2, { kaki: senarai.map(w => [w.px / 100, w.lompat / 100]), pandang: tenang ? 0 : n * .9 + Math.sin(t * .17) * .35, angkat: tenang ? 0 : this.mod === 'tamat' ? .25 : 0 });
      } else this.asap(x, dt);
      for (const { sisi, p, i } of senarai) this.nama(x, sisi, p, i);
    }
    letak(sisi, i) { return (sisi === 'kiri' ? -1 : 1) * (188 + i * 178) + this.pos; }

    garisan(x) {
      x.lineCap = 'round';
      for (const [dx, w] of [[-GARIS, '#2ecc71'], [GARIS, '#2ecc71'], [0, 'rgba(255,255,255,.75)']]) {
        x.strokeStyle = w; x.lineWidth = dx ? 7 : 4; x.setLineDash(dx ? [] : [8, 10]);
        x.beginPath(); x.moveTo(dx - 5, LANTAI - 16); x.lineTo(dx + 8, LANTAI + 24); x.stroke();
      }
      x.setLineDash([]);
      for (const dx of [-GARIS, GARIS]) {               // bendera garisan menang
        x.strokeStyle = '#f7f7f2'; x.lineWidth = 6; x.beginPath(); x.moveTo(dx, LANTAI - 14); x.lineTo(dx, LANTAI - 118); x.stroke();
        x.fillStyle = '#1fa35a'; x.beginPath(); x.moveTo(dx, LANTAI - 118); x.lineTo(dx + 40, LANTAI - 103); x.lineTo(dx, LANTAI - 88); x.closePath(); x.fill();
      }
    }
    /** Laluan tali: melalui setiap genggaman tangan, kemudian jatuh ke tanah di hujung */
    laluan(t, senarai, jatuh, tenang) {
      if (jatuh) { const P = []; for (let i = -690; i <= 690; i += 15) P.push([i + this.pos, LANTAI + 6 + Math.sin(i * .018) * 9]); return P; }
      const K = [[this.pos, TALI]];
      for (const w of senarai) if (w.tangan) K.push(...w.tangan, ...w.pinggang);
      K.sort((a, b) => a[0] - b[0]);
      for (let n = K.length - 1; n > 0; n--) if (K[n][0] - K[n - 1][0] < 6) K.splice(n, 1);      // elak lekuk tajam apabila dua titik terlalu rapat
      for (const a of [-1, 1]) {                         // ekor tali di belakang pemain terakhir
        const h = a < 0 ? K[0] : K[K.length - 1], ekor = [[h[0] + a * 62, h[1] + 4], [h[0] + a * 100, h[1] + 48], [h[0] + a * 126, LANTAI - 60], [h[0] + a * 150, LANTAI + 6]];
        a < 0 ? K.unshift(...ekor.reverse()) : K.push(...ekor);
      }
      const P = [], tegang = this.tarik ? 1 : .35;
      for (let n = 0; n < K.length - 1; n++) {            // lengkung licin yang tepat melalui setiap titik
        const b = K[n], c = K[n + 1], a = K[n - 1] || b, d = K[n + 2] || c, L = c[0] - b[0], m = Math.max(2, Math.ceil(L / 9));
        const s1 = c[0] - a[0] > 1 ? (c[1] - a[1]) / (c[0] - a[0]) : 0, s2 = d[0] - b[0] > 1 ? (d[1] - b[1]) / (d[0] - b[0]) : 0;
        for (let j = 0; j < m; j++) {
          const u = j / m, v = u * u, q = v * u, gegar = tenang || L < 70 ? 0 : Math.sin(u * Math.PI) * Math.sin(t * 40 + u * 9) * tegang * 2;
          P.push([b[0] + L * u, (2 * q - 3 * v + 1) * b[1] + (q - 2 * v + u) * s1 * L + (3 * v - 2 * q) * c[1] + (q - v) * s2 * L + gegar]);
        }
      }
      P.push(K[K.length - 1]); return P;
    }
    /** Tali berpintal: garis luar, badan tali, lilitan serong dan kilauan atas */
    utas(x, P) {
      const jejak = dy => { x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a, b + dy) : x.moveTo(a, b + dy)); };
      x.lineJoin = 'round'; x.lineCap = 'round';
      x.strokeStyle = '#3a2614'; x.lineWidth = 16; jejak(0); x.stroke();
      x.strokeStyle = '#a87842'; x.lineWidth = 12; jejak(0); x.stroke();
      x.strokeStyle = '#cfa066'; x.lineWidth = 5.5; jejak(-2); x.stroke();
      x.strokeStyle = '#6b4622'; x.lineWidth = 2.1; x.beginPath();
      let baki = 0;
      for (let i = 1; i < P.length; i++) {
        const [a, b] = P[i - 1], dx = P[i][0] - a, dy = P[i][1] - b, L = Math.hypot(dx, dy) || 1, u = dx / L, v = dy / L;
        for (; baki < L; baki += 9) { const cx = a + u * baki, cy = b + v * baki; x.moveTo(cx - u * 4.5 - v * 5.6, cy - v * 4.5 + u * 5.6); x.quadraticCurveTo(cx - u * .5, cy - v * .5, cx + u * 4.5 + v * 5.6, cy + v * 4.5 - u * 5.6); }
        baki -= L;
      }
      x.stroke();
    }
    tali(x, t, P, jatuh, tenang) {
      this.utas(x, P);
      const y0 = jatuh ? LANTAI + 6 : TALI;
      // Reben di tengah tali
      x.save(); x.translate(this.pos, y0); x.strokeStyle = '#5c0e0e'; x.lineWidth = 2.5; x.fillStyle = '#e02424';
      for (const a of [-.13, .13]) {
        x.save(); x.rotate(jatuh ? a * 6 : this.reben + a + (tenang ? 0 : Math.sin(t * 2.3 + a * 9) * .05));
        x.beginPath(); x.moveTo(-6, 0); x.quadraticCurveTo(-14, 45, -11, 88); x.lineTo(0, 78); x.lineTo(11, 88); x.quadraticCurveTo(8, 45, 6, 0); x.closePath(); x.fill(); x.stroke(); x.restore();
      }
      x.beginPath(); x.roundRect(-10, -11, 20, 22, 7); x.fill(); x.stroke(); x.restore();
    }
    /** Kira pose, kecondongan dan kedudukan tangan seorang pemain */
    gerak(t, dt, sisi, p, i, tenang) {
      const fasa = i * 1.7 + (sisi === 'kiri' ? 0 : .9), arah = sisi === 'kiri' ? 1 : -1;
      let pose = 0, muka = 0, condong = 0, regang = 1, lompat = 0, geserX = 0, kepala = 0;
      const nafas = tenang ? 0 : Math.sin(t * 2.4 + fasa);
      if (this.mod === 'sedia') { regang = 1 + nafas * .006; kepala = nafas * .015; }
      else if (this.mod === 'main') {
        pose = 1; muka = Math.sin(t * .9 + fasa * 1.3) > .35 ? 1 : 0;
        const hayun = tenang ? 0 : Math.sin(t * 3.1 + fasa * .45);
        condong = hayun * .022; regang = 1 + nafas * .006; kepala = -hayun * .035;
        if (this.tarik) {
          const u = this.tarik.t - i * .05, aku = this.tarik.sisi === sisi;
          muka = 1;
          if (aku) {
            // tunduk sedikit untuk ambil tenaga -> hela ke belakang -> kembali
            if (u < .13) { condong -= .05 * licin(had(u / .13, 0, 1)); regang -= .025 * had(u / .13, 0, 1); }
            else if (u < .92) {
              pose = 2; const a = had((u - .13) / .22, 0, 1), b = had((u - .7) / .22, 0, 1);
              condong += .06 * (Math.sin(a * Math.PI) * .7 + licin(a) * (1 - licin(b)));
              if (!tenang) geserX = Math.sin(t * 46 + fasa) * 1.1 * (1 - b);
              if (u > .15 && u - .017 <= .15) this.tiup(this.letak(sisi, i) - arah * 40, arah);
            }
          } else if (u > .1 && u < .8) {
            const a = had((u - .1) / .7, 0, 1); condong -= Math.sin(a * Math.PI) * .2; kepala -= Math.sin(a * Math.PI) * .06;   // terseret ke hadapan, tangan masih menggenggam
            if (!tenang) lompat = Math.abs(Math.sin(a * Math.PI * 3)) * 5;
            if (u - .017 <= .1) this.tiup(this.letak(sisi, i) + arah * 60, -arah);
          }
        }
      } else {
        const u = this.akhir - i * .09;
        if (!this.menang) { muka = 2; regang = 1 + nafas * .008; }
        else if (u < .25) { pose = this.menang === sisi ? 2 : 3; muka = 1; }
        else if (this.menang === sisi) {
          muka = 2;
          const k = ((u - .25) * 1.45 + i * .12) % 1;
          if (tenang) pose = 4;
          else if (k < .74) { pose = 4; const v = k / .74; lompat = Math.sin(v * Math.PI) * 33; condong = Math.sin(v * Math.PI * 2) * .03; }
          else { pose = 0; const v = (k - .74) / .26; regang = 1 - Math.sin(v * Math.PI) * .07; }
        } else { pose = 5; muka = 3; const v = had((u - .25) / .3, 0, 1); regang = 1 - Math.sin(v * Math.PI) * .09 + nafas * .008; kepala = tenang ? 0 : Math.sin(t * 1.3 + fasa) * .05; }
      }
      // Pertukaran pose: badan baharu bermula dengan leher di tempat pose lama, kemudian bergerak licin ke bentuk asalnya
      const st = KEADAAN.get(p) || { condong: 0, kepala: 0, lompat: 0, regang: 1, pose }; KEADAAN.set(p, st);
      if (st.pose !== pose) {
        const titik = n => { const [a, b] = S.body[p.baju][n].leher; return [a - FW / 2, b - FH]; }, [ax, ay] = titik(st.pose), [bx, by] = titik(pose);
        if (!tenang) {
          const r = had(st.regang * ay / by, .8, 1.22);
          st.condong = had((ax + st.condong * ay * st.regang - bx) / (by * r), condong - .32, condong + .32); st.regang = r;
        }
        st.pose = pose;
      }
      const ikut = (n, sasar, laju) => { st[n] += (sasar - st[n]) * (1 - Math.exp(-dt * laju)); };
      ikut('condong', condong, 15); ikut('regang', regang, 17); ikut('kepala', kepala + TUNDUK[pose] + condong * .5, 13); ikut('lompat', lompat, 45);

      const px = this.letak(sisi, i), w = { sisi, p, i, px, geserX, arah, pose, muka, condong: st.condong, regang: st.regang, lompat: st.lompat, kepala: st.kepala };
      const lebar = 1 + (1 - w.regang) * .5;
      const dunia = ([hx, hy]) => { const b = (hy - FH) * w.regang; return [px + geserX + arah * ((hx - FW / 2) * lebar + w.condong * b), LANTAI - w.lompat + b]; };
      const T2 = S.tangan[p.baju][pose];
      if (T2) {
        w.tangan = T2.map(dunia); const [hx, hy] = T2[0];
        // Tali dikepit: dari genggaman belakang turun ke bawah lengan, rapat di pinggang, keluar di belakang badan
        w.pinggang = pose ? [[hx - 32, hy + 9], [hx - 62, hy + 13], [hx - 94, hy + 9]].map(dunia) : [];
        w.lengan = pose ? [[hx - 74, hy + 8], [hx - 14, hy + 7], [hx - 8, hy - 14]].map(dunia) : null;
      }
      return w;
    }
    watak(x, w, jalur) {
      const { p, px, arah } = w, bentuk = () => {
        x.translate(px + w.geserX, LANTAI - w.lompat); x.scale(arah, 1); x.transform(1, 0, w.condong, 1, 0, 0); x.scale(1 + (1 - w.regang) * .5, w.regang);
      };
      if (!this.p3) { x.fillStyle = 'rgba(20,30,20,.2)'; x.beginPath(); x.ellipse(px, LANTAI + 1, 92 - w.lompat * .5, 11 - w.lompat * .06, 0, 0, 7); x.fill(); }
      x.save(); bentuk(); lukis(x, p, w.pose, w.muka, w.kepala); x.restore();
      if (!w.tangan) return;
      if (jalur) {                                       // tali di hadapan badan: bawah lengan, pinggang dan antara dua genggaman
        const [dekat, jauh] = w.tangan, tepi = w.pinggang.length ? w.pinggang[2][0] : dekat[0], bawah = LANTAI + 20;
        x.save(); x.beginPath();
        if (w.lengan) { x.moveTo(tepi, w.lengan[0][1]); w.lengan.forEach(q => x.lineTo(...q)); x.lineTo(w.lengan[2][0], 0); } else x.moveTo(tepi, 0);
        x.lineTo(jauh[0], 0); x.lineTo(jauh[0], bawah); x.lineTo(tepi, bawah); x.closePath(); x.clip();
        this.utas(x, jalur); x.restore();
      }
      x.save(); bentuk(); genggam(x, p, w.pose); x.restore();
    }
    nama(x, sisi, p, i) {
      if (!p.nama) return;
      x.font = '700 21px Cairo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const px = this.letak(sisi, i), n = p.nama.length > 13 ? p.nama.slice(0, 12) + '…' : p.nama, w = x.measureText(n).width + 22;
      x.fillStyle = sisi === 'kiri' ? '#2b4c7e' : '#9e3b3b'; x.beginPath(); x.roundRect(px - w / 2, LANTAI + 8, w, 28, 8); x.fill();
      x.fillStyle = '#fff'; x.fillText(n, px, LANTAI + 23);
    }
    tiup(px, arah) { if (perlahan.matches) return; if (this.p3) return this.p3.tiup(px / 100, arah); for (let i = 0; i < 5; i++) this.debu.push({ x: px, y: LANTAI - 4, vx: arah * (30 + Math.random() * 90), vy: -20 - Math.random() * 50, h: 1, r: 5 + Math.random() * 9 }); }
    asap(x, dt) {
      this.debu = this.debu.filter(d => (d.h -= dt * 1.7) > 0);
      for (const d of this.debu) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .95; x.fillStyle = `rgba(214,196,160,${d.h * .7})`; x.beginPath(); x.arc(d.x, d.y, d.r * (1.8 - d.h), 0, 7); x.fill(); }
    }
  }
  window.Watak = { GAYA, WARNA, BOLEH_WARNA, warnaKepala, muat, potret, Arena };
})();
