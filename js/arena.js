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
    ungu: ['Ungu', 282, .9, 1, '#8a4fa3'], jingga: ['Jingga', 24, 1.15, 1.2, '#dd7a35'], firus: ['Firus', 184, 1, 1, '#2f9aa3']
  };
  const gambar = {}, tukar = {};
  const muat = Promise.all([...Object.keys(S.body), ...Object.keys(S.head)].map(async n => {
    const i = new Image(); i.src = `assets/${n}.webp?v=3`; await i.decode(); gambar[n] = i;
  }));

  // Tukar warna kain sahaja; kulit, kasut, seluar gelap dan garis luar tidak berubah
  function badan(nama, warna) {
    const k = nama + warna;
    if (tukar[k]) { const c = tukar[k]; delete tukar[k]; return (tukar[k] = c); }
    const lama = Object.keys(tukar); if (lama.length > 11) delete tukar[lama[0]];   // had memori
    const im = gambar[nama], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    try {
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data, [, H, SX, VX] = WARNA[warna] || WARNA.biru;
      const vmin = nama === 'b_kurta' ? .4 : .2, lembut = nama === 'b_kurta' ? .05 : .1;
      for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), q = mx - mn;
        if (mx < vmin || q / mx < .28) continue;
        let hu = mx === r ? ((g - b) / q) % 6 : mx === g ? (b - r) / q + 2 : (r - g) / q + 4; hu = (hu * 60 + 360) % 360;
        if (hu < 195 || hu > 320) continue;
        const s = Math.min(1, q / mx * SX), v = Math.min(1, mx * VX), m = Math.min(1, (mx - vmin) / lembut);
        const f = n => { const t = (n + H / 60) % 6; return v - v * s * Math.max(0, Math.min(t, 4 - t, 1)); };
        p[i] += (f(5) * 255 - p[i]) * m; p[i + 1] += (f(3) * 255 - p[i + 1]) * m; p[i + 2] += (f(1) * 255 - p[i + 2]) * m;
      }
      x.putImageData(d, 0, 0);
    } catch { /* dibuka terus dari fail: kekalkan warna asal */ }
    return (tukar[k] = c);
  }

  // Lukis seorang watak; (0,0) ialah titik di lantai di bawah badan, menghadap kanan
  function lukis(x, p, pose, muka, kepala = 0, geser = 0) {
    const B = badan(p.baju, p.warna), H = gambar[p.kepala], m = S.head[p.kepala], a = S.body[p.baju][pose].head;
    const b = () => x.drawImage(B, (pose % 3) * FW * 2, (pose / 3 | 0) * FH * 2, FW * 2, FH * 2, -FW / 2, -FH, FW, FH);
    const k = () => {
      x.save(); x.translate(a[0] - FW / 2 + geser, a[1] - FH + (p.baju[0] === 'b' ? 5 : 0)); x.rotate(kepala);   // rapatkan leher ke kolar
      x.drawImage(H, muka * m.w, 0, m.w, m.h, -m.ax / 2, -m.ay / 2, m.w / 2, m.h / 2); x.restore();
    };
    if (p.baju[0] === 'g') { b(); k(); } else { k(); b(); }
  }
  const CONDONG = [0, .1, .24, -.1, 0, -.06];

  function potret(canvas, p) {
    const w = canvas.clientWidth || 120, hh = canvas.clientHeight || 170, d = Math.min(4, Math.max(2, devicePixelRatio || 1));
    canvas.width = w * d; canvas.height = hh * d;
    const x = canvas.getContext('2d'), s = Math.min(canvas.height / 402, canvas.width / 215); x.imageSmoothingQuality = 'high';
    x.translate(canvas.width / 2, canvas.height - 5 * s); x.scale(s, s); lukis(x, p, 0, 0);
  }

  const LEBAR = 1500, TINGGI = 440, LANTAI = 398, TALI = LANTAI - 200, GARIS = 130;
  const perlahan = matchMedia('(prefers-reduced-motion: reduce)');
  const licin = t => t * t * (3 - 2 * t), had = (v, a, b) => Math.max(a, Math.min(b, v));

  class Arena {
    constructor(canvas) {
      this.c = canvas; this.x = canvas.getContext('2d'); this.pasukan = { kiri: [], kanan: [] };
      this.reset(); this.lama = performance.now();
      new ResizeObserver(() => this.saiz()).observe(canvas); this.saiz();
      const gelung = t => { const dt = Math.min(.05, (t - this.lama) / 1000); this.lama = t; if (this.siap) this.lukis(t / 1000, dt); requestAnimationFrame(gelung); };
      muat.then(() => { this.siap = true; });
      requestAnimationFrame(gelung);
    }
    saiz() { const d = Math.min(2, devicePixelRatio || 1); this.c.width = this.c.clientWidth * d; this.c.height = this.c.clientHeight * d; }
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
      const x = this.x, W = this.c.width, H = this.c.height, tenang = perlahan.matches;
      if (!W || !H) return;
      // Spring: laju di awal, berhenti lembut
      this.laju += ((this.sasar - this.pos) * 38 - this.laju * 9) * dt; this.pos += this.laju * dt;
      this.rebenLaju += (-this.reben * 60 - this.rebenLaju * 4) * dt; this.reben += this.rebenLaju * dt;
      if (this.tarik) { this.tarik.t += dt; if (this.tarik.t > 1.15) this.tarik = null; }
      if (this.mod === 'tamat') this.akhir += dt;

      x.imageSmoothingQuality = 'high'; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
      const s = Math.min(W / LEBAR, H / TINGGI);
      x.setTransform(s, 0, 0, s, W / 2, H - TINGGI * s);
      this.garisan(x);
      const sudah = this.mod === 'tamat' && this.akhir > .35;
      this.tali(x, t, sudah, tenang);
      const senarai = [];
      for (const sisi of ['kiri', 'kanan']) this.pasukan[sisi].forEach((p, i) => senarai.push([sisi, p, i]));
      senarai.sort((a, b) => b[2] - a[2]);
      for (const [sisi, p, i] of senarai) this.watak(x, t, sisi, p, i, tenang);
      this.asap(x, dt);
      for (const [sisi, p, i] of senarai) this.nama(x, sisi, p, i);
    }
    letak(sisi, i) { return (sisi === 'kiri' ? -1 : 1) * (200 + i * 150) + this.pos; }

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
    tali(x, t, jatuh, tenang) {
      const tegang = this.tarik ? 1 : .35, y0 = jatuh ? LANTAI + 6 : TALI, hujung = 690, P = [];
      for (let i = -hujung; i <= hujung; i += 15) {
        const e = Math.max(0, Math.abs(i) - 590);
        const gegar = tenang ? 0 : Math.sin(i * .05 + t * 34) * tegang * 1.5;
        P.push([i + this.pos, jatuh ? y0 + Math.sin(i * .018) * 9 : Math.min(LANTAI + 8, y0 + gegar + e * e * .021)]);
      }
      const jejak = () => { x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); };
      x.lineJoin = 'round'; x.lineCap = 'round';
      x.strokeStyle = '#3a2a1a'; x.lineWidth = 13; jejak(); x.stroke();
      x.strokeStyle = '#b98b52'; x.lineWidth = 9; jejak(); x.stroke();
      x.strokeStyle = '#8a6232'; x.lineWidth = 9; x.lineCap = 'butt'; x.setLineDash([3, 9]); jejak(); x.stroke(); x.setLineDash([]);
      // Reben di tengah tali
      x.save(); x.translate(this.pos, y0); x.strokeStyle = '#5c0e0e'; x.lineWidth = 2.5; x.fillStyle = '#e02424';
      for (const a of [-.13, .13]) {
        x.save(); x.rotate(jatuh ? a * 6 : this.reben + a + (tenang ? 0 : Math.sin(t * 2.3 + a * 9) * .05));
        x.beginPath(); x.moveTo(-6, 0); x.quadraticCurveTo(-14, 45, -11, 88); x.lineTo(0, 78); x.lineTo(11, 88); x.quadraticCurveTo(8, 45, 6, 0); x.closePath(); x.fill(); x.stroke(); x.restore();
      }
      x.beginPath(); x.roundRect(-10, -11, 20, 22, 7); x.fill(); x.stroke(); x.restore();
    }
    watak(x, t, sisi, p, i, tenang) {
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
            if (u < .13) { condong += .05 * licin(had(u / .13, 0, 1)); regang -= .025 * had(u / .13, 0, 1); }
            else if (u < .92) {
              pose = 2; const a = had((u - .13) / .22, 0, 1), b = had((u - .7) / .22, 0, 1);
              condong -= .07 * (Math.sin(a * Math.PI) * .7 + licin(a) * (1 - licin(b)));
              if (!tenang) geserX = Math.sin(t * 46 + fasa) * 1.1 * (1 - b);
              if (u > .15 && u - .017 <= .15) this.tiup(this.letak(sisi, i) - arah * 40, arah);
            }
          } else if (u > .1 && u < .8) {
            pose = 3; const a = had((u - .1) / .7, 0, 1); condong += Math.sin(a * Math.PI) * .07;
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
          else if (k < .74) { pose = 4; const v = k / .74; lompat = Math.sin(v * Math.PI) * 58; condong = Math.sin(v * Math.PI * 2) * .03; }
          else { pose = 0; const v = (k - .74) / .26; regang = 1 - Math.sin(v * Math.PI) * .07; }
        } else { pose = 5; muka = 3; const v = had((u - .25) / .3, 0, 1); regang = 1 - Math.sin(v * Math.PI) * .09 + nafas * .008; kepala = tenang ? 0 : Math.sin(t * 1.3 + fasa) * .05; }
      }
      // Sambungan lembut antara pose supaya tidak "terlompat"
      const st = p._a ||= { condong: 0, kepala: 0, lompat: 0, pose, muka };
      if (st.pose !== pose) { st.dulu = st.pose; st.mukaDulu = st.muka; st.sejak = t; st.condong += (pose === 2 ? .09 : pose === 3 ? -.08 : 0); st.pose = pose; }
      st.muka = muka;
      st.condong += (condong - st.condong) * .3; st.kepala += (kepala - CONDONG[pose] * 1 - st.kepala) * .28; st.lompat += (lompat - st.lompat) * .6;

      const px = this.letak(sisi, i);
      x.fillStyle = 'rgba(20,30,20,.2)'; x.beginPath(); x.ellipse(px, LANTAI + 1, 92 - st.lompat * .5, 11 - st.lompat * .06, 0, 0, 7); x.fill();
      x.save(); x.translate(px + geserX, LANTAI - st.lompat); x.scale(arah, 1);
      x.transform(1, 0, st.condong, 1, 0, 0); x.scale(1 + (1 - regang) * .6, regang);
      lukis(x, p, pose, muka, st.kepala, 0);
      // Pose lama dipudarkan sekejap supaya pertukaran tidak menyentak
      const pudar = tenang ? 0 : 1 - (t - (st.sejak ?? -1)) / .11;
      if (pudar > 0) { x.globalAlpha = pudar; lukis(x, p, st.dulu, st.mukaDulu ?? muka, st.kepala, 0); }
      x.restore();
    }
    nama(x, sisi, p, i) {
      if (!p.nama) return;
      x.font = '700 21px Cairo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const px = this.letak(sisi, i), n = p.nama.length > 13 ? p.nama.slice(0, 12) + '…' : p.nama, w = x.measureText(n).width + 22;
      x.fillStyle = sisi === 'kiri' ? '#2b4c7e' : '#9e3b3b'; x.beginPath(); x.roundRect(px - w / 2, LANTAI + 8, w, 28, 8); x.fill();
      x.fillStyle = '#fff'; x.fillText(n, px, LANTAI + 23);
    }
    tiup(px, arah) { if (perlahan.matches) return; for (let i = 0; i < 5; i++) this.debu.push({ x: px, y: LANTAI - 4, vx: arah * (30 + Math.random() * 90), vy: -20 - Math.random() * 50, h: 1, r: 5 + Math.random() * 9 }); }
    asap(x, dt) {
      this.debu = this.debu.filter(d => (d.h -= dt * 1.7) > 0);
      for (const d of this.debu) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .95; x.fillStyle = `rgba(214,196,160,${d.h * .7})`; x.beginPath(); x.arc(d.x, d.y, d.r * (1.8 - d.h), 0, 7); x.fill(); }
    }
  }
  window.Watak = { GAYA, WARNA, muat, potret, Arena };
})();
