/* Peraturan permainan. Kekal seperti versi Canva: kedua-dua pasukan menjawab serentak, beza N tarikan menang serta-merta. */
(() => {
  const { h, teks, arah, baca, simpan, uid } = TT, { tr } = Bahasa, { GAYA, WARNA, BOLEH_WARNA, warnaKepala, muat, potret, Arena } = Watak;
  const $ = id => document.getElementById(id), SISI = ['kiri', 'kanan'];
  const JANTINA = { lelaki: 'Lelaki', perempuan: 'Perempuan' };
  // Pakaian mula bagi setiap jenis watak; warna mengikut sisi supaya dua pasukan sejenis masih mudah dibezakan
  const pakaian = (jenis, s) => (jenis === 'lelaki' ? [['kopiah', 'b_melayu'], ['songkok', 'b_kurta'], ['cap', 'b_sukan']] : [['bawal', 'g_kurung'], ['sarung', 'g_sukan'], ['khimar', 'g_jubah']])
    .map(([kepala, baju]) => ({ nama: '', kepala, baju, warna: s === 'kiri' ? 'biru' : 'maroon', warnaKepala: jenis === 'perempuan' ? 'ungu' : s === 'kiri' ? 'biru' : 'maroon' }));
  const asal = () => ({
    setId: '', kelas: '', malam: false, bunyi: true, grafik: 'auto',
    kiri: { nama: 'BANIN', jantina: 'lelaki', pemain: pakaian('lelaki', 'kiri') },
    kanan: { nama: 'BANAT', jantina: 'perempuan', pemain: pakaian('perempuan', 'kanan') }
  });
  const T = { ...asal(), ...baca('tt-tetapan', {}) };
  // Tetapan daripada versi lama mungkin mengandungi data yang tidak lagi digunakan; ambil medan yang dikenali sahaja
  const kemas = (L, jenis, s) => pakaian(jenis, s).map((d, i) => {
    const p = L?.[i] || d, g = GAYA[jenis], ada = (k, v, lain) => g[k].some(x => x[0] === v) ? v : lain;
    return { nama: String(p.nama || ''), kepala: ada('kepala', p.kepala, d.kepala), baju: ada('baju', p.baju, d.baju), warna: WARNA[p.warna] ? p.warna : d.warna, warnaKepala: WARNA[p.warnaKepala] ? p.warnaKepala : d.warnaKepala };
  });
  for (const s of SISI) {
    const a = asal()[s], t = T[s] || a, jenis = JANTINA[t.jantina] ? t.jantina : a.jantina, lain = jenis === 'lelaki' ? 'perempuan' : 'lelaki';
    T[s] = { nama: String(t.nama ?? a.nama), jantina: jenis, pemain: kemas(t.pemain, jenis, s), simpanan: kemas(t.simpanan, lain, s) };   // simpanan = pakaian jenis yang satu lagi
  }
  /** Tukar seluruh pasukan kepada lelaki atau perempuan; satu pasukan tidak boleh bercampur */
  function tukarJantina(s, jenis) {
    const t = T[s]; if (t.jantina === jenis) return;
    t.pemain.forEach((p, i) => { t.simpanan[i].nama = p.nama; }); [t.pemain, t.simpanan] = [t.simpanan, t.pemain]; t.jantina = jenis;
    // Nama asal mengikut jenis watak; nama yang ditaip guru tidak diubah
    const sama = T.kiri.jantina === T.kanan.jantina;
    SISI.forEach((q, i) => { if (!T[q].nama || /^(BANIN|BANAT)( [12])?$/.test(T[q].nama)) T[q].nama = (T[q].jantina === 'lelaki' ? 'BANIN' : 'BANAT') + (sama ? ' ' + (i + 1) : ''); });
    ingat(); binaMula(); document.querySelector(`.pasukan.${s} [aria-pressed=true]`).focus();
  }
  const ingat = () => simpan('tt-tetapan', T);
  const sah = s => s && s.id && Array.isArray(s.soalan) && s.soalan.length;
  let sets = baca('tt-set', []).filter(sah); if (!sets.length) sets = [SET_ASAS];
  let set = sets[0], G = null;
  const arena = new Arena($('arena'));

  // ---------- Bunyi ----------
  let ac;
  function nada(f, jenis = 'sine', kuat = .1, jarak = .11) {
    if (!T.bunyi) return;
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      f.forEach((hz, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * jarak; o.type = jenis; o.frequency.value = hz;
        g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(kuat, t + .016); g.gain.exponentialRampToValueAtTime(.001, t + .22);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .23);
      });
    } catch { /* pelayar tanpa audio */ }
  }

  // ---------- Skrin mula ----------
  function kadPemain(sisi, i) {
    const p = T[sisi].pemain[i], jenisW = T[sisi].jantina, g = GAYA[jenisW], kanvas = h('canvas', { role: 'img' });
    const segar = () => { kanvas.setAttribute('aria-label', `${nama('kepala')}, ${nama('baju')}, ${tr(WARNA[p.warna][0])}`); muat.then(() => potret(kanvas, p)); ingat(); arena.set(T.kiri.pemain, T.kanan.pemain); };
    const nama = jenis => tr((g[jenis].find(x => x[0] === p[jenis]) || g[jenis][0])[1]);
    const putar = jenis => {
      const label = h('span', { textContent: nama(jenis) });
      const ubah = n => () => { const s = g[jenis], k = s.findIndex(x => x[0] === p[jenis]); p[jenis] = s[(k + n + s.length) % s.length][0]; label.textContent = nama(jenis); if (jenis === 'kepala') bahagian(BOLEH_WARNA[p.kepala] ? 'kepala' : 'baju'); segar(); };
      const apa = tr(jenis === 'baju' ? 'Baju' : jenisW === 'lelaki' ? 'Penutup kepala' : 'Tudung');
      return h('div', { className: 'putar' }, h('button', { type: 'button', textContent: '‹', 'aria-label': `${tr('Sebelum')}: ${apa}`, onclick: ubah(-1) }), label, h('button', { type: 'button', textContent: '›', 'aria-label': `${tr('Seterusnya')}: ${apa}`, onclick: ubah(1) }));
    };
    const warna = h('div', { className: 'warna' }, Object.entries(WARNA).map(([k, w]) => {
      const b = h('button', { type: 'button', title: tr(w[0]), 'aria-label': tr(w[0]), onclick: () => { p[mana === 'kepala' ? 'warnaKepala' : 'warna'] = k; tanda(); segar(); } });
      b.style.setProperty('--w', w[4]); b._w = k; return b;
    }));
    // Satu palet untuk dua bahagian: pilih dahulu cap/tudung atau baju, kemudian warnanya
    let mana = 'baju';
    const tab = ['kepala', 'baju'].map(m => h('button', { type: 'button', onclick: () => bahagian(m) })), suis = h('div', { className: 'suis', role: 'group', 'aria-label': tr('Bahagian yang diwarnakan') }, tab);
    const tanda = () => {
      const kini = mana === 'kepala' ? warnaKepala(p) : p.warna, apa = tr(mana === 'baju' ? 'Warna baju' : jenisW === 'lelaki' ? 'Warna cap' : 'Warna tudung');
      [...warna.children].forEach(b => { b.setAttribute('aria-pressed', String(b._w === kini)); b.setAttribute('aria-label', `${apa}: ${tr(WARNA[b._w][0])}`); });
    };
    function bahagian(m) {
      mana = m; const boleh = !!BOLEH_WARNA[p.kepala];
      tab[0].textContent = jenisW === 'lelaki' ? tr('Warna cap') : tr('Warna tudung'); tab[1].textContent = tr('Warna baju'); tab[0].hidden = !boleh;
      tab.forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'baju' : 'kepala') === mana))); tanda();
    }
    bahagian(BOLEH_WARNA[p.kepala] ? 'kepala' : 'baju');
    const el = h('div', { className: 'pemain' }, kanvas,
      h('input', { value: p.nama, maxLength: 30, placeholder: tr('Pemain {n}', { n: i + 1 }), 'aria-label': tr('Nama pemain {n}', { n: i + 1 }), dir: 'auto', autocomplete: 'off', oninput: e => { p.nama = e.target.value.trim(); ingat(); } }),
      putar('kepala'), putar('baju'), suis, warna);
    requestAnimationFrame(segar);
    return el;
  }
  function binaMula() {
    $('pasukan').replaceChildren(...SISI.map(s => h('div', { className: 'pasukan ' + s },
      h('div', { className: 'suis jenis', role: 'group', 'aria-label': tr('Watak') }, Object.entries(JANTINA).map(([k, n]) => h('button', { type: 'button', textContent: tr(n), 'aria-pressed': String(T[s].jantina === k), onclick: () => tukarJantina(s, k) }))),
      h('label', { className: 'medan' }, tr('Nama pasukan'), h('input', { value: T[s].nama, maxLength: 30, dir: 'auto', autocomplete: 'off', oninput: e => { T[s].nama = e.target.value.trim(); ingat(); } })),
      h('div', { className: 'pemain3' }, [0, 1, 2].map(i => kadPemain(s, i))))));
    $('f-kelas').value = T.kelas; isiSet();
  }
  function isiSet() {
    set = sets.find(s => s.id === T.setId) || sets[0];
    $('f-set').replaceChildren(...sets.map(s => h('option', { value: s.id, textContent: tr('{tajuk} ({n} soalan)', { tajuk: s.tajuk, n: s.soalan.length }) })));
    $('f-set').value = set.id; kepala();
  }
  function kepala() {
    $('tajuk').textContent = set.tajuk; $('tajuk').dir = arah(set.tajuk);
    for (const s of SISI) $('nama-' + s).textContent = T[s].nama || (T[s].jantina === 'lelaki' ? 'BANIN' : 'BANAT');
    $('masa').textContent = jam(set.masa);
  }
  const jam = b => (b = Math.ceil(b), String(b / 60 | 0).padStart(2, '0') + ':' + String(b % 60).padStart(2, '0'));

  // ---------- Pusingan ----------
  function kocok(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function mula() {
    T.kelas = $('f-kelas').value.trim(); T.setId = $('f-set').value; ingat(); isiSet();
    G = { baki: set.masa, tali: 0, main: true, jeda: false, log: [], mula: new Date(), lama: performance.now(),
      kiri: { skor: 0, baris: [], n: 0, kunci: false }, kanan: { skor: 0, baris: [], n: 0, kunci: false } };
    arena.reset(); arena.set(T.kiri.pemain, T.kanan.pemain); arena.mula();
    $('t-mula').hidden = $('t-tamat').hidden = true; $('konfeti').replaceChildren(); $('b-jeda').disabled = false; $('masa').classList.remove('akhir');
    for (const s of SISI) { $('skor-' + s).textContent = 0; seterusnya(s); }
    nada([784, 1046, 1318], 'sine', .12, .12);
  }
  function seterusnya(s) {
    const p = G[s];
    if (!p.baris.length) {
      p.baris = kocok(set.soalan);
      if (p.kini && p.baris.length > 1 && p.baris.at(-1) === p.kini) p.baris.unshift(p.baris.pop());
    }
    p.kini = p.baris.pop();
    // Jika nama diisi, soalan digilirkan antara pemain supaya markah setiap murid direkod
    const berNama = T[s].pemain.filter(x => x.nama);
    p.pemain = berNama.length ? berNama[p.n++ % berNama.length].nama : '';
    $('giliran-' + s).textContent = p.pemain ? tr('Giliran: {nama}', { nama: p.pemain }) : T[s].nama;
    const q = $('soalan-' + s); q.textContent = p.kini.q; q.dir = arah(p.kini.q);
    const soalan = p.kini, papan = $('pilihan-' + s);
    papan.replaceChildren(...kocok(soalan.a.map((t, i) => [t, i])).map(([t, i]) => {
      const b = teks('button', t, 'jawab'); b.type = 'button'; if (i === soalan.betul) b._ok = true;
      const pilih = () => jawab(s, soalan, i, b);
      // pointerdown membolehkan dua murid menyentuh skrin serentak
      b.addEventListener('pointerdown', e => { if (e.button === 0) pilih(); }); b.addEventListener('click', pilih);
      return b;
    }));
    p.kunci = false;
  }
  function jawab(s, soalan, i, b) {
    const p = G?.[s]; if (!p || !G.main || G.jeda || p.kunci || p.kini !== soalan) return;
    p.kunci = true; const ok = i === soalan.betul, kini = G;
    G.log.push({ pasukan: s, pemain: p.pemain, soalanId: soalan.id || '', soalan: soalan.q, pilihan: soalan.a[i], jawapanBetul: soalan.a[soalan.betul], betul: ok });
    for (const x of $('pilihan-' + s).children) { x.disabled = true; if (x._ok) x.classList.add('betul'); }
    if (!ok) b.classList.add('salah');
    nada(ok ? [523, 659, 784] : [220, 174], ok ? 'sine' : 'triangle', ok ? .1 : .075);
    if (ok) {
      p.skor++; $('skor-' + s).textContent = p.skor; G.tali += s === 'kiri' ? -1 : 1; arena.hela(s, G.tali / set.tarikan);
      if (Math.abs(G.tali) >= set.tarikan) { G.main = false; setTimeout(() => { if (G === kini) tamat(s); }, 750); return; }
    }
    // Jawapan salah ditunjukkan lebih lama supaya murid sempat melihat jawapan betul
    const tunggu = () => { if (G !== kini || !G.main) return; if (G.jeda) return setTimeout(tunggu, 200); seterusnya(s); };
    setTimeout(tunggu, ok ? 550 : 1300);
  }
  setInterval(() => {
    if (!G) return;
    const t = performance.now(), dt = (t - G.lama) / 1000; G.lama = t;
    if (!G.main || G.jeda) return;
    G.baki = Math.max(0, G.baki - dt); $('masa').textContent = jam(G.baki); $('masa').classList.toggle('akhir', G.baki <= 10);
    if (!G.baki) tamat();
  }, 100);

  async function tamat(paksa) {
    G.main = false; $('b-jeda').disabled = true; const kini = G;
    for (const b of document.querySelectorAll('.jawab')) b.disabled = true;
    const a = G.kiri.skor, b = G.kanan.skor;
    const menang = paksa || (a > b ? 'kiri' : b > a ? 'kanan' : null);
    arena.tamat(menang);
    $('h-tamat').textContent = menang ? tr('{ucap}! {nama} menang', { ucap: menang === 'kiri' ? tr('Tahniah') : tr('Mabruk'), nama: T[menang].nama }) : tr('Seri!');
    $('ringkas').textContent = `${T.kiri.nama} ${a} – ${b} ${T.kanan.nama}`;
    $('semakan').replaceChildren(...SISI.map(s => semak(s)));
    if (menang) {
      nada([392, 494, 587, 784, 988], 'triangle', .09, .16);
      $('konfeti').replaceChildren(...Array.from({ length: 50 }, (_, i) => { const e = h('i'); e.style.cssText = `--x:${Math.random() * 100}%;--d:${Math.random() * 1.5}s;--c:${['#2b4c7e', '#9e3b3b', '#f2c76c', '#2ecc71'][i % 4]}`; return e; }));
    }
    const st = $('status-simpan');
    if (G.log.length) {
      const disimpan = TT.rekod({ id: uid(), masa: G.mula.toISOString(), kelas: T.kelas, setId: set.id, set: set.tajuk, kiri: T.kiri.nama, kanan: T.kanan.nama, pemenang: menang || 'seri', tempoh: Math.round(set.masa - G.baki), jawapan: G.log });
      if (!disimpan) st.textContent = tr('Markah tidak dapat disimpan kerana storan pelayar disekat.');
      else if (!TT.sedia) st.textContent = tr('Markah disimpan dalam peranti ini. Ia dihantar selepas database disambung.');
      else { st.textContent = tr('Menyimpan markah…'); TT.hantar().then(ok => { if (G === kini) st.textContent = ok ? tr('Markah sudah masuk ke database.') : tr('Markah disimpan dalam peranti dan akan dihantar apabila ada sambungan.'); }); }
    } else st.textContent = tr('Tiada jawapan, jadi tiada markah direkod.');
    // Beri masa melihat pasukan bersorak sebelum keputusan dipaparkan
    setTimeout(() => { if (G === kini) { $('t-tamat').hidden = false; $('b-lagi').focus(); } }, 2600);
  }
  function semak(s) {
    const L = G.log.filter(x => x.pasukan === s);
    return h('div', { className: s }, h('h3', { textContent: tr('{nama}: {b} betul, {s} salah', { nama: T[s].nama, b: L.filter(x => x.betul).length, s: L.filter(x => !x.betul).length }) }),
      h('ol', { tabIndex: 0, 'aria-label': tr('Semakan jawapan {nama}', { nama: T[s].nama }) }, L.length ? L.map(x => h('li', {}, teks('p', x.soalan), x.pemain && h('div', { className: 'nota', textContent: x.pemain }),
        !x.betul && h('div', { className: 'tanda-salah', dir: arah(x.pilihan), textContent: '✗ ' + x.pilihan }), h('div', { className: 'tanda-betul', dir: arah(x.jawapanBetul), textContent: '✓ ' + x.jawapanBetul }))) : h('li', { className: 'nota', textContent: tr('Belum menjawab sebarang soalan.') })));
  }

  // ---------- Kawalan ----------
  const ganti = v => { if (!G) return; G.jeda = v; $('t-jeda').hidden = !v; if (v) $('b-sambung').focus(); };
  function keMula() { G = null; arena.reset(); $('t-tamat').hidden = $('t-jeda').hidden = true; $('konfeti').replaceChildren(); $('b-jeda').disabled = true; $('t-mula').hidden = false; for (const s of SISI) { $('skor-' + s).textContent = 0; $('soalan-' + s).textContent = $('giliran-' + s).textContent = ''; $('pilihan-' + s).replaceChildren(); } binaMula(); }
  const rupa = () => {
    arena.malam(!!T.malam); document.body.classList.toggle('malam', T.malam); $('b-malam').setAttribute('aria-pressed', String(T.malam));
    $('b-bunyi').setAttribute('aria-pressed', String(T.bunyi)); $('i-bunyi').toggleAttribute('hidden', !T.bunyi); $('i-senyap').toggleAttribute('hidden', T.bunyi);
  };
  $('b-mula').onclick = $('b-lagi').onclick = mula; $('b-tukar').onclick = $('b-ulang').onclick = keMula;
  $('b-jeda').onclick = () => G?.main && ganti(true); $('b-sambung').onclick = () => ganti(false);
  $('b-tamatkan').onclick = () => { ganti(false); if (G.main) tamat(); };
  $('b-malam').onclick = () => { T.malam = !T.malam; ingat(); rupa(); }; $('b-bunyi').onclick = () => { T.bunyi = !T.bunyi; ingat(); rupa(); };
  $('b-penuh').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
  $('f-set').onchange = e => { T.setId = e.target.value; ingat(); isiSet(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && G?.main) ganti(!G.jeda); });
  if (!['auto', '3', '1', '2d'].includes(T.grafik)) T.grafik = 'auto';
  $('f-grafik').value = T.grafik; $('f-grafik').onchange = e => { T.grafik = e.target.value; ingat(); try { localStorage.removeItem('tt-tahap3d'); } catch { /* storan disekat */ } arena.grafik(T.grafik); };
  rupa(); keMula(); arena.grafik(T.grafik);

  if (!TT.sedia) $('nota-mula').textContent = tr('Database belum disambung. Menggunakan 10 soalan asal.');
  else {
    $('nota-mula').textContent = tr('Mengemas kini soalan…');
    TT.hantar();
    TT.api('boot').then(d => {
      const baru = d.sets.filter(sah); if (!baru.length) throw new Error(tr('Tiada topik dalam database.'));
      sets = baru; simpan('tt-set', sets); $('nota-mula').textContent = '';
      if (!G) isiSet();
    }).catch(e => { $('nota-mula').textContent = e.message + ' ' + tr('Menggunakan soalan yang tersimpan dalam peranti.'); });
  }
})();
