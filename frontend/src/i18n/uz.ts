/**
 * Uzbek (Latin) UI dictionary.
 * Structure makes adding `ru` / `en` straightforward later.
 */
export const uz = {
  appName: "Noaniqlik SLM Platformasi",
  nav: {
    dashboard: "Bosh sahifa",
    newCalc: "Yangi hisoblash",
    protocols: "Bayonnomalar",
    verification: "Verifikatsiya",
    eqVerification: "Qurilma verifikatsiyasi",
    meVerification: "Metod verifikatsiyasi",
    controlCharts: "Nazorat kartalari",
    templates: "Shablonlar",
    equipment: "Uskunalar",
    users: "Xodimlar",
    audit: "Audit",
    settings: "Sozlamalar",
    logout: "Chiqish",
  },
  status: {
    DRAFT: "Qoralama",
    REVIEW: "Tekshiruvda",
    APPROVED: "Tasdiqlangan",
    ARCHIVED: "Arxiv",
    CANCELLED: "Bekor qilingan",
  },
  actions: {
    save: "Saqlash",
    saveDraft: "Qoralama saqlash",
    submit: "Tekshiruvga yuborish",
    approve: "Tasdiqlash",
    reject: "Rad etish",
    duplicate: "Nusxa olish",
    delete: "O‘chirish",
    calculate: "Hisoblash",
    copy: "Nusxalash",
    print: "A4 Chop etish / PDF",
    exportXlsx: "Excel (.xlsx)",
    create: "Yaratish",
  },
};

export type I18nDict = typeof uz;
