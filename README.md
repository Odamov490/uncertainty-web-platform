# Universal Noaniqlik va Verifikatsiya Web Platformasi (SLM)

ISO/IEC Guide 98-3 (GUM), ILAC-G8:09/2019, ISO/IEC 17025:2017, ISO 5725, ISO 11352 (Nordtest TR 537) va ISO 13528 asosida qurilgan ko‘p foydalanuvchili metrologiya platformasi.

## Tuzilishi
- **Ochiq qism:** bosh sahifa (`/`), bepul kalkulyator (`/kalkulyator.html`, dastlabki HTML o‘zgarishsiz), QR orqali hujjat tekshirish (`/verify/:token`).
- **Laboratoriya kabineti:** har bir laboratoriya `/register` orqali o‘z kabinetini ochadi. Hujjat, uskuna, shablon, xodim va audit yozuvlari faqat shu laboratoriyaga ko‘rinadi.
- **Platforma administratori:** laboratoriyalar ro‘yxatini va umumiy sonlarni ko‘radi, kabinetni to‘xtata oladi. Hujjatlar unga ochilmaydi.

## Modullar
1. **Noaniqlik (GUM):** formula, uskunalar, o‘lchashlar, korrelyatsiya, ILAC-G8 qarori, byudjet, Monte-Karlo tekshiruvi, versiyalar, PDF, Excel, chop etish.
2. **Metod verifikatsiyasi:** takrorlanuvchanlik, oraliq aniqlik, to‘g‘rilik, chiziqlilik, LOD/LOQ, noaniqlik (B1–B6).
3. **Qurilma verifikatsiyasi:** ko‘p nuqtali tekshiruv, etalon bilan taqqoslash. Yaroqsiz deb tasdiqlansa, uskuna bloklanadi.
4. **Uskunalar reestri, nazorat kartalari, malaka sinovlari** (z, z′, En).

## Rollar
| Rol | Huquq |
|---|---|
| Administrator | Hammasi, xodimlar va rekvizitlar |
| Metrolog, tekshiruvchi | Yaratish, tasdiqlash, qaytarish, yangi versiya ochish |
| Ijrochi, muhandis | Yaratish va tekshiruvga yuborish |
| Kuzatuvchi | Faqat o‘qish |

Faqat qoralama tahrirlanadi. Tasdiqlangan bayonnomani o‘zgartirish uchun sabab yozib yangi versiya ochiladi.

## Testlar
```bash
cd backend
npm test                    # hisoblash testlari
npm run test:integration    # laboratoriyalar izolyatsiyasi; DATABASE_URL faqat vaqtinchalik test bazasi bo‘lsin
```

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
`POSTGRES_PASSWORD`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` qiymatlarini to‘ldiring. `JWT_SECRET` majburiy: u bo‘lmasa yoki namunadagidek qolsa, backend ishga tushmaydi. Tasodifiy qiymat: `openssl rand -hex 32`.

3. Avval bazaning zaxira nusxasini oling, chunki yangi migratsiya mavjud yozuvlarni “SLM” laboratoriyasiga biriktiradi:
```bash
docker compose exec db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > backup.sql
```
Keyin konteynerlarni qayta yig‘ib ishga tushiring (migratsiyalar avtomatik bajariladi):
```bash
docker compose up -d --build
```

4. Boshlang‘ich ma’lumotlarni kiriting. `ADMIN_EMAIL` egasi platforma administratori bo‘ladi:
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
