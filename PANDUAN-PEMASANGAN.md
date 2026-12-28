# Panduan Pemasangan: Tarik Tali Ilmu

## Bahagian 1: Database (Google Apps Script)

1. Buka https://script.google.com dan tekan **New project**.
2. Padam semua kod yang ada, kemudian tampal seluruh isi `Kode.gs`. Tekan **Save**.
3. Pada senarai fungsi di atas, pilih **setupAppEnvironment** dan tekan **Run**. Benarkan akses apabila diminta.
4. Buka **Execution log**. Salin **kata laluan panel guru** yang dipaparkan. Ia dipaparkan sekali sahaja.
   Fail "Database Tarik Tali Ilmu" kini ada dalam Google Drive anda, berserta 10 soalan asal.
5. Tekan **Deploy > New deployment**, pilih jenis **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Tekan **Deploy** dan salin URL yang berakhir dengan `/exec`.

## Bahagian 2: Sambungkan laman

Buka `js/config.js` dan gantikan `GANTI_DENGAN_URL_EXEC` dengan URL tadi. Kekalkan tanda petikan.

## Bahagian 3: GitHub Pages

Dalam repository: **Settings > Pages > Deploy from a branch**, pilih **main** dan **/ (root)**, kemudian **Save**.
`index.html` mesti berada di bahagian paling atas repository. Laman siap dalam 1 hingga 2 minit.

## Selepas dipasang

- Permainan: `index.html`. Panel guru: `guru.html`.
- Log masuk ke panel guru dan tukar kata laluan pada tab **Kata laluan**.
- Topik baharu: panel guru > **Soalan** > **+ Tambah topik**. Topik lama kekal tersimpan dan boleh dipilih semula di skrin permainan.
- Tukar bahasa paparan (Melayu, Arab, Inggeris): menu bahasa di skrin mula atau di atas panel guru. Soalan kekal dalam bahasa asal ia ditulis.
- Watak: tekan **Lelaki** atau **Perempuan** di atas setiap pasukan. Kedua-dua pasukan boleh memilih jenis yang sama; satu pasukan tidak boleh bercampur.
- Grafik: menu **Grafik** di skrin mula. **Automatik** memilih 3D atau 2D mengikut kemampuan komputer. Jika permainan tersekat-sekat, pilih **3D ringan** atau **2D biasa**.
- Terlupa kata laluan: jalankan fungsi `resetKataLaluan` dalam Apps Script dan lihat log.
- Jika `Kode.gs` diubah: **Deploy > Manage deployments > Edit > New version**. URL kekal sama.
- Jangan kongsi fail Google Sheets atau projek Apps Script dengan murid.
