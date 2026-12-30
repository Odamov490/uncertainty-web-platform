# Reja: test laboratoriyasining metrologik ta'minot tizimi

## Joriy holat (0-qadam xulosasi)
- Dastlabki kalkulyator: `frontend/public/kalkulyator.html` (hujjatda `docs/noaniqlik_SLM.html` deb atalgan, fayl bitta nusxada saqlanadi). Sinovlar shu fayldagi hisobni to'g'ridan-to'g'ri ishga tushirib, yangi yadro bilan solishtiradi.
- `/api/calc/verification` (`backend/src/services/verificationEngine.ts`) — uskunani ko'p nuqtada tekshirishning eski, mustaqil hisobi. `VerificationPanel` uning eski ekrani, hech bir sahifaga ulanmagan. Yangi modul: `shared/src/verification.ts` + `/api/verifications/*`. Yangi ekranlar uning o'rnini bosdi. Eski API ishlashda qoladi, `VerificationPanel` fayli ham o'zgarishsiz saqlangan, lekin hech qayerda ishlatilmaydi.
- Har bir laboratoriyaning alohida kabineti (`Laboratory`) saqlanadi: barcha yangi jadvallar ham `laboratoryId` bilan ajratiladi.

## Nomlar mosligi (ma'lumot yo'qolmasligi uchun jadvallar qayta nomlanmaydi)
| Hujjatda | Bazada |
|---|---|
| Equipment | EquipmentCatalog (yangi ustunlar qo'shiladi; `inventoryNo` = `code`) |
| MethodTemplate | FormulaTemplate |
| User.position | User.category |
| Protocol.number, inputs, measurements | Protocol.code, metaJson, ProtocolMeasurement |

## Migratsiya strategiyasi
1. Eski migratsiyalarga tegilmaydi. Yangi enum qiymati (`DUE_SOON`) alohida migratsiyada.
2. Faqat qo'shiladi: jadval yoki ustun o'chirilmaydi, yangi ustunlarda standart qiymat bor.
3. Eski bayonnomalar qaysi k qoidasi bilan hisoblangan bo'lsa (G.1-jadval), o'shanda qoladi.
4. Har migratsiya eski ma'lumotli bazada sinaladi, keyin commit qilinadi.

## Bosqichlar
1. Hisoblash yadrosi va nazorat sinovlari — `shared/`
2. Ma'lumotlar modeli, migratsiyalar, seed — `backend/prisma/`
3. API: auth, rollar, audit, sozlamalar, uskunalar, metrologik yozuvlar, etalonlar, normativ hujjatlar, joylar
4. Dizayn tizimi va ilova qobig'i, keyin shu bo'limlarning ekranlari
5. Kalkulyator, bayonnomalar, chop maketi, QR
6. Verifikatsiya ekranlari, nazorat kartalari
7. Avtomatik qoidalar, nomuvofiqlik va ta'sir, muhit jurnali, vakolatlar
8. Akkreditatsiya doirasi, nazorat rejasi, malaka sinovlari, hisobotlar, dasturiy ta'minot validatsiyasi
9. Yakuniy tekshiruv va README

Holat: README.md, "HOLAT" bo'limi.
