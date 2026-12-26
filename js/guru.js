/* Panel guru: markah, soalan, muat naik, kata laluan */
(() => {
  const { h, teks, arah, api, uid } = TT, { tr } = Bahasa, $ = id => document.getElementById(id), utama = $('utama');
  const S = { tab: 'markah', sets: [], draf: null, ubah: false, tapis: { kelas: '', setId: '' } };
  const masuk = () => sessionStorage.getItem('tt-token');
  const status = (s, ralat) => h('p', { className: ralat ? 'ralat' : 'nota', role: 'status', textContent: s });
  const tarikh = s => new Date(s).toLocaleString(Bahasa.tarikh, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const peratus = (b, s) => b + s ? Math.round(b / (b + s) * 100) + '%' : '–';
  const klon = s => JSON.parse(JSON.stringify(s));
  addEventListener('beforeunload', e => { if (S.ubah) e.preventDefault(); });
  const bolehTinggal = () => !S.ubah || confirm(tr('Perubahan soalan belum disimpan. Tinggalkan juga?'));

  async function buat(btn, fn, papar) {
    const asal = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = tr('Sekejap…'); }
    try { return await fn(); }
    catch (e) { if (e.code === 'AUTH') { sessionStorage.removeItem('tt-token'); S.ubah ? papar(status(e.message + ' ' + tr('Buka panel guru dalam tab lain untuk menyalin perubahan anda.'), true)) : logMasuk(e.message); } else papar(status(e.message, true)); }
    finally { if (btn) { btn.disabled = false; btn.textContent = asal; } }
  }

  // ---------- Log masuk ----------
  function logMasuk(mesej = '') {
    $('keluar').hidden = true;
    if (!TT.sedia) return utama.replaceChildren(h('div', { className: 'log' }, h('h2', { textContent: tr('Database belum disambung') }), h('p', { textContent: tr('Ikut PANDUAN-PEMASANGAN.md untuk memasang Apps Script, kemudian tampal URL /exec dalam js/config.js.') })));
    const m = h('div', {}, mesej && status(mesej, true)), b = h('button', { className: 'btn utama', textContent: tr('Log masuk') });
    const i = h('input', { type: 'password', autocomplete: 'current-password', required: true });
    utama.replaceChildren(h('form', { className: 'log', onsubmit: e => { e.preventDefault(); buat(b, async () => { sessionStorage.setItem('tt-token', (await api('login', { sandi: i.value })).token); await mula(); }, x => m.replaceChildren(x)); } },
      h('h2', { textContent: tr('Log masuk guru') }), h('label', { className: 'medan' }, tr('Kata laluan'), i), b, m));
    i.focus();
  }
  $('keluar').onclick = () => { if (bolehTinggal()) { S.ubah = false; sessionStorage.removeItem('tt-token'); logMasuk(); } };

  async function mula() { $('keluar').hidden = false; utama.replaceChildren(status(tr('Memuatkan…'))); TT.hantar(); S.sets = (await api('boot')).sets; rangka(); }
  let badan;
  function rangka() {
    const T = [['markah', tr('Markah')], ['soalan', tr('Soalan')], ['akaun', tr('Kata laluan')]];
    badan = h('div', { className: 'bahagian' });
    utama.replaceChildren(h('div', { className: 'tab', role: 'tablist' }, T.map(([k, n]) => h('button', { role: 'tab', textContent: n, 'aria-selected': String(S.tab === k), onclick: () => { if (k === S.tab || !bolehTinggal()) return; S.ubah = false; S.draf = null; S.tab = k; rangka(); } }))), badan);
    ({ markah, soalan, akaun })[S.tab]();
  }
  function jadual(kepala, baris) {
    return h('div', { className: 'tatal' }, h('table', {}, h('thead', {}, h('tr', {}, kepala.map(([n, no]) => h('th', { textContent: n, className: no ? 'no' : '' })))),
      h('tbody', {}, baris.map(r => h('tr', {}, r.map((c, i) => c instanceof Node ? h('td', { className: kepala[i][1] ? 'no' : '' }, c) : h('td', { textContent: c, dir: kepala[i][1] ? 'ltr' : arah(c), className: kepala[i][1] ? 'no' : '' })))))));
  }

  // ---------- Markah ----------
  async function markah() {
    const isi = badan, m = h('div'); isi.replaceChildren(status(tr('Memuatkan markah…')));
    const d = await buat(null, () => api('markah', S.tapis), x => isi.replaceChildren(x)); if (!d || badan !== isi) return;
    const pilih = (label, k, ops) => { const s = h('select', { onchange: e => { S.tapis[k] = e.target.value; markah(); } }, ops.map(([v, n]) => h('option', { value: v, textContent: n }))); s.value = S.tapis[k]; return h('label', { className: 'medan' }, label, s); };
    const pemain = d.pemain.sort((a, b) => b.betul - a.betul || a.salah - b.salah), soal = d.soalan.sort((a, b) => b.salah / (b.betul + b.salah) - a.salah / (a.betul + a.salah) || b.salah - a.salah);
    const menang = r => r.pemenang === 'seri' ? tr('Seri') : r[r.pemenang];
    const excel = h('button', { className: 'btn', textContent: tr('Muat turun Excel'), disabled: !d.perlawanan.length, onclick: () => buat(excel, () => Import.tulisExcel('markah-tarik-tali.xlsx', [
      [tr('Perlawanan'), [[tr('Tarikh'), tr('Kelas'), tr('Topik'), tr('Pasukan 1'), tr('Markah 1'), tr('Pasukan 2'), tr('Markah 2'), tr('Pemenang')], ...d.perlawanan.map(r => [tarikh(r.masa), r.kelas, r.set, r.kiri, r.skorKiri, r.kanan, r.skorKanan, menang(r)])]],
      [tr('Pemain'), [[tr('Nama'), tr('Kelas'), tr('Betul'), tr('Salah'), tr('Peratus')], ...pemain.map(p => [p.nama, p.kelas, p.betul, p.salah, peratus(p.betul, p.salah)])]],
      [tr('Soalan'), [[tr('Soalan#1'), tr('Jawapan betul'), tr('Betul'), tr('Salah'), tr('Peratus betul')], ...soal.map(s => [s.soalan, s.jawapan, s.betul, s.salah, peratus(s.betul, s.salah)])]]]), x => m.replaceChildren(x)) });
    isi.replaceChildren(h('div', { className: 'bar' }, pilih(tr('Kelas'), 'kelas', [['', tr('Semua kelas')], ...d.kelas.map(k => [k, k])]), pilih(tr('Topik'), 'setId', [['', tr('Semua topik')], ...S.sets.map(s => [s.id, s.tajuk])]), h('div', { className: 'bar kanan-bar' }, h('button', { className: 'btn', textContent: tr('Muat semula'), onclick: markah }), excel)), m,
      ...(d.perlawanan.length ? [
        h('section', {}, h('h2', { textContent: tr('Perlawanan') }), d.jumlah > d.perlawanan.length && status(tr('Memaparkan {a} terkini daripada {b}.', { a: d.perlawanan.length, b: d.jumlah })),
          jadual([[tr('Tarikh')], [tr('Kelas')], [tr('Topik')], [tr('Keputusan')], [tr('Pemenang')], ['']], d.perlawanan.map(r => [tarikh(r.masa), r.kelas || '–', r.set, `${r.kiri} ${r.skorKiri} – ${r.skorKanan} ${r.kanan}`, menang(r), h('button', { className: 'btn kecil', textContent: tr('Semak jawapan'), onclick: e => butiran(r, e.target) })]))),
        h('section', {}, h('h2', { textContent: tr('Markah pemain') }), pemain.length ? jadual([[tr('Nama')], [tr('Kelas')], [tr('Betul'), 1], [tr('Salah'), 1], [tr('Peratus'), 1]], pemain.map(p => [p.nama, p.kelas || '–', p.betul, p.salah, peratus(p.betul, p.salah)])) : h('p', { className: 'kosong', textContent: tr('Isi nama pemain sebelum bermain untuk melihat markah setiap murid.') })),
        h('section', {}, h('h2', { textContent: tr('Soalan paling sukar') }), jadual([[tr('Soalan#1')], [tr('Jawapan betul')], [tr('Betul'), 1], [tr('Salah'), 1], [tr('Peratus betul'), 1]], soal.map(s => [s.soalan, s.jawapan, s.betul, s.salah, peratus(s.betul, s.salah)])))
      ] : [h('p', { className: 'kosong', textContent: tr('Belum ada markah. Markah muncul di sini selepas satu perlawanan tamat.') })]));
  }
  async function butiran(r, btn) {
    const ralat = x => btn.closest('section').append(x), d = await buat(btn, () => api('match.get', { id: r.id }), ralat); if (!d) return;
    const m = h('div'), isi = badan, padam = h('button', { className: 'btn bahaya', textContent: tr('Padam rekod'), onclick: () => { if (confirm(tr('Padam rekod perlawanan ini? Ia tidak boleh dikembalikan.'))) buat(padam, async () => { await api('match.delete', { id: r.id }); markah(); }, x => m.replaceChildren(x)); } });
    isi.replaceChildren(h('div', { className: 'bar' }, h('button', { className: 'btn', textContent: tr('‹ Kembali'), onclick: markah }), h('div', { className: 'kanan-bar' }, padam)), m,
      h('section', {}, h('h2', { textContent: `${r.kiri} ${r.skorKiri} – ${r.skorKanan} ${r.kanan}` }), status(`${tarikh(r.masa)}${r.kelas ? ', ' + r.kelas : ''}. ${tr('Topik: {t}', { t: r.set })}`),
        jadual([[tr('Pasukan')], [tr('Pemain#1')], [tr('Soalan#1')], [tr('Dijawab')], [tr('Jawapan betul')]], d.jawapan.map(j => [r[j.pasukan], j.pemain || '–', j.soalan, h('span', { className: Number(j.betul) ? 'tanda-betul' : 'tanda-salah', dir: arah(j.pilihan), textContent: (Number(j.betul) ? '✓ ' : '✗ ') + j.pilihan }), j.jawapanBetul]))));
    scrollTo(0, 0);
  }

  // ---------- Soalan ----------
  const lengkap = s => s.q.trim() && s.a.filter(x => x.trim()).length >= 2 && s.a[s.betul]?.trim();
  const topikKosong = () => ({ id: '', tajuk: '', masa: 60, tarikan: 4, soalan: [] });
  const salinSoalan = L => klon(L).map(s => ({ ...s, id: uid() }));       // id baharu supaya markah setiap topik dikira berasingan
  function buka(draf, ubah = false) { S.draf = draf; S.ubah = ubah; soalan(); scrollTo(0, 0); }
  function senaraiTopik() {
    badan.replaceChildren(
      h('div', { className: 'bar' }, h('h2', { textContent: tr('{n} topik', { n: S.sets.length }) }), h('div', { className: 'kanan-bar' }, h('button', { className: 'btn utama', textContent: tr('+ Tambah topik'), onclick: () => buka(topikKosong()) }))),
      status(tr('Semua topik kekal tersimpan. Untuk bermain semula topik lama, pilih topik itu di skrin permainan.')),
      h('div', { className: 'topik' }, S.sets.map(t => h('div', { className: 'kad-topik' },
        h('div', {}, teks('h3', t.tajuk), h('p', { className: 'nota', textContent: tr('{n} soalan, {m} saat', { n: t.soalan.length, m: t.masa }) })),
        h('div', { className: 'bar' }, h('button', { className: 'btn', textContent: tr('Buka'), 'aria-label': tr('Buka topik {t}', { t: t.tajuk }), onclick: () => buka(klon(t)) }),
          h('button', { className: 'btn', textContent: tr('Buat salinan'), 'aria-label': tr('Buat salinan topik {t}', { t: t.tajuk }), onclick: () => buka({ ...klon(t), id: '', tajuk: `${t.tajuk} ${tr('(salinan)')}`.slice(0, 90), soalan: salinSoalan(t.soalan) }, true) }))))));
  }
  function soalan() {
    if (!S.draf) return senaraiTopik();
    const D = S.draf, m = h('div', { role: 'status' }), senarai = h('div', { className: 'bahagian' }), kira = h('h2'), isi = badan;
    const ubah = () => { S.ubah = true; };
    const lukis = () => { kira.textContent = tr('{n} soalan', { n: D.soalan.length }); senarai.replaceChildren(...(D.soalan.length ? D.soalan.map(kad) : [h('p', { className: 'kosong', textContent: tr('Belum ada soalan. Tambah satu atau muat naik fail.') })])); };
    function kad(s, n) {
      const nama = 'b' + n, el = h('div', { className: 'kad-soalan' }), semak = () => el.classList.toggle('kurang', !lengkap(s)); s.a = [0, 1, 2, 3].map(i => s.a[i] || '');
      const q = h('textarea', { className: 'kotak', rows: 1, value: s.q, dir: 'auto', maxLength: 1000, 'aria-label': tr('Soalan {n}', { n: n + 1 }), oninput: e => { s.q = e.target.value; ubah(); semak(); } });
      el.append(h('div', { className: 'kad-atas' }, h('b', { textContent: n + 1 }), q, h('div', {}, h('button', { className: 'btn bahaya', textContent: tr('Padam'), 'aria-label': tr('Padam soalan {n}', { n: n + 1 }), onclick: () => { D.soalan.splice(n, 1); ubah(); lukis(); } }))),
        h('div', { className: 'empat' }, s.a.map((t, i) => h('div', { className: 'opsyen' }, h('input', { type: 'radio', name: nama, checked: s.betul === i, 'aria-label': tr('Jawapan {n} betul', { n: i + 1 }), onchange: () => { s.betul = i; ubah(); semak(); } }),
          h('input', { className: 'kotak', value: t, dir: 'auto', maxLength: 300, placeholder: tr(i < 2 ? 'Jawapan {n}' : 'Jawapan {n} (pilihan)', { n: i + 1 }), 'aria-label': tr('Teks jawapan {n}', { n: i + 1 }), oninput: e => { s.a[i] = e.target.value; ubah(); semak(); } })))));
      semak(); return el;
    }
    const kembali = h('button', { className: 'btn', textContent: tr('‹ Semua topik'), onclick: () => { if (bolehTinggal()) buka(null); } });
    // Guna semula soalan daripada topik lain
    const lain = S.sets.filter(t => t.id !== D.id && t.soalan.length), kotakLama = h('div', { className: 'bahagian' });
    function soalanLama(id) {
      const t = lain.find(x => x.id === id); if (!t) return kotakLama.replaceChildren();
      const ada = new Set(D.soalan.map(x => x.q.trim())), tanda = t.soalan.map(x => h('input', { type: 'checkbox', checked: !ada.has(x.q.trim()), onchange: kiraPilih }));
      const semua = h('input', { type: 'checkbox', onchange: e => { tanda.forEach(c => { c.checked = e.target.checked; }); kiraPilih(); } });
      const masuk = h('button', { className: 'btn utama', onclick: () => {
        const baru = salinSoalan(t.soalan.filter((_, i) => tanda[i].checked)); D.soalan.push(...baru); ubah(); lukis(); pilihLama.value = '';
        kotakLama.replaceChildren(status(tr('{n} soalan ditambah. Tekan Simpan topik untuk menyimpannya.', { n: baru.length })));
      } });
      function kiraPilih() { const n = tanda.filter(c => c.checked).length; masuk.textContent = tr('Tambah {n} soalan', { n }); masuk.disabled = !n; semua.checked = n === tanda.length; semua.indeterminate = n > 0 && n < tanda.length; }
      kotakLama.replaceChildren(h('div', { className: 'pilih-soalan' }, h('label', {}, semua, h('b', { textContent: tr('Pilih semua') })), t.soalan.map((x, i) => h('label', {}, tanda[i], h('span', { dir: arah(x.q) }, x.q, ada.has(x.q.trim()) && h('small', { className: 'nota', textContent: ' ' + tr('(sudah ada)') }))))), h('div', {}, masuk));
      kiraPilih();
    }
    const pilihLama = h('select', { onchange: e => soalanLama(e.target.value) }, h('option', { value: '', textContent: tr('Pilih topik…') }), lain.map(t => h('option', { value: t.id, textContent: tr('{tajuk} ({n} soalan)', { tajuk: t.tajuk, n: t.soalan.length }) })));
    const med = (label, k, sifat) => h('label', { className: 'medan' }, label, h('input', { value: D[k], ...sifat, oninput: e => { D[k] = e.target.value; ubah(); } }));
    // Muat naik
    const fail = h('input', { type: 'file', accept: '.xlsx,.xls,.csv,.docx,.pdf', hidden: true, onchange: e => { terima(e.target.files[0]); e.target.value = ''; } });
    const mu = h('div', { role: 'status' }), lepas = h('div', { className: 'lepas' }, h('p', { textContent: tr('Letakkan fail Excel, CSV, Word (.docx) atau PDF di sini') }), h('div', { className: 'bar' }, h('button', { className: 'btn', textContent: tr('Pilih fail'), onclick: () => fail.click() }), h('button', { className: 'btn', textContent: tr('Muat turun templat Excel'), onclick: e => buat(e.target, () => Import.tulisExcel('templat-soalan.xlsx', [[tr('Soalan'), [[tr('Soalan#1'), ...[1, 2, 3, 4].map(n => tr('Jawapan {n}', { n })), tr('Jawapan betul')], ['عين الموضوع: نامت رقية', 'نامت', 'رقية', 'النوم', '', 2], ['Ibu negara Malaysia ialah', 'Ipoh', 'Kuala Lumpur', 'Melaka', 'Kuching', 'B']]]]), x => mu.replaceChildren(x)) })), mu, fail);
    lepas.ondragover = e => { e.preventDefault(); lepas.classList.add('atasnya'); }; lepas.ondragleave = () => lepas.classList.remove('atasnya');
    lepas.ondrop = e => { e.preventDefault(); lepas.classList.remove('atasnya'); terima(e.dataTransfer.files[0]); };
    async function terima(f) {
      if (!f) return; mu.replaceChildren(status(tr('Membaca {f}…', { f: f.name })));
      try {
        const baru = await Import.baca(f), kurang = baru.filter(s => s.betul < 0).length;
        const topikBaru = () => { if (bolehTinggal()) { baru.forEach(s => { s.id = uid(); }); buka({ ...topikKosong(), tajuk: f.name.replace(/\.[^.]+$/, '').slice(0, 90), soalan: baru }, true); } };
        const masukkan = ganti => () => { if (ganti && !confirm(tr('Ganti semua soalan dalam topik "{t}"? Soalan lama topik ini akan hilang selepas disimpan.', { t: D.tajuk }))) return; baru.forEach(s => { s.id = uid(); }); D.soalan = ganti ? baru : [...D.soalan, ...baru]; ubah(); lukis(); mu.replaceChildren(status(tr('{n} soalan dimasukkan. Semak di bawah, kemudian tekan Simpan topik.', { n: baru.length }))); kira.scrollIntoView({ behavior: 'smooth' }); };
        mu.replaceChildren(h('p', { textContent: tr('{n} soalan ditemui dalam {f}.', { n: baru.length, f: f.name }) }), kurang ? status(tr('{n} soalan tiada jawapan betul. Soalan itu akan ditanda merah untuk anda pilih jawapannya.', { n: kurang }), true) : '',
          h('div', { className: 'bar' }, D.soalan.length ? h('button', { className: 'btn utama', textContent: tr('Jadikan topik baharu'), onclick: topikBaru }) : '', h('button', { className: D.soalan.length ? 'btn' : 'btn utama', textContent: tr('Tambah pada topik ini'), onclick: masukkan(false) }), D.soalan.length ? h('button', { className: 'btn', textContent: tr('Ganti semua soalan'), onclick: masukkan(true) }) : ''));
      } catch (e) { mu.replaceChildren(status(e.message, true)); }
    }
    const simpan = h('button', { className: 'btn utama', textContent: tr('Simpan topik'), onclick: () => {
      const i = D.soalan.findIndex(s => !lengkap(s));
      if (!D.tajuk.trim()) return m.replaceChildren(status(tr('Isi nama topik dahulu.'), true));
      if (!D.soalan.length) return m.replaceChildren(status(tr('Tambah sekurang-kurangnya satu soalan.'), true));
      if (i >= 0) { m.replaceChildren(status(tr('Soalan {n} belum lengkap. Isi sekurang-kurangnya dua jawapan dan pilih yang betul.', { n: i + 1 }), true)); senarai.children[i].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      buat(simpan, async () => {
        // Buang jawapan kosong tanpa mengubah jawapan yang betul
        const kirim = { ...D, soalan: D.soalan.map(s => { const a = s.a.map((t, i) => [t.trim(), i]).filter(x => x[0]); return { id: s.id, q: s.q, a: a.map(x => x[0]), betul: a.findIndex(x => x[1] === s.betul) }; }) };
        const { id } = await api('set.save', kirim); S.ubah = false; S.sets = (await api('boot')).sets; S.draf = klon(S.sets.find(s => s.id === id)); if (badan === isi) { soalan(); badan.querySelector('.simpan-bar').append(status(tr('Topik disimpan.'))); }
      }, x => m.replaceChildren(x));
    } });
    const padam = h('button', { className: 'btn bahaya', textContent: tr('Padam topik'), onclick: () => { if (confirm(tr('Padam topik "{t}" dan semua soalannya? Markah lama kekal.', { t: D.tajuk }))) buat(padam, async () => { await api('set.delete', { id: D.id }); S.ubah = false; S.draf = null; S.sets = (await api('boot')).sets; soalan(); }, x => m.replaceChildren(x)); } });
    isi.replaceChildren(h('div', {}, kembali), h('div', { className: 'bar' }, med(tr('Nama topik'), 'tajuk', { maxLength: 90, dir: 'auto' }), med(tr('Masa (saat)'), 'masa', { type: 'number', min: 10, max: 3600 }), med(tr('Beza tarikan untuk menang'), 'tarikan', { type: 'number', min: 1, max: 20 })),
      h('section', {}, h('h2', { textContent: tr('Muat naik soalan') }), lepas, h('details', {}, h('summary', { textContent: tr('Contoh susunan untuk Word dan PDF') }), h('pre', { textContent: tr('1. Ibu negara Malaysia ialah\nA. Ipoh\nB. Kuala Lumpur\nC. Melaka\nJawapan: B\n\nJawapan juga boleh disenaraikan di hujung fail:\nSkema Jawapan\n1. B\n2. A') }))),
      lain.length ? h('section', {}, h('h2', { textContent: tr('Guna semula soalan lama') }), h('label', { className: 'medan' }, tr('Ambil daripada topik'), pilihLama), kotakLama) : '',
      h('section', {}, kira, senarai, h('div', {}, h('button', { className: 'btn', textContent: tr('+ Tambah soalan'), onclick: () => { D.soalan.push({ id: uid(), q: '', a: [], betul: -1 }); ubah(); lukis(); senarai.lastChild.querySelector('textarea').focus(); } }))),
      h('div', { className: 'simpan-bar' }, simpan, D.id && S.sets.length > 1 && padam, m));
    lukis();
  }

  // ---------- Kata laluan ----------
  function akaun() {
    const m = h('div'), b = h('button', { className: 'btn utama', textContent: tr('Tukar kata laluan') }), lama = h('input', { type: 'password', autocomplete: 'current-password', required: true }), baru = h('input', { type: 'password', autocomplete: 'new-password', minLength: 10, required: true });
    badan.replaceChildren(h('form', { className: 'log', style: 'margin:0', onsubmit: e => { e.preventDefault(); buat(b, async () => { sessionStorage.setItem('tt-token', (await api('sandi.tukar', { lama: lama.value, baru: baru.value })).token); e.target.reset(); m.replaceChildren(status(tr('Kata laluan ditukar. Peranti lain perlu log masuk semula.'))); }, x => m.replaceChildren(x)); } },
      h('label', { className: 'medan' }, tr('Kata laluan semasa'), lama), h('label', { className: 'medan' }, tr('Kata laluan baharu'), baru), h('p', { className: 'nota', textContent: tr('Sekurang-kurangnya 10 aksara, dengan huruf dan nombor.') }), b, m));
  }

  if (masuk() && TT.sedia) mula().catch(e => logMasuk(e.code === 'AUTH' ? '' : e.message)); else logMasuk();
})();
