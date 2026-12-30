# Universal Noaniqlik va Verifikatsiya Web Platformasi (SLM)

ISO/IEC Guide 98-3 (GUM), ILAC-G8:09/2019, ISO/IEC 17025:2017, ISO 5725, ISO 11352 (Nordtest TR 537) va ISO 13528 asosida qurilgan ko‘p foydalanuvchili metrologiya platformasi.

## Tuzilishi
- **Ochiq qism:** bosh sahifa (`/`), bepul kalkulyator (`/kalkulyator.html`, dastlabki HTML o‘zgarishsiz), QR orqali hujjat tekshirish (`/verify/:token`).
- **Laboratoriya kabineti:** har bir laboratoriya `/register` orqali o‘z kabinetini ochadi. Hujjat, uskuna, shablon, xodim va audit yozuvlari faqat shu laboratoriyaga ko‘rinadi.
- **Platforma administratori:** laboratoriyalar ro‘yxatini va umumiy sonlarni ko‘radi, kabinetni to‘xtata oladi. Hujjatlar unga ochilmaydi.

## Modullar
1. **Noaniqlik (GUM):** formula, uskunalar, o‘lchashlar, korrelyatsiya, qaror qoidasi, byudjet, Monte-Karlo tekshiruvi, versiyalar, PDF, Excel, A4 chop shakli, QR.
2. **Uskunalar:** reestr, pasport, tasdiqlash yozuvlari va sertifikat fayllari, muddatlar kalendari, etalonlar va CRM.
3. **Verifikatsiya:** qurilma (ko‘p nuqtali tekshiruv, etalon bilan taqqoslash) va metod (B1–B7), nazorat kartalari.
4. **Metodlar:** metodlar, noaniqlik byudjetlari, akkreditatsiya doirasi, xodimlar vakolati, normativ hujjatlar.
5. **Nazorat:** nazorat rejasi (7.7), malaka sinovlari, muhit jurnali, nomuvofiqlik va ta’sirni baholash.
6. **Hisobotlar va sozlamalar:** 6 ta hisobot, dasturiy ta’minot validatsiyasi (7.11), audit, xodimlar.

## Rollar bo‘yicha qisqa qo‘llanma
**Administrator.** Sozlamalarda laboratoriya rekvizitlarini to‘ldiring, xodimlarni qo‘shing, tasdiqlash turlari va eslatma kunlarini belgilang. Yangi versiya chiqqanda “Dasturiy ta’minot validatsiyasi”ni ishga tushiring.

**Metrolog, tekshiruvchi.** Uskunalar va ularning tasdiqlash yozuvlarini kiriting, sertifikat faylini biriktiring. Xodimlarga vakolat bering. Tekshiruvga kelgan hujjatlarni tasdiqlang yoki qaytaring. Qurilma “yaroqsiz” deb tasdiqlansa, u bloklanadi va nomuvofiqlik ochiladi: ro‘yxatdagi har bir hujjat bo‘yicha qaror yozing, keyin yoping.

**Ijrochi, muhandis.** “Yangi hisoblash”da metodni tanlang yoki noldan boshlang, o‘lchashlarni kiriting (Excel’dan nusxalab qo‘ysa bo‘ladi), “Tekshiruvga yuborish”ni bosing. Muhit jurnalini shu yerda to‘ldirasiz.

**Kuzatuvchi.** Hamma yozuvni ko‘radi va chop etadi, o‘zgartira olmaydi.

Faqat qoralama tahrirlanadi. Tasdiqlangan bayonnomani o‘zgartirish uchun sabab yozib yangi versiya ochiladi.

## Testlar
```bash
cd backend
npm test                    # hisoblash sinovlari
npm run test:integration    # laboratoriyalar izolyatsiyasi va avtomatik qoidalar; DATABASE_URL faqat vaqtinchalik test bazasi bo‘lsin
```

## Serverda nima qilish kerak

