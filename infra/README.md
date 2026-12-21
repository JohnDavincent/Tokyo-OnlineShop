# Backend lokal dengan Docker

Stack ini menjalankan discovery-server (Eureka), user-services, product-services,
cart-services, transaction-services, payment-services, PostgreSQL, dan Kafka.
`common` adalah library bersama yang ikut dikompilasi, bukan container tersendiri.
Frontend tetap dijalankan dengan Next.js di komputer Anda.

## 1. Persiapan

- Jalankan Docker Desktop dengan Linux containers dan tunggu Engine siap.
- Pastikan `docker version` menampilkan bagian Client dan Server.
- Sediakan sekitar 6–8 GB RAM untuk Docker Desktop saat seluruh stack berjalan.
- Jalankan perintah berikut dari root repository `Tokyo-OnlineShop`.
- Hentikan proses Java dari IDE yang menggunakan port 5001, 5002, 5004, 5100,
  5101, atau 8761 agar tidak bentrok dengan container.

Opsional: salin konfigurasi development jika ingin mengubah nilainya.
Jangan menimpa file `.env` yang sudah Anda isi.

```powershell
Copy-Item infra/.env.example infra/.env
```

Compose sudah menyediakan nilai default development, sehingga langkah salin ini
bisa dilewati. Password dan JWT dalam contoh hanya untuk lingkungan lokal.

## 2. Build dan jalankan semua service

```powershell
docker compose -f infra/docker-compose.yml up -d --build --wait --wait-timeout 300
docker compose -f infra/docker-compose.yml ps -a
```

Build pertama mengunduh image Java, PostgreSQL, Kafka, Maven, dan dependency Java.
Java/Maven tidak harus terpasang di Windows karena build terjadi dalam container.
Satu Dockerfile di `Backend/Dockerfile` dipakai semua service dengan argumen
`SERVICE` yang berbeda. Stage kompilasi bersama dapat digunakan ulang oleh Docker.

Urutan startup menunggu PostgreSQL siap, lalu `db-init` membuat lima schema secara
idempotent. Hibernate membuat tabel dengan konfigurasi `ddl-auto: update` yang
sudah ada. Eureka dan service yang menjadi dependensi ditunggu sebelum service
pemanggil dimulai. Kafka memiliki pemeriksaan broker sendiri.

Status `db-init` berupa `Exited (0)` adalah normal: tugasnya selesai membuat schema.
Healthcheck Java memeriksa port HTTP yang terbuka, bukan seluruh alur bisnis.

## 3. Jalankan frontend

```powershell
Set-Location Frontend/tokyogo-frontend
npm install
npm run dev
```

Buka `http://localhost:3000`. CORS backend saat ini mengizinkan origin ini;
pastikan Next.js memakai port 3000 dan akses melalui hostname `localhost`.
Konfigurasi frontend di `services/config.ts` sudah menggunakan port berikut:

- User/auth: `http://localhost:5100`
- Product: `http://localhost:5001`
- Cart: `http://localhost:5002`
- Transaction: `http://localhost:5004`
- Payment: `http://localhost:5101`
- Dashboard Eureka: `http://localhost:8761`

## Database dan jaringan

Compose menggunakan PostgreSQL lokal secara default. Konfigurasi datasource di
`application.yaml/yml` berlaku saat menjalankan Java dari IDE tanpa override.

Untuk menggunakan database Supabase yang sudah memiliki schema Tokyo GO, ambil
host, port, database, dan username dari **Connect → Session pooler**. Simpan
sertifikat CA dari **Database Settings → SSL Configuration** sebagai
`infra/supabase-ca.pem`. Simpan pengaturan berikut di `infra/.env.supabase`.
File kredensial dan sertifikat diabaikan oleh Git.

```dotenv
SUPABASE_JDBC_URL='jdbc:postgresql://<pooler-host>:5432/postgres?sslmode=verify-full&sslrootcert=/run/tokyo-db/supabase-ca.pem'
SUPABASE_DB_USER='<pooler-username>'
SUPABASE_DB_PASSWORD='<database-password>'
```

```powershell
docker compose --env-file infra/.env.supabase -f infra/docker-compose.yml -f infra/docker-compose.supabase.yml up -d --wait --wait-timeout 300
python scripts/verify_store.py health
```

Kelima service menggunakan database Supabase yang sama. Saat startup, Hibernate
memvalidasi schema yang ada. Seeder akun lokal dan inisialisasi SQL Spring
dinonaktifkan untuk Supabase. Gunakan kembali perintah Compose tanpa file
override untuk beralih ke database lokal.

Database lokal mulai kosong; data produk, kategori, akun, alamat, dan transaksi
dari Supabase tidak otomatis disalin. Registrasikan akun dan isi data development
melalui API. `dump.sql` tidak diimpor otomatis karena merupakan snapshot lama dan
tidak mencakup semua schema saat ini.

Koneksi database dari aplikasi desktop seperti DBeaver menggunakan host
`localhost`, port `5433`, database `tokyo_db`, user `admin`, dan password
`tokyo-local-password`, kecuali diubah lewat `infra/.env`.

Di jaringan container, PostgreSQL menggunakan `postgres:5432`, Kafka menggunakan
`kafka:19092`, dan Java saling memanggil lewat nama service. Dari Windows, Kafka
dapat diakses melalui `localhost:9092`. Port dipublikasikan hanya ke loopback lokal.

Feign client menerima `SERVICES_PRODUCT_URL`, `SERVICES_CART_URL`, dan
`SERVICES_USER_URL` dari Compose. Ketika dijalankan lewat IDE tanpa environment
tersebut, default tetap menggunakan `localhost` dengan port masing-masing service.

Volume `pgdata_dev` dan `kafkadata_dev` menyimpan data lokal baru. Volume lama
`pgdata`/`kafkadata` dari konfigurasi sebelumnya tidak dihapus atau dimigrasikan.
Setelah database diinisialisasi, mengubah `POSTGRES_PASSWORD` dalam `.env` tidak
mengubah password role database yang sudah tersimpan; gunakan kredensial yang
sesuai atau ubah password role di PostgreSQL terlebih dahulu.

Upload product-service disimpan di volume `product_uploads` pada `/app/uploads`.
Penyajian gambar upload melalui URL frontend masih membutuhkan pengaturan media
tersendiri; volume ini belum dibagikan ke folder `public` Next.js.

## Log, rebuild, dan berhenti

```powershell
# Log satu service, termasuk stack trace jika startup gagal.
docker compose -f infra/docker-compose.yml logs --tail 100 user-services

# Log semua service secara langsung; Ctrl+C hanya keluar dari tampilan log.
docker compose -f infra/docker-compose.yml logs -f

# Sesudah mengubah source backend, build ulang dan perbarui container.
docker compose -f infra/docker-compose.yml up -d --build --wait --wait-timeout 300

# Hentikan dan hapus container/network, data volume tetap disimpan.
docker compose -f infra/docker-compose.yml down
```

Tidak ada hot reload source Java dalam konfigurasi ini; perubahan perlu rebuild.
Jangan tambahkan `-v` pada `down` kecuali memang ingin menghapus data lokal.
Konfigurasi ini ditujukan untuk development lokal.
