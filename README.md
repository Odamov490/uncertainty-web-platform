# Universal Noaniqlik va Verifikatsiya Web Platformasi

ISO/IEC Guide 98-3 (GUM), ILAC-G8:09/2019 hamda **Verifikatsiya (metod va qurilma)** hisob-kitoblarini o‘z ichiga olgan to‘liq **Frontend (React + Vite + Tailwind)** va **Backend (Node.js + Express + Prisma + PostgreSQL)** loyihasi.

## Arxitektura
- `backend/` — Express REST API, GUM/ILAC-G8/Verifikatsiya hisoblash dvigateli, safe math parser, Prisma schema, bayonnoma saqlash va JSON/CSV eksport.
- `frontend/` — React + TypeScript + Vite + Tailwind interfeysi:
  - **00. Bayonnoma ma'lumotlari** va ijrochilar (toifa bo‘yicha tartiblash)
  - **01. Model (formula)** + matematik klaviatura + jonli preview
  - **01B. O‘lchov uskunalari** + **02. Kirish o‘lchashlari** + **03. Korrelyatsiya**
  - **04. Hisoblash natijalari** (ISO/IEC Guide 98-3)
  - **05. Me'yoriy talablar va qaror qabul qilish (ILAC-G8 / ППР)** + *Sinov natijasi* qatori + chop etish/PDF ko‘rinishi
  - **06. Verifikatsiya (Metod va Qurilma)** — bias/tiklanish, aniqlik/RSD, LOD/LOQ, linearity, En ratio, Zeta score, U95/TUR, avtomatik XULOSA
- `docker-compose.yml` — PostgreSQL, Backend va Frontend konteynerlari.

## Ishga tushirish (Docker Compose)
```bash
docker compose up -d --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api/health`

## Lokal ishga tushirish
### Backend
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```
### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
