# Universal Noaniqlik va Verifikatsiya Web Platformasi (SLM)

ISO/IEC Guide 98-3 (GUM), ILAC-G8:09/2019, ISO/IEC 17025:2017, ISO 5725, ISO 11352 (Nordtest TR 537) va ISO 13528 asosida qurilgan ko‘p foydalanuvchili metrologiya platformasi.

## Uchta asosiy yo‘nalish
1. **Noaniqlik (GUM / Legacy):** 00–05 ishchi muhit, xavfsiz formula parser (`new Function` siz), `gost15588`, `density`, `power`, `root_sum` namunalari, `legacy` va `gum` rejimlari, ILAC-G8 qaror qoidasi, A4 chop maketi + QR-kod, `.xlsx` eksport.
2. **Qurilma verifikatsiyasi:** Ko‘p nuqtali tekshiruv (oddiy, himoya polosasi, ILAC-G8), Shewhart nazorat kartalari (Nelson qoidalari + grafik), qiyosiy taqqoslash (`En` va `z`).
3. **Metod verifikatsiyasi:** B1 takrorlanuvchanlik, B2 oraliq aniqlik (ANOVA), B3 to‘g‘rilik (bias/recovery/t/En), B4 chiziqlilik (regressiya grafigi + qoldiqlar), B5 LOD/LOQ, B6 Nordtest/ISO 11352 noaniqlik.

## HOLAT
- [x] 1-bosqich: `shared/` (safeFormula, stats, gumEngine legacy/gum, verification B1–B7/A1–A3) va **18/18 unit test PASS**.
- [x] 2-bosqich: Prisma v2 sxema + buzmaydigan migratsiyalar (`20261224120000_enums`, `20261224120100_platform_v2`) + `.env.example` + `docker-compose.yml`.
- [x] 3-bosqich: Express REST API, httpOnly cookie + JWT, rate limit, RBAC (`ADMIN`, `METROLOGIST`, `EXECUTOR`, `VIEWER`), public `/api/verify/:token`, `/api/dashboard`, `/api/audit`.
- [x] 4-bosqich: SLM Admin uslubidagi chap to‘q ko‘k menyu (`Dashboard`, `Yangi hisoblash`, `OPERATSIYALAR`: Noaniqlik / Verifikatsiya Metod / Verifikatsiya Qurilma / Nazorat kartalari, `KATALOG`: Shablonlar / Uskunalar / Mutaxassislar, `TIZIM`: Audit / Sozlamalar).
- [x] 5-bosqich: Qurilma verifikatsiyasi (A1/A3), Nazorat kartalari (A2, Recharts), Metod verifikatsiyasi (B1–B6, Recharts).
- [x] 6-bosqich: Unit testlar (18/18), backend `tsc` (0 xato), frontend `tsc && vite build` (0 xato).

## Serverda nima qilish kerak (qadamma-qadam)

1. Serverga kiring va loyiha papkasiga o‘ting:
```bash
ssh root@192.168.178.200
cd /var/www/uncertainty-web-platform
```

2. `.env` fayl yarating (agar yo‘q bo‘lsa) va kuchli qiymatlar yozing:
```bash
cp -n .env.example .env
nano .env
```
`POSTGRES_PASSWORD`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` qiymatlarini to‘ldiring.

3. Konteynerlarni qayta yig‘ib ishga tushiring (migratsiyalar avtomatik bajariladi):
```bash
docker compose up -d --build
```

4. Boshlang‘ich ADMIN, uskunalar, shablonlar va namuna bayonnomani kiriting:
```bash
docker compose exec backend npx tsx prisma/seed.ts
```

5. Ishlashini tekshiring:
```bash
curl http://localhost:4010/api/health
```
`{"ok":true,...}` qaytishi kerak.

## Portlar
- `db`: `5433:5432`
- `backend`: `4010:4000` (`/api`)
- `frontend`: `4173:80`