**1–3-qadamlarni `main` ga push qilishdan OLDIN bajaring.** Push’dan keyin server 2 daqiqa ichida o‘zi yangilanadi va migratsiyalarni o‘zi bajaradi.

1. Loyiha papkasiga o‘ting va bazaning zaxira nusxasini oling:
```bash
cd /var/www/uncertainty-web-platform
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > ~/uncertainty-backup-$(date +%F).sql
ls -lh ~/uncertainty-backup-*.sql
```
Fayl hajmi 0 bo‘lmasin.

2. `.env` borligini tekshiring. Bo‘lmasa, namunadan yarating:
```bash
ls -l .env || cp .env.example .env
nano .env
```

| O‘zgaruvchi | Izoh |
|---|---|
| `POSTGRES_PASSWORD` | **Bazaning hozirgi paroli.** Baza allaqachon yaratilgan, shuning uchun bu yerda yangi parol yozilsa, backend bazaga ulana olmaydi. Avval parol berilmagan bo‘lsa, bu qatorni o‘chirib qo‘ying va 6-qadamda almashtiring |
| `JWT_SECRET` | Majburiy, kamida 16 belgi. `openssl rand -hex 32`. Bor bo‘lsa o‘zgartirmang |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULLNAME` | Birinchi administrator |
| `ALLOW_REGISTRATION` | `false` bo‘lsa, yangi laboratoriyalar o‘zi ro‘yxatdan o‘ta olmaydi |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_LAB_CODE` | Ixtiyoriy eslatmalar. Bo‘sh bo‘lsa o‘chiq |

3. Sozlama to‘g‘ri o‘qilishini tekshiring (hech narsa chiqmasa, hammasi joyida):
```bash
docker compose config -q
```

4. O‘zgarishlarni `main` ga push qiling va 3–5 daqiqa kuting. Yuklangan fayllar uchun `uploads` volume o‘zi yaratiladi. Keyin tekshiring:
```bash
docker compose ps
docker compose logs --tail=50 backend
curl http://localhost:4010/api/health
```
`{"ok":true,...}` qaytishi kerak.

5. Administrator va boshlang‘ich ma’lumotlar (qayta ishga tushirish xavfsiz, mavjud administrator paroli o‘zgarmaydi):
```bash
docker compose exec backend npx tsx prisma/seed.ts
```

6. Baza paroli hali standart bo‘lsa, almashtiring. Avval yangi parol yarating, keyin uni bazada o‘rnating va o‘sha qiymatni `.env` dagi `POSTGRES_PASSWORD` ga yozing:
```bash
openssl rand -hex 24
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\password"'
nano .env
docker compose up -d
```

`docker compose down -v` buyrug‘ini **ishlatmang**: u baza va yuklangan fayllarni o‘chiradi.

Zaxiraga `uploads` volume’ni ham qo‘shing:
```bash
docker compose exec -T backend tar czf - -C /data uploads > ~/uploads-$(date +%F).tar.gz
```

## Portlar
- `db`: `5433:5432`
- `backend`: `4010:4000` (`/api`)
- `frontend`: `4173:80`

## HOLAT
Sana: 2026-12-30. Tarmoq: `metrologiya-platformasi`.

**Tayyor:** 1–9-ishlarning hammasi: hisoblash yadrosi va nazorat sinovlari, migratsiyalar, API, dizayn tizimi, barcha ekranlar, avtomatik qoidalar, hisobotlar, validatsiya.

**Tekshirilmagan:**
- `docker compose up --build`: ishlab chiqilgan kompyuterda Docker yo‘q.
- Telegram xabari haqiqiy token bilan yuborib ko‘rilmagan.

**Qisman yoki qilinmagan:**
- Rus va ingliz tillari yo‘q. Matnlar bitta faylda: `frontend/src/i18n/uz.ts`.
- Tasdiqlash turlarining davriyligi (365 kun) vaqtinchalik qiymat, metrolog tasdiqlashi kerak.
- Eski `VerificationPanel` va `/api/calc/verification` saqlangan, lekin ekranlarda ishlatilmaydi.
