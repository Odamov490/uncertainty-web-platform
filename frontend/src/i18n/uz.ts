/**
 * Every interface text, in Uzbek (Latin).
 * For another language, add a file with the same shape (`I18nDict`) and switch the export of `t`.
 */
export const uz = {
  appName: "Metrologiya platformasi",
  appLead: "Test laboratoriyasining metrologik ta’minoti",

  common: {
    save: "Saqlash", saving: "Saqlanmoqda", saved: "Saqlandi", cancel: "Bekor qilish", close: "Yopish", edit: "Tahrirlash", delete: "O‘chirish",
    deleted: "O‘chirildi", add: "Qo‘shish", create: "Yaratish", retry: "Qayta yuklash", search: "Qidirish", actions: "Amallar", more: "Yana",
    back: "Orqaga", all: "Hammasi", yes: "Ha", no: "Yo‘q", choose: "Tanlang", none: "Tanlanmagan", open: "Ochish", print: "Chop etish",
    previous: "Oldingi sahifa", next: "Keyingi sahifa", loading: "Yuklanmoqda", notes: "Izoh", date: "Sana", status: "Holat", name: "Nomi",
    code: "Raqami", unit: "Birligi", total: "Jami", details: "Batafsil", copy: "Nusxalash", copied: "Nusxalandi", number: "Raqam", person: "Xodim",
    nothingFound: "Hech narsa topilmadi", nothingFoundHint: "Qidiruv so‘zini yoki filtrni o‘zgartirib ko‘ring.",
    offline: "Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.", requestFailed: "So‘rov bajarilmadi",
    tooLarge: "Fayl juda katta. 10 MB gacha bo‘lgan fayl yuklang.", required: "Bu maydonni to‘ldiring", notNumber: "Son kiriting, masalan 0,36",
    reasonHint: "Kamida 3 ta belgi. Sabab audit jurnalida saqlanadi.", deleteTitle: "O‘chirilsinmi?", deleteBody: "Bu amalni qaytarib bo‘lmaydi.",
    unsaved: "Saqlanmagan o‘zgarishlar bor", daysLeft: "kun qoldi", daysOver: "kun o‘tdi", today: "bugun", notSet: "belgilanmagan",
    noAccess: "Bu sahifa uchun ruxsatingiz yetarli emas", noAccessHint: "Kerak bo‘lsa, laboratoriya administratoriga murojaat qiling.",
    error: "Sahifada xato yuz berdi", errorHint: "Sahifani yangilang. Xato takrorlansa, administratorga xabar bering.", reload: "Sahifani yangilash",
    skip: "Asosiy qismga o‘tish",
  },

  nav: {
    dashboard: "Bosh sahifa",
    calc: "Hisoblash", newCalc: "Yangi hisoblash", protocols: "Bayonnomalar",
    verification: "Verifikatsiya", eqVerification: "Qurilma", meVerification: "Metod", controlCharts: "Nazorat kartalari",
    equipment: "Uskunalar", registry: "Reestr", confirmations: "Metrologik tasdiqlash", calendar: "Reja kalendari",
    materials: "Etalonlar va CRM",
    methods: "Metodlar", methodRegistry: "Metodlar reestri", budgets: "Noaniqlik byudjetlari", scope: "Akkreditatsiya doirasi",
    control: "Nazorat", qcPlan: "Nazorat rejasi", proficiency: "Malakani sinash", environment: "Muhit jurnali",
    nonconformities: "Nomuvofiqliklar", authorizations: "Xodimlar vakolati", documents: "Normativ hujjatlar", reports: "Hisobotlar",
    settings: "Sozlamalar", platform: "Laboratoriyalar", menu: "Menyu", collapse: "Menyuni yig‘ish", expand: "Menyuni ochish",
    logout: "Chiqish", profile: "Mening profilim", light: "Yorug‘ rejim", dark: "Qorong‘i rejim", notifications: "Bildirishnomalar",
    noNotifications: "Yangi bildirishnoma yo‘q", readAll: "Hammasini o‘qilgan deb belgilash",
  },

  roles: { ADMIN: "Administrator", METROLOGIST: "Metrolog", REVIEWER: "Tekshiruvchi", ENGINEER: "Muhandis", EXECUTOR: "Ijrochi", VIEWER: "Kuzatuvchi" } as Record<string, string>,

  status: {
    DRAFT: "Qoralama", REVIEW: "Tekshiruvda", APPROVED: "Tasdiqlangan", ARCHIVED: "Arxivda", CANCELLED: "Bekor qilingan", REPLACED: "Almashtirilgan",
    ACTIVE: "Yaroqli", DUE_SOON: "Muddati yaqin", EXPIRED: "Muddati o‘tgan", BLOCKED: "Bloklangan", RETIRED: "Hisobdan chiqarilgan", DEPLETED: "Tugagan",
    SUSPENDED: "To‘xtatilgan", VERIFIED: "Verifikatsiyadan o‘tgan", NOT_VERIFIED: "Verifikatsiya qilinmagan", PLANNED: "Rejada",
    MUVOFIQ: "Muvofiq", NOMUVOFIQ: "Nomuvofiq", MUVOFIQ_EMAS: "Muvofiq emas", SHARTLI: "Shartli", YAROQLI: "Yaroqli", YAROQSIZ: "Yaroqsiz",
    QONIQARLI: "Qoniqarli", SHUBHALI: "Shubhali", QONIQARSIZ: "Qoniqarsiz",
    OPEN: "Ochiq", ASSESSING: "Baholanmoqda", CLOSED: "Yopilgan", OCHIQ: "Harakat kerak", BAJARILMOQDA: "Bajarilmoqda", YOPILDI: "Yopildi",
  } as Record<string, string>,

  actions: { submit: "Tekshiruvga yuborish", approve: "Tasdiqlash", reject: "Qoralamaga qaytarish", duplicate: "Nusxa olish", newVersion: "Yangi versiya ochish", cancelDoc: "Hujjatni bekor qilish", archive: "Arxivlash", excel: "Excel", pdf: "PDF yuklab olish" },

  form: {
    code: "Shakl kodi", version: "Versiya", date: "Sana", page: "Bet", signature: "imzo", performed: "Bajardi", approved: "Tasdiqladi", accreditation: "Akkreditatsiya №", verifyQr: "Hujjatni tekshirish", notApproved: "Tasdiqlanmagan hujjat",
  },

  auth: {
    login: "Kirish", register: "Ro‘yxatdan o‘tish", email: "Email", password: "Parol", passwordHint: "Kamida 8 ta belgi", labName: "Laboratoriya nomi",
    labCode: "Qisqa kod", labCodeHint: "2–8 ta lotin harfi yoki raqam, masalan SLM", accreditation: "Akkreditatsiya raqami", fullName: "Ism-familiya", position: "Lavozim (toifa)",
    noAccount: "Laboratoriyangiz hali ro‘yxatdan o‘tmaganmi?", haveAccount: "Hisobingiz bormi?", welcome: "Laboratoriya kabinetiga kirish", registerTitle: "Laboratoriya kabinetini ochish",
    registerLead: "Har bir laboratoriya ma’lumoti alohida saqlanadi. Siz kabinet administratori bo‘lasiz.", closed: "Ochiq ro‘yxatdan o‘tish yopilgan. Administratorga murojaat qiling.",
  },

  landing: {
    title: "O‘lchash natijasiga ishonch asosi", lead: "Uskuna, metod, noaniqlik va natijalar nazorati bitta tizimda. ISO/IEC 17025 talablariga mos ish tartibi.",
    enter: "Kabinetga kirish", calculator: "Oddiy kalkulyator",
    items: [
      ["Uskunalar va izlanuvchanlik", "Kalibrlash muddatlari, sertifikatlar va reja kalendari. Yaroqsiz uskuna avtomatik bloklanadi."],
      ["Qurilma va metod verifikatsiyasi", "Ko‘p nuqtali tekshiruv, takrorlanuvchanlik, to‘g‘rilik, chiziqlilik, LOD va LOQ."],
      ["O‘lchash noaniqligi", "Istalgan formula, korrelyatsiya, qaror qoidasi va QR-kodli bayonnoma."],
      ["Ta’sirni baholash", "Uskuna yaroqsiz chiqsa, u ishlatilgan barcha hujjatlar ro‘yxati darhol tayyor bo‘ladi."],
    ],
    sample: "Namuna: bosimga mustahkamlik",
  },

  verify: {
    title: "Hujjatni tekshirish", ok: "Hujjat ro‘yxatda bor va tasdiqlangan", notApproved: "Hujjat topildi, lekin hali tasdiqlanmagan", cancelled: "Hujjat bekor qilingan", notFound: "Bunday hujjat topilmadi",
    notFoundHint: "Havola yoki QR-kod to‘liq o‘qilganini tekshiring.", kind: "Hujjat turi", subject: "Mavzu", conclusion: "Xulosa", laboratory: "Laboratoriya", approvedAt: "Tasdiqlangan sana",
    kinds: { PROTOCOL: "Noaniqlik bayonnomasi", EQUIPMENT_VERIFICATION: "Qurilma verifikatsiyasi", METHOD_VERIFICATION: "Metod verifikatsiyasi" } as Record<string, string>,
  },

  dashboard: {
    title: "Bosh sahifa", hello: "Xush kelibsiz", tasks: "Bugungi vazifalar", noTasks: "Kutilayotgan vazifa yo‘q", noTasksHint: "Yangi muddat yoki tekshiruv paydo bo‘lsa, shu yerda ko‘rinadi.",
    review: "Tekshiruvni kutmoqda", dueEquipment: "Uskuna muddatlari", dueMaterials: "Etalon va CRM muddatlari", controlAlerts: "Nazorat kartasidagi ogohlantirishlar", openCases: "Ochiq nomuvofiqliklar", dueQc: "Nazorat ishlari",
    equipmentState: "Uskunalar holati", scope: "Doira qamrovi", scopeHint: "ko‘rsatkich verifikatsiyadan o‘tgan", scopeEmpty: "Doira hali kiritilmagan", fillScope: "Doirani kiritish", blocked: "Bloklangan uskunalar",
    recent: "Oxirgi bayonnomalar", month: "Shu oyda", noRecent: "Hali bayonnoma yo‘q",
  },

  equipment: {
    title: "Uskunalar reestri", lead: "O‘lchash vositalari, sinov uskunalari va yordamchi jihozlar.", add: "Uskuna qo‘shish", editTitle: "Uskunani tahrirlash", empty: "Reestr hali bo‘sh", emptyHint: "Birinchi uskunani kiriting: keyin unga sertifikat, verifikatsiya va bayonnomalar bog‘lanadi.",
    code: "Inventar raqami", name: "Nomi", category: "Toifasi", manufacturer: "Ishlab chiqaruvchi", model: "Modeli", serial: "Zavod raqami", range: "O‘lchash diapazoni", unit: "Birligi", error: "Xatolik (U)", errorMode: "Xatolik turi", absolute: "mutlaq", percent: "foiz, %",
    resolution: "Bo‘lim qiymati (rezolyutsiya)", param: "Kattalik belgisi", paramHint: "Formuladagi belgi, masalan F. Kalkulyator shu bo‘yicha qo‘yadi.", location: "Joylashgan xona", responsible: "Mas’ul xodim", commissioned: "Foydalanishga topshirilgan", stateControl: "Davlat metrologik nazoratiga kiradi",
    interval: "Verifikatsiya davriyligi, kun", certificate: "Sertifikat", validUntil: "Tasdiqlash muddati", nextVerification: "Keyingi verifikatsiya", nearest: "Yaqin muddat", lastVerified: "Oxirgi verifikatsiya",
    categories: { MEASURING_INSTRUMENT: "O‘lchash vositasi", TESTING_EQUIPMENT: "Sinov uskunasi", AUXILIARY: "Yordamchi jihoz" } as Record<string, string>,
    passport: "Uskuna pasporti", main: "Asosiy ma’lumot", records: "Metrologik tasdiqlash", verifications: "Verifikatsiyalar", charts: "Nazorat kartalari", protocols: "Bayonnomalar", cases: "Nomuvofiqliklar", history: "Hodisalar jurnali",
    verify: "Verifikatsiya boshlash", block: "Bloklash", unblock: "Blokdan chiqarish", retire: "Hisobdan chiqarish", restore: "Hisobga qaytarish", blockBody: "Bloklangan uskuna bilan bayonnoma tasdiqlash uchun sabab yozish talab qilinadi.", unblockBody: "Uskuna yaroqli ekaniga ishonch hosil qilgan bo‘lsangiz, davom eting.",
    retireBody: "Uskuna ro‘yxatda qoladi, lekin muddatlari kuzatilmaydi.", blockedAlert: "Uskuna bloklangan", blockedHint: "Yaroqli deb tasdiqlangan verifikatsiyadan keyin blok avtomatik olinadi.",
    noRecords: "Tasdiqlash yozuvi yo‘q", noRecordsHint: "Kalibrlash, qiyoslash yoki attestatsiya natijasini kiriting.", noVerifications: "Verifikatsiya qilinmagan", noCharts: "Nazorat kartasi yo‘q", noProtocols: "Bayonnomalarda ishlatilmagan", noCases: "Nomuvofiqlik qayd etilmagan", noHistory: "Hodisa yo‘q",
    certificateFile: "Sertifikat faylini ochish",
  },

  confirmations: {
    title: "Metrologik tasdiqlash", lead: "Kalibrlash, qiyoslash, attestatsiya va ichki tasdiqlash yozuvlari.", add: "Yozuv qo‘shish", editTitle: "Yozuvni tahrirlash", empty: "Tasdiqlash yozuvlari yo‘q", emptyHint: "Sertifikat olganingizda yozuv qo‘shing, muddat avtomatik hisoblanadi.",
    equipment: "Uskuna", type: "Tasdiqlash turi", performedBy: "Bajargan tashkilot", certificateNo: "Sertifikat raqami", performedAt: "Bajarilgan sana", validUntil: "Amal qilish muddati", validHint: "Bo‘sh qoldirilsa, tur davriyligidan hisoblanadi", conformity: "Xulosa",
    notConforming: "“Muvofiq emas” xulosasi uskunani bloklaydi va nomuvofiqlik ochadi.", file: "Sertifikat fayli", fileHint: "PDF, PNG yoki JPG, 10 MB gacha", openFile: "Faylni ochish", upload: "Fayl yuklash", uploaded: "Fayl yuklandi", correction: "Tuzatma qiymatlari", point: "Nuqta", corr: "Tuzatma", unc: "Noaniqlik", addRow: "Qator qo‘shish",
  },

  calendar: { title: "Reja kalendari", lead: "Tasdiqlash, verifikatsiya va nazorat muddatlari. Keyingi muddatlar davriylikdan avtomatik hisoblanadi.", month: "Oy", year: "Yil", kind: "Ish turi", object: "Obyekt", empty: "Bu davrda muddat yo‘q", emptyHint: "Uskunaga tasdiqlash yozuvi kiritilsa, muddat shu yerda chiqadi.", planned: "Davriylik bo‘yicha reja", prevMonth: "Oldingi davr", nextMonth: "Keyingi davr", todayBtn: "Bugun",
    months: ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"], weekdays: ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"] },

  materials: {
    title: "Etalonlar va CRM", lead: "Etalonlar, sertifikatlangan standart namunalar va ish standartlari.", add: "Etalon qo‘shish", editTitle: "Etalonni tahrirlash", empty: "Etalonlar kiritilmagan", emptyHint: "Verifikatsiyada tanlash uchun etalon va standart namunalarni kiriting.",
    kind: "Turi", kinds: { CRM: "Sertifikatlangan namuna (CRM)", ETALON: "Etalon", ISH_STANDARTI: "Ish standarti" } as Record<string, string>, producer: "Ishlab chiqaruvchi", lot: "Partiya raqami", certificate: "Sertifikat raqami", value: "Sertifikatlangan qiymat", U: "Kengaytirilgan noaniqlik U", k: "Qamrov koeffitsienti k",
    validUntil: "Yaroqlilik muddati", storage: "Saqlash sharti", quantity: "Qolgan miqdor", depleted: "Tugagan",
  },

  documents: {
    title: "Normativ hujjatlar", lead: "Bekor qilingan hujjat ishlatilsa, bayonnomada ogohlantirish chiqadi.", add: "Hujjat qo‘shish", editTitle: "Hujjatni tahrirlash", empty: "Hujjatlar kiritilmagan", emptyHint: "Laboratoriya ishlatadigan standart va ichki hujjatlarni kiriting.",
    code: "Belgisi", codeHint: "Hujjatning rasmiy belgisi va yili", docTitle: "Nomi", type: "Turi", types: { GOST: "GOST", ISO: "ISO", ILI_STANDARTI: "Ilmiy-ishlab chiqarish standarti", USLUB: "Uslub", ICHKI: "Ichki hujjat" } as Record<string, string>, from: "Amalga kirgan", cancelledAt: "Bekor qilingan sana", replacedBy: "O‘rniga", url: "Havola", active: "Amalda",
  },

  locations: { title: "Xonalar", add: "Xona qo‘shish", editTitle: "Xonani tahrirlash", empty: "Xonalar kiritilmagan", emptyHint: "Muhit jurnali va uskuna joyi uchun xonalarni kiriting.", tempMin: "Harorat, dan (°C)", tempMax: "Harorat, gacha (°C)", humMin: "Namlik, dan (%)", humMax: "Namlik, gacha (%)", temp: "Harorat", humidity: "Namlik", equipmentCount: "Uskunalar" },

  authorizations: { title: "Xodimlar vakolati", lead: "Kim qaysi metod yoki uskuna bilan ishlashga ruxsat olganini belgilaydi.", add: "Vakolat berish", editTitle: "Vakolatni tahrirlash", empty: "Vakolatlar berilmagan", emptyHint: "Vakolatsiz ijrochining hujjatida ogohlantirish chiqadi.", kind: "Nima bo‘yicha", method: "Metod", equipment: "Uskuna", ref: "Metod yoki uskuna", granted: "Berilgan sana", validUntil: "Amal qiladi", unlimited: "Muddatsiz" },

  audit: {
    title: "Audit jurnali", lead: "Kim, qachon va nimani o‘zgartirgani. Yozuvlarni o‘chirib yoki tahrirlab bo‘lmaydi.", when: "Vaqt", who: "Kim", action: "Amal", entity: "Obyekt", details: "Tafsilot", empty: "Yozuv yo‘q", system: "Tizim",
    actions: {
      CREATE: "Yaratildi", UPDATE: "Tahrirlandi", DELETE: "O‘chirildi", LOGIN: "Kirish", REGISTER: "Ro‘yxatdan o‘tdi", SUBMIT: "Tekshiruvga yuborildi", APPROVE: "Tasdiqlandi", REJECT: "Qaytarildi", CANCEL: "Bekor qilindi", DUPLICATE: "Nusxa olindi",
      UPLOAD: "Fayl yuklandi", IMPORT: "Import qilindi", EXPORT_PDF: "PDF yuklab olindi", DECISION: "Qaror qabul qilindi", CLOSE: "Yopildi", OPEN: "Ochildi", BLOCK: "Bloklandi", ADD_POINT: "Nuqta qo‘shildi", DELETE_POINT: "Nuqta o‘chirildi", VALIDATE: "Validatsiya o‘tkazildi",
      CHANGE_PASSWORD: "Parol almashtirildi", LAB_ACTIVE: "Laboratoriya faollashtirildi", LAB_SUSPENDED: "Laboratoriya to‘xtatildi", STATUS_DRAFT: "Qoralamaga qaytarildi", STATUS_REVIEW: "Tekshiruvga yuborildi", STATUS_APPROVED: "Tasdiqlandi", STATUS_CANCELLED: "Bekor qilindi", STATUS_ARCHIVED: "Arxivlandi",
    } as Record<string, string>,
    entities: {
      Protocol: "Bayonnoma", User: "Foydalanuvchi", Laboratory: "Laboratoriya", EquipmentCatalog: "Uskuna", MetrologicalRecord: "Metrologik tasdiqlash", ReferenceMaterial: "Etalon yoki CRM", NormativeDocument: "Normativ hujjat", Location: "Xona",
      EquipmentVerification: "Qurilma verifikatsiyasi", MethodVerification: "Metod verifikatsiyasi", ControlSeries: "Nazorat kartasi", FormulaTemplate: "Metod", UncertaintyBudget: "Noaniqlik byudjeti", ScopeItem: "Doira bandi", QcPlanItem: "Nazorat rejasi", QcActivity: "Nazorat ishi",
      ProficiencyTest: "Malakani sinash", EnvironmentLog: "Muhit yozuvi", Authorization: "Vakolat", NonconformityCase: "Nomuvofiqlik", Setting: "Sozlama", SoftwareValidation: "Dasturiy ta’minot validatsiyasi",
    } as Record<string, string>,
  },

  chart: { point: "Nuqta", value: "Qiymat", center: "Markaziy chiziq", warning: "ogohlantirish chegarasi", action: "harakat chegarasi", needTwo: "Karta chizilishi uchun kamida 2 ta nuqta kiriting", violation: "Qoida buzilgan", inControl: "Jarayon nazorat ostida", outOfControl: "Qoida buzilishi bor" },

  settings: {
    title: "Sozlamalar", laboratory: "Laboratoriya", users: "Foydalanuvchilar", types: "Tasdiqlash turlari", forms: "Shakl kodlari", reminders: "Eslatmalar", validation: "Dastur validatsiyasi", audit: "Audit",
    labName: "Laboratoriya nomi", legalName: "Yuridik nomi", accreditationNo: "Akkreditatsiya raqami", accreditationBody: "Akkreditatsiya organi", accreditedUntil: "Akkreditatsiya muddati", address: "Manzil", phone: "Telefon", email: "Email", head: "Laboratoriya mudiri", scope: "Faoliyat doirasi",
    calc: "Yangi bayonnomalar uchun hisoblash qoidasi", calcHint: "Tasdiqlangan bayonnomalar o‘zgarmaydi. Qoidani laboratoriya metrologi belgilaydi.",
    typesLead: "Laboratoriyada qo‘llanadigan metrologik tasdiqlash turlari. Boshlang‘ich davriyliklar namuna, ularni metrolog belgilaydi.", typeName: "Nomi", typeCode: "Qisqa kodi", interval: "Davriyligi, kun", certificate: "Sertifikat talab qilinadi", addType: "Tur qo‘shish",
    formsLead: "Chop etiladigan har bir hujjat turi uchun SMK shakl kodi. Bo‘sh maydon hujjatda ko‘rsatilmaydi.", formCode: "Shakl kodi", formVersion: "Versiya", formDate: "Sana",
    reminderDays: "Muddatdan necha kun oldin eslatish", reminderHint: "Kunlarni vergul bilan ajrating, masalan 30, 7", methodDays: "Metod verifikatsiyasi amal qilish muddati, kun", methodDaysHint: "0 yozilsa, muddat cheklanmaydi",
    addUser: "Foydalanuvchi qo‘shish", editUser: "Foydalanuvchini tahrirlash", role: "Rol", active: "Faol", inactive: "O‘chirilgan", newPassword: "Yangi parol", newPasswordHint: "Almashtirmoqchi bo‘lsangiz yozing, kamida 8 belgi", noUsers: "Foydalanuvchi yo‘q",
    roleHint: "Kuzatuvchi faqat ko‘radi. Ijrochi hujjat yaratadi. Metrolog tekshiradi va tasdiqlaydi. Administrator hammasini boshqaradi.",
    validationLead: "Hisoblash yadrosi ma’lum javobli nazorat namunalari bilan serverda tekshiriladi (ISO/IEC 17025, 7.11).", run: "Validatsiyani ishga tushirish", expected: "Kutilgan", actual: "Olingan", diff: "Farq", test: "Sinov", passed: "O‘tdi", failed: "Yiqildi",
    validVersion: "Joriy dastur versiyasi", outdated: "Eskirgan", outdatedHint: "Dastur yangilangan. Validatsiyani qayta ishga tushiring.", neverRun: "Validatsiya hali o‘tkazilmagan", runBy: "Bajardi", history: "Oldingi validatsiyalar",
  },

  profile: { title: "Mening profilim", info: "Shaxsiy ma’lumot", password: "Parolni almashtirish", current: "Joriy parol", new: "Yangi parol", changed: "Parol almashtirildi" },

  platform: { title: "Laboratoriyalar", lead: "Platformadagi barcha laboratoriya kabinetlari. Hujjatlari bu yerda ko‘rinmaydi.", empty: "Laboratoriya yo‘q", users: "Foydalanuvchi", protocols: "Bayonnoma", equipment: "Uskuna", created: "Ochilgan", suspend: "To‘xtatish", activate: "Faollashtirish", suspendBody: "Laboratoriya xodimlari kabinetga kira olmaydi. Ma’lumotlar saqlanib qoladi." },

  calcRule: {
    rule: "k ni aniqlash qoidasi", student: "Student t, ν_eff bo‘yicha (JCGM 100)", table: "G.1-jadval, qat’iy k", legacy: "Eski kalkulyator (legacy)", probability: "Qamrov ehtimolligi P", distribution: "Taqsimot", normal: "Normal", rectangular: "To‘g‘ri burchakli",
    hints: { student_t: "k erkinlik darajasiga qarab o‘zgaradi", table_g1: "Erkinlik darajasi hisobga olinmaydi", legacy: "Oldingi HTML kalkulyator bilan bir xil natija" } as Record<string, string>,
  },

  result: { norm: "Me’yor", noNorm: "Me’yor chegarasi kiritilmagan, muvofiqlik baholanmadi", noLimits: "belgilanmagan", pFrom: "P_dan", pTo: "P_gacha", copyFailed: "Nusxalab bo‘lmadi" },

  calc: {
    pickTitle: "Yangi hisoblash", pickLead: "Metodni tanlang yoki formulani noldan yozing.", blank: "Noldan boshlash", blankHint: "O‘z formulangiz va kattaliklaringiz", withSample: "Namuna o‘lchashlar va uskunalar bilan ochish (o‘rganish uchun)",
    s00: "Bayonnoma ma’lumotlari", s01: "Model", s01b: "O‘lchash uskunalari", s02: "O‘lchashlar", s03: "Korrelyatsiya", s04: "Natija", s05: "Qaror qoidasi (ILAC-G8)", s06: "Noaniqlik ulushlari",
    product: "Mahsulot nomi", norm: "Me’yoriy hujjat", method: "Sinov usuli hujjati", template: "Metod", noTemplate: "Metod tanlanmagan", executors: "Mutaxassislar", noExecutors: "Mutaxassis qo‘shilmagan", executorName: "Ism-familiya", category: "Toifa", signed: "imzo",
    symbol: "Natija belgisi", unit: "Birligi", variables: "Kirish kattaliklari", variablesHint: "Vergul bilan ajrating, masalan F, l, b", formula: "Formula", formulaOk: "Formula to‘g‘ri", preset: "Namuna", presetReplace: "Kiritilgan formula, uskunalar va o‘lchashlar namuna bilan almashtiriladi.", replace: "Almashtirish", insert: "Qo‘yish",
    keypad: "Tugmalar", clear: "Tozalash", backspace: "O‘chirish",
    fromRegistry: "Reestrdan tanlash", manual: "Qo‘lda qo‘shish", param: "Kattalik", equipmentName: "Uskuna nomi", range: "Diapazon", error: "Xatolik", mode: "Turi", applyTo02: "O‘lchashlar jadvaliga qo‘llash", noEquipment: "Uskuna qo‘shilmagan. Reestrdan tanlansa, muddati va holati tekshiriladi.", applied: "ta kattalikka qo‘llandi", noMatch: "Kattalik belgisi mos keladigan uskuna yo‘q",
    gridHint: "Excel’dan nusxalab, katakka qo‘ying. Vergulli sonlar qabul qilinadi: 0,36.", addRow: "Qator qo‘shish", removeRow: "Qatorni o‘chirish", rowNo: "№", devU: "Asbob U", devMode: "U turi", devK: "k", pasted: "qator qo‘yildi", pasteEmpty: "Nusxada son topilmadi",
    addPair: "Juftlik qo‘shish", noPairs: "Kattaliklar bir-biriga bog‘liq bo‘lsa, juftlik qo‘shing.", auto: "O‘lchashlardan hisoblash", autoHint: "Kam o‘lchashda ishonchsiz", rLabel: "Korrelyatsiya koeffitsienti r", needTwo: "Kamida 2 ta kattalik kerak",
    waiting: "O‘lchashlarni kiriting, natija shu yerda chiqadi", precision: "Kasr xonalari", autoPrecision: "Avto", more: "Ko‘proq xona", less: "Kamroq xona", uc: "Standart u_c", veff: "Erkinlik ν_eff", k: "Qamrov k", U: "Kengaytirilgan U", quantity: "Ko‘rsatkich",
    normFrom: "Me’yor, dan", normTo: "Me’yor, gacha", rule: "Hisoblash qoidasi",
    rows: { unit: "Birligi", mean: "O‘rtacha", n: "n", uA: "u_A", uB: "u_B", ui: "u_i", ci: "Sezgirlik c_i", contribution: "Hissa |c_i·u_i|", r: "Korrelyatsiya r" } as Record<string, string>,
    tips: {
      unit: "Uskuna yoki o‘lchashlar jadvalidagi birlik", mean: "x̄ = (1/n) · Σ xⱼ", n: "Takroriy o‘lchashlar soni", uA: "u_A = s / √n", uB: "u_B = U_asbob / k", ui: "u_i = √(u_A² + u_B²)", ci: "c_i = ∂y / ∂x_i, markaziy chekli ayirma", contribution: "u_i(y) = |c_i · u_i|",
      r: "r(x, z) = Σ ΔxΔz / √(ΣΔx² · ΣΔz²)", uc: "u_c = √( Σ(c_i·u_i)² + 2·Σ c_i·u_A,i·c_j·u_A,j·r_ij )", veff: "ν_eff = u_c⁴ / Σ( (c_i·u_A,i)⁴ / (n−1) )", k: "Tanlangan qoida bo‘yicha qamrov koeffitsienti", U: "U = k · u_c", pFrom: "P_dan = (1 − Φ((T_L − y) / u_c)) · 100 %", pTo: "P_gacha = Φ((T_U − y) / u_c) · 100 %",
    } as Record<string, string>,
    save: "Qoralamani saqlash", saving: "Saqlanmoqda", saved: "Saqlangan", notSaved: "Saqlanmadi", unsaved: "Saqlanmagan", shortcut: "Ctrl + Enter: saqlash va natijaga o‘tish", needFormula: "Formula va natija belgisi bo‘sh bo‘lmasin",
    warnings: "E’tibor bering", environment: "O‘lchash kunidagi muhit", override: "Bloklangan uskuna bilan tasdiqlash sababi", overrideTitle: "Uskuna bloklangan", overrideReason: "Baribir tasdiqlash sababi", approveAnyway: "Sabab bilan tasdiqlash",
    version: "versiya", versions: "Oldingi versiyalar", history: "Tarix", newVersionTitle: "Yangi versiya ochilsinmi?", newVersionBody: "Tasdiqlangan holat arxivda saqlanadi, hujjat yana qoralama bo‘ladi.", reason: "Sabab", cancelTitle: "Hujjat bekor qilinsinmi?", cancelBody: "Bekor qilingan hujjat qayta tiklanmaydi. QR-kod tekshirilganda ham bekor qilingani ko‘rinadi.",
    archiveTitle: "Bayonnoma arxivlansinmi?", archiveBody: "Arxivdan qaytarib bo‘lmaydi.", approveTitle: "Hujjat tasdiqlansinmi?", approveBody: "Tasdiqlangan hujjat qulflanadi. O‘zgartirish faqat yangi versiya orqali.",
    mc: "Monte-Karlo tekshiruvi", mcLead: "200 000 ta sinov, JCGM 101 bo‘yicha", mcRun: "Tekshirish", mcTypeA: "A turi taqsimoti", mcT: "t-taqsimot", mcNormal: "Normal taqsimot", mcMethod: "Usul", mcInterval: "Oraliq", mcInfinite: "cheksiz", mcInfiniteHint: "n ≤ 3 bo‘lganda t-taqsimot dispersiyasi cheksiz, shuning uchun faqat oraliqqa qarang.",
    mcWide: "Monte-Karlo oralig‘i GUM natijasidan kengroq, nisbat", mcWideHint: "Odatda sababi kam o‘lchash yoki nochiziqli model. O‘lchashlar sonini oshiring yoki k qoidasini qayta ko‘ring.", mcClose: "Ikki usul natijasi yaqin, nisbat", mcNarrow: "GUM natijasi ehtiyotkorroq, nisbat", mcLegend: "Bo‘yalgan soha Monte-Karlo oralig‘i, uzuq chiziqlar GUM bo‘yicha y ± U.", density: "Zichlik",
    shareNote: "Ulushlar korrelyatsiya hadisiz hisoblangan.",
    print: { title: "O‘lchash noaniqligi bayonnomasi", model: "Hisoblash modeli", equipment: "O‘lchash uskunalari", serial: "Zavod raqami", certificate: "Sertifikat", measurements: "O‘lchash natijalari", calc: "Noaniqlikni hisoblash", result: "Natija", decision: "Muvofiqlik to‘g‘risida qaror (ILAC-G8)", requirement: "Talab", probability: "Muvofiqlik ehtimolligi", from: "dan", to: "gacha", sum: "Yig‘ma natija" },
  },

  protocols: { title: "Bayonnomalar", lead: "Noaniqlik hisob-kitoblari va ularning holati.", empty: "Bayonnoma yo‘q", emptyHint: "Yangi hisoblashni boshlang, bayonnoma avtomatik yaratiladi.", mine: "Faqat meniki", result: "Natija", author: "Yaratgan", decision: "Xulosa" },

  verification: {
    eqTitle: "Qurilma verifikatsiyasi", eqLead: "Qurilma belgilangan xatolik chegarasida ishlayotganini tekshirish.", eqNew: "Yangi tekshiruv", eqEdit: "Tekshiruvni tahrirlash", eqEmpty: "Qurilma verifikatsiyasi hali yo‘q", eqEmptyHint: "Uskunani tanlang va tekshiruv nuqtalarini kiriting.",
    meTitle: "Metod verifikatsiyasi", meLead: "Standart usulni laboratoriyada qo‘llashdan oldin tekshirish (ISO/IEC 17025, 7.2.2).", meNew: "Yangi metod verifikatsiyasi", meEdit: "Metod verifikatsiyasini tahrirlash", meEmpty: "Metod verifikatsiyasi hali yo‘q", meEmptyHint: "Metodni tanlang va kerakli bloklarni to‘ldiring.",
    general: "Umumiy ma’lumot", conclusion: "Xulosa", performer: "Bajardi", equipment: "Uskuna", type: "Tekshiruv turi", types: { MULTIPOINT: "Ko‘p nuqtali tekshiruv", COMPARISON: "Taqqoslash (En, z)" } as Record<string, string>, chartHint: "Vaqt bo‘yicha oraliq tekshiruv nazorat kartalarida yuritiladi.",
    rule: "Qaror qoidasi", rules: { GUARD_BAND: "Himoya polosasi: |E| + U ≤ MPE", SIMPLE: "Oddiy qabul: |E| ≤ MPE", ILAC_G8: "Ehtimollik: P(|E| ≤ MPE) ≥ 95 %" } as Record<string, string>,
    references: "Ishlatilgan etalonlar", addReference: "Etalon tanlash", noReferences: "Etalon tanlanmagan. Tanlansa, uning U va k qiymati nuqtalarga qo‘yiladi.",
    points: "Tekshiruv nuqtalari", pointsHint: "Bir nuqtadagi ko‘rsatkichlarni nuqtali vergul bilan ajrating: 99,96; 100,01.", nominal: "Etalon qiymati", readings: "Ko‘rsatkichlar", refU: "U etalon", refK: "k", resolution: "Rezolyutsiya", mpe: "MPE ±", mpeMode: "MPE turi",
    comparison: "Taqqoslash ma’lumotlari", comp: { xLab: "Laboratoriya natijasi x_lab", xRef: "Etalon qiymati x_ref", uLab: "U_lab (k = 2)", uRef: "U_ref (k = 2)", sigmaPt: "σ_pt (z uchun)" } as Record<string, string>,
    result: "Natija", resultHead: { n: "n", mean: "O‘rtacha", error: "Xatolik E", sd: "s", uC: "u_c", k: "k", U: "U", mpe: "MPE", P: "P, %", verdict: "Baho" }, indicator: "Ko‘rsatkich", value: "Qiymat", criterion: "Mezon", noCriterion: "mezon yo‘q", passed: "Bajarildi", failed: "Bajarilmadi",
    limitedTo: "Yaroqli nuqtalar", failedAt: "Chegaradan chiqqan nuqtalar", note: "Xulosaga izoh", save: "Qoralamani saqlash", wait: "Ma’lumot kiriting, natija shu yerda chiqadi", approveBad: "Tasdiqlansa, uskuna bloklanadi va nomuvofiqlik ochiladi. Shu uskuna ishlatilgan hujjatlar ro‘yxati avtomatik yig‘iladi.", approveBadMethod: "Xulosa salbiy, metod verifikatsiyadan o‘tgan deb belgilanmaydi.",
    method: "Metod", methodStandard: "Usul hujjati", analyte: "Ko‘rsatkich", matrix: "Namuna yoki matritsa", sample: "Namuna bilan to‘ldirish", listHint: "Sonlarni nuqtali vergul, probel yoki yangi qator bilan ajrating. Excel’dan nusxalash mumkin.",
    blocks: { b1: "Takrorlanuvchanlik", b2: "Oraliq aniqlik", b3: "To‘g‘rilik (siljish)", b4: "Chiziqlilik va ish diapazoni", b5: "LOD va LOQ", b6: "Validatsiya ma’lumotlaridan noaniqlik", b7: "Malakani sinash (PT)" } as Record<string, string>, enable: "Blokni yoqish",
    repText: "Parallel o‘lchash natijalari", repHint: "Kamida 6 ta, tavsiya 10 ta", sigmaR: "Standartdagi σ_r", maxRsd: "RSD chegarasi, %", groups: "Guruhlar", groupsHint: "Har bir qator bitta kun yoki bitta operator", maxRsdIp: "RSD_IP chegarasi, %", maxRsdIpHint: "Bo‘sh qolsa, B1 chegarasi olinadi",
    crm: "Etalon yoki CRM", crmManual: "Qo‘lda kiritish", muRef: "Sertifikatlangan qiymat μ_ref", uRef: "Standart noaniqlik u_ref (k = 1)", trueText: "CRM yoki qo‘shimcha berilgan namuna natijalari", trueHint: "Bo‘sh qolsa, B1 natijalari ishlatiladi", recMin: "Qayta tiklanish, dan %", recMax: "Qayta tiklanish, gacha %", recHint: "Oraliq kiritilmasa, |En| ≤ 1 mezoni qo‘llanadi.",
    cal: "Kalibrlash nuqtalari", calHint: "Kamida 5 nuqta. Excel’dan ikki ustunni nusxalab qo‘ying.", minR2: "R² kamida", lodMethod: "Hisoblash usuli", lodLinear: "Chiziqlilikdan (B4)", lodBlank: "Bo‘sh namuna bo‘yicha", blankText: "Bo‘sh namuna natijalari", blankHint: "Kamida 7 ta", maxLoq: "LOQ ko‘pi bilan",
    needsB4: "Avval B4 blokini to‘ldiring yoki bo‘sh namuna usulini tanlang.", maxU: "Maqsadli U, %", biasSe: "u_bias ga s/√n ni qo‘shish (ISO 11352)", missing: "Hisoblash uchun yetishmaydi", b6Hint: "B1 yoki B2 va B3 natijalaridan avtomatik hisoblanadi.", pt: "PT ishtiroki", noPt: "Ro‘yxatda PT yo‘q. Avval “Malakani sinash” sahifasida natijani kiriting.",
    noCriteria: "Qabul mezoni kiritilmagan bloklar", noCriteriaHint: "Mezonsiz xulosa “Shartli” bo‘ladi. Mezonni standartdan yoki ichki hujjatdan oling.",
    names: {
      mean: "O‘rtacha", s: "Standart og‘ish s_r", rsd: "RSD", chi2: "χ² testi", r: "Takrorlanuvchanlik chegarasi r = 2,8·s_r", sr: "Guruh ichida s_r", sB: "Guruhlararo s_B", sIP: "Oraliq aniqlik s_IP", rsdIP: "RSD_IP", bias: "Siljish", rec: "Qayta tiklanish", t: "Siljishning t-testi", en: "En", eq: "Regressiya tenglamasi", slopeCi: "Qiyalik, 95 % oraliq", interceptCi: "Kesishma, 95 % oraliq", rr: "Korrelyatsiya r", r2: "R²", syx: "Qoldiq s_y/x", range: "Ish diapazoni", lod: "LOD", loq: "LOQ", uRw: "u_Rw", uBias: "u_bias", uc: "u_c", U: "U (k = 2)", z: "z-ball",
    } as Record<string, string>,
    significant: "siljish ahamiyatli", notSignificant: "siljish ahamiyatsiz", infoOnly: "ma’lumot uchun", calGraph: "Kalibrlash grafigi", residuals: "Qoldiqlar", residual: "Qoldiq", saveBudget: "Noaniqlik byudjeti sifatida saqlash", budgetSaved: "Byudjet saqlandi", budgetNeedsMethod: "Byudjet saqlash uchun metod tanlangan bo‘lsin",
    printEq: "Qurilma verifikatsiyasi bayonnomasi", printMe: "Metod verifikatsiyasi hisoboti", input: "Kirish ma’lumotlari", certificate: "Sertifikat", summary: "Mezonlar va natijalar",
  },
  control: {
    title: "Nazorat kartalari", lead: "Nazorat namunasi bo‘yicha Shewhart kartasi: ±2s ogohlantirish, ±3s harakat chegarasi.", add: "Karta ochish", editTitle: "Kartani tahrirlash", empty: "Nazorat kartasi yo‘q", emptyHint: "Uskuna yoki metod uchun karta oching va nazorat namunasi natijalarini kiritib boring.",
    centerValue: "Markaziy qiymat", sdValue: "Standart og‘ish s", autoHint: "Bo‘sh qolsa, dastlabki nuqtalardan hisoblanadi", baseline: "Dastlabki nuqtalar soni", rules: "Qoidalar", equipment: "Uskuna", method: "Metod", material: "Nazorat namunasi", addPoint: "Nuqta qo‘shish", many: "Jadvaldan kiritish", manyHint: "Excel’dan sana, qiymat va izoh ustunlarini nusxalab qo‘ying. Sana bo‘sh bo‘lsa, bugungi kun olinadi.", badDate: "Sanani 2026-01-31 yoki 31.01.2026 ko‘rinishida yozing", saved: "nuqta saqlandi",
    violation: "Qoida buzilishi", openCase: "Nomuvofiqlik ochish", caseTitle: "Nomuvofiqlik ochilsinmi?", caseBody: "Sabab va qaysi hujjatlarga ta’sir qilgani nomuvofiqlik sahifasida baholanadi.", describe: "Nima yuz berdi", points: "Nuqtalar", noPoints: "Nuqta kiritilmagan", limits: "Chegaralar", removePoint: "Nuqta o‘chirilsinmi?",
  },

  methods: {
    title: "Metodlar reestri", lead: "Sinov usullari: formula, me’yor va kattaliklarga biriktirilgan uskunalar.", add: "Metod qo‘shish", editTitle: "Metodni tahrirlash", empty: "Metod kiritilmagan", emptyHint: "Tez-tez ishlatiladigan formulani metod sifatida saqlang, yangi hisoblashda tanlanadi.",
    system: "Tizim namunasi", systemHint: "Tizim namunasi o‘zgartirilmaydi. Nusxa olib, o‘zingizga moslang.", copyOf: "nusxa", description: "Tavsifi", formula: "Formula", lastVerified: "Oxirgi verifikatsiya", verify: "Verifikatsiya boshlash", mapping: "Kattaliklarga biriktirilgan uskunalar", mappingHint: "Yangi hisoblashda shu uskunalarning xatoligi avtomatik qo‘yiladi.",
    formulaWarning: "Formula o‘zgarsa, metod “verifikatsiya qilinmagan” holatiga qaytadi.",
  },
  budgets: {
    title: "Noaniqlik byudjetlari", lead: "Metod bo‘yicha noaniqlik manbalari va ularning hissasi.", add: "Byudjet tuzish", editTitle: "Byudjetni tahrirlash", empty: "Byudjet tuzilmagan", emptyHint: "Metodni tanlab, noaniqlik manbalarini kiriting yoki metod verifikatsiyasidagi B6 natijasini saqlang.",
    method: "Metod", version: "Versiya", approvedAt: "Tasdiqlangan", notApproved: "Tasdiqlanmagan", approve: "Tasdiqlash", sources: "Manbalar", source: "Manba", distribution: "Taqsimot", value: "Qiymat", divisor: "Bo‘luvchi", divisorAuto: "avto", sensitivity: "Sezgirlik c", contribution: "Hissa", shares: "Manbalar ulushi",
    distributions: { normal: "Normal (U/k)", rectangular: "To‘g‘ri burchakli (√3)", triangular: "Uchburchak (√6)", u_shaped: "U-simon (√2)", standard: "Standart noaniqlik" } as Record<string, string>, newVersion: "Tasdiqlangan byudjet o‘zgartirilsa, yangi versiya ochiladi va qayta tasdiqlanadi.",
  },
  scope: {
    title: "Akkreditatsiya doirasi", lead: "Doiradagi har bir ko‘rsatkich uchun metod, uskuna va verifikatsiya holati.", add: "Band qo‘shish", editTitle: "Bandni tahrirlash", empty: "Doira bandlari kiritilmagan", emptyHint: "Bandlarni qo‘lda kiriting yoki Excel fayldan import qiling.",
    coverage: "Doira qamrovi", covered: "ko‘rsatkich verifikatsiyadan o‘tgan", product: "Mahsulot guruhi", indicator: "Ko‘rsatkich", norm: "Me’yoriy hujjat", method: "Sinov usuli hujjati", template: "Metod (reestrdan)", equipment: "Kerakli uskunalar", verification: "Verifikatsiya", verifiedAt: "Verifikatsiya sanasi", equipmentState: "Uskunalar holati", noMethod: "Metod biriktirilmagan",
    filters: { unverified: "Verifikatsiyadan o‘tmagan", due: "Muddati yaqin yoki o‘tgan", blocked: "Uskunasi bloklangan" } as Record<string, string>,
    import: "Fayldan import", importHint: "Excel (.xlsx) yoki CSV faylni tanlang, keyin ustunlarni moslang. Faylda bor va avval kiritilgan bandlar takrorlanmaydi.", file: "Fayl", headerRow: "Birinchi qator sarlavha", column: "Fayldagi ustun", skipColumn: "Kiritilmasin", preview: "Ko‘rinishi", importRun: "Import qilish", rowsFound: "qator topildi", added: "ta band qo‘shildi", skipped: "tasi avval bor edi", emptyFile: "Faylda ma’lumot topilmadi", badFile: "Faylni o‘qib bo‘lmadi. Excel yoki CSV fayl tanlang.", mapIndicator: "“Ko‘rsatkich” uchun ustunni tanlang",
  },
  qc: {
    title: "Nazorat rejasi", lead: "Natijalar to‘g‘riligini ta’minlash rejasi (ISO/IEC 17025, 7.7).", add: "Reja bandi qo‘shish", editTitle: "Reja bandini tahrirlash", empty: "Nazorat rejasi tuzilmagan", emptyHint: "Nima, qaysi usulda va qancha vaqtda nazorat qilinishini kiriting.",
    subject: "Nima nazorat qilinadi", method: "Usul", methods: { NAZORAT_KARTASI: "Nazorat kartasi", TAKRORIY_SINOV: "Takroriy sinov", QIYOSIY_SINOV: "Qiyosiy sinov", PT: "Malakani sinash (PT)", QAYTA_SINASH: "Saqlangan namunani qayta sinash" } as Record<string, string>,
    interval: "Davriyligi, kun", responsible: "Mas’ul", next: "Keyingi muddat", nextHint: "Bo‘sh qolsa, davriylik bo‘yicha qo‘yiladi", active: "Amalda", paused: "To‘xtatilgan", last: "Oxirgi natija", done: "Bajarildi deb yozish", doneTitle: "Nazorat natijasi", result: "Natija", conclusion: "Xulosa", series: "Nazorat kartasi", pt: "PT ishtiroki", history: "Bajarilgan ishlar", noHistory: "Hali bajarilmagan", badHint: "Natija qoniqarsiz bo‘lsa, nomuvofiqlik ochishni ko‘rib chiqing.",
  },
  pt: {
    title: "Malakani sinash (PT)", lead: "Laboratoriyalararo taqqoslash natijalari, ISO 13528 bo‘yicha baholash.", add: "Natija kiritish", empty: "PT ishtiroki kiritilmagan", emptyHint: "Raund natijasini kiriting: z va En ballari avtomatik hisoblanadi.", provider: "Provayder", scheme: "Dastur nomi", round: "Raund", analyte: "Ko‘rsatkich", method: "Usul hujjati", xLab: "Bizning natija x_lab", xRef: "Belgilangan qiymat X_pt", sigma: "σ_pt", uLab: "U_lab (k = 2)", uRef: "U(X_pt) (k = 2)", score: "Ball", assessment: "Baho", needScore: "Baho uchun σ_pt (z) yoki ikkala U (En) kerak",
    zPrimeNote: "X_pt noaniqligi 0,3·σ_pt dan katta, shuning uchun z′ hisoblandi", action: "Tuzatuvchi harakat", actionState: "Harakat holati", actionTitle: "Tuzatuvchi harakatni yozish", noAction: "Talab qilinmaydi", openCase: "Nomuvofiqlik ochish",
  },
  environment: {
    title: "Muhit jurnali", lead: "Xonalardagi harorat va namlik.", journal: "Jurnal", charts: "Grafik", daily: "Kunlik", rooms: "Xonalar", quick: "Tez kiritish", room: "Xona", time: "Vaqt", temperature: "Harorat, °C", humidity: "Namlik, %", state: "Holat", inRange: "Chegarada", out: "Chegaradan chiqqan", empty: "Yozuv yo‘q", emptyHint: "Xonani tanlab, harorat va namlikni kiriting.", noRooms: "Avval “Xonalar” bo‘limida xona qo‘shing.", limits: "Chegaralar", noLimits: "Chegara belgilanmagan",
    addRoom: "Xona qo‘shish", editRoom: "Xonani tahrirlash", emptyRooms: "Xona kiritilmagan", emptyRoomsHint: "Xona va uning harorat, namlik chegaralarini kiriting.", tempMin: "Harorat, dan", tempMax: "Harorat, gacha", humidityMin: "Namlik, dan %", humidityMax: "Namlik, gacha %", equipmentCount: "Uskunalar", range: "Eng past va eng yuqori", count: "O‘lchashlar", needTwo: "Grafik uchun kamida 2 ta yozuv kerak", editTitle: "Yozuvni tahrirlash", outToast: "Diqqat: qiymat chegaradan chiqqan",
  },
  cases: {
    title: "Nomuvofiqliklar", lead: "Yaroqsiz uskuna, etalon yoki nazorat natijasi qaysi hujjatlarga ta’sir qilganini baholash.", add: "Nomuvofiqlik ochish", empty: "Nomuvofiqlik yo‘q", emptyHint: "Uskuna yaroqsiz deb tasdiqlansa, nomuvofiqlik avtomatik ochiladi. Boshqa holatlar uchun qo‘lda oching.",
    source: "Sababi", sources: { EQUIPMENT: "Uskuna", REFERENCE_MATERIAL: "Etalon yoki CRM", ENVIRONMENT: "Muhit sharoiti", QC: "Sifat nazorati", PT: "Malakani sinash" } as Record<string, string>, equipment: "Uskuna", material: "Etalon yoki CRM", description: "Nima yuz berdi", openedAt: "Ochilgan", openedBy: "Ochdi", closedAt: "Yopilgan", closedBy: "Yopdi", lastGood: "Oxirgi yaxshi holat sanasi", lastGoodHint: "Shu sanadan keyin ishlatilgan hujjatlar ro‘yxatga olinadi. Bo‘sh qolsa, oxirgi yaroqli tekshiruvdan olinadi.", affected: "Ta’sirlangan hujjatlar", undecided: "qarorsiz",
    impactLead: "Har bir hujjat bo‘yicha qaror qabul qiling. Hammasi hal bo‘lmaguncha nomuvofiqlik yopilmaydi.", noImpacts: "Ta’sirlangan hujjat topilmadi", noImpactsHint: "Oxirgi yaxshi holat sanasini tekshiring. Sana o‘zgarsa, ro‘yxat qayta yig‘iladi.", types: { PROTOCOL: "Bayonnoma", EQUIPMENT_VERIFICATION: "Qurilma verifikatsiyasi", METHOD_VERIFICATION: "Metod verifikatsiyasi" } as Record<string, string>,
    decision: "Qaror", decisions: { TASIR_YOQ: "Ta’sir yo‘q", QAYTA_SINOV: "Qayta sinov", HISOBOTNI_TUZATISH: "Hisobotni tuzatish", MIJOZGA_XABAR: "Mijozga xabar" } as Record<string, string>, comment: "Izoh", completedAt: "Bajarilgan sana", selectAll: "Hammasini tanlash", selected: "tanlandi", applyTo: "Tanlanganlarga qaror", decided: "hal qilindi",
    conclusion: "Yakuniy xulosa", saveConclusion: "Xulosani saqlash", close: "Nomuvofiqlikni yopish", closeTitle: "Nomuvofiqlik yopilsinmi?", closeBody: "Yopilgan nomuvofiqlik o‘zgartirilmaydi.", closeBlocked: "Yopish uchun hamma hujjat bo‘yicha qaror va harakat bajarilgan sana kerak", changeDate: "Sanani o‘zgartirish", print: "Nomuvofiqlik va ta’sirni baholash hisoboti", history: "Holat",
  },
  reports: {
    title: "Hisobotlar", lead: "Auditor va ichki tekshiruv uchun tayyor ro‘yxatlar. Excel’ga ko‘chirish yoki A4 da chop etish mumkin.", year: "Yil", choose: "Hisobot turi", rows: "Yozuvlar soni", empty: "Bu hisobot uchun ma’lumot yo‘q", month: "Oy", event: "Tadbir", kind: "Turi", object: "Obyekt", document: "Hujjat",
    names: { equipment: "Uskunalar reestri", plan: "Kalibrlash va verifikatsiya rejasi", verifications: "Verifikatsiyalar jurnali", cases: "Nomuvofiqliklar jurnali", scope: "Akkreditatsiya doirasi qamrovi", due: "Muddati yaqin va o‘tganlar" } as Record<string, string>,
  },
};

export type I18nDict = typeof uz;
export const t: I18nDict = uz;
