/**
 * Strings for the pilot UX mockups (2, 3, 4, 8 and the WhatsApp "Soon"
 * panel), kept in their own module on purpose.
 *
 * Why not src/lib/i18n.tsx: that file is large and is edited as a whole
 * file by tooling; a partial read followed by a whole-file write has
 * already deleted it once (see git history). Keeping these keys here
 * removes that risk. They can be folded into the main dictionary later
 * with a plain copy, since the key names do not collide with any key
 * there (checked against main on 2026-12-06).
 *
 * Usage: const p = usePilotText(); p("navSoon").
 * The language follows the main i18n context, so the toggle still works.
 */
import { useI18n, type Lang } from "@/lib/i18n";

const pilotDict = {
  ar: {
    // Mockup 3 + WhatsApp panel
    navSoon: "قريباً",
    // Mockup 2
    aiGradeBlankBadge: "إجابة فارغة",
    aiGradeLowConfidenceBadge: "ثقة منخفضة",
    aiGradeNoFeedback: "لا توجد ملاحظات إضافية.",
    // Mockup 4
    parentPhoneGateTitle: "محتاجين رقم ولي الأمر قبل ما تبدأ",
    parentPhoneGateGo: "أضف الرقم من لوحة التحكم",
    parentPhoneGateRetry: "أضفت الرقم — ابدأ الامتحان",
    // WhatsApp reports disabled in the pilot
    whatsappReportsSoonTitle: "تقارير ولي الأمر على واتساب",
    whatsappReportsSoonNote:
      "إرسال النتيجة لولي الأمر على واتساب مش متاح في التجربة الحالية. هيتفعّل هنا أول ما يبقى جاهز.",
    // Mockup 8
    reportPrint: "طباعة الامتحان / PDF",
    printStudentName: "اسم الطالب",
    printAnswerKeyTitle: "نموذج الإجابة",
    printAnswerKeyTeacherOnly: "للمعلم فقط — لا يوزَّع على الطلاب.",
    printAnswerLabel: "الإجابة",
    printKeyNotFound: "الإجابة الصحيحة غير موجودة بين الخيارات — راجع السؤال.",
    printKeyAmbiguous: "خياران متطابقان — الإجابة الصحيحة غير محددة.",
    printKeyTooMany: "عدد الخيارات أكبر من ستة — تحقق يدوياً.",
    printKeyMissing: "لا يوجد مفتاح إجابة لهذا السؤال.",
  },
  en: {
    navSoon: "Soon",
    aiGradeBlankBadge: "Blank answer",
    aiGradeLowConfidenceBadge: "Low confidence",
    aiGradeNoFeedback: "No additional feedback.",
    parentPhoneGateTitle: "We need your parent's number before you start",
    parentPhoneGateGo: "Add the number on your dashboard",
    parentPhoneGateRetry: "I added it — start the exam",
    whatsappReportsSoonTitle: "WhatsApp reports to parents",
    whatsappReportsSoonNote:
      "Sending results to parents on WhatsApp is not available in the current pilot. It will switch on here once it is ready.",
    reportPrint: "Print exam / PDF",
    printStudentName: "Student name",
    printAnswerKeyTitle: "Answer key",
    printAnswerKeyTeacherOnly: "Teacher only — do not hand out to students.",
    printAnswerLabel: "Answer",
    printKeyNotFound: "The correct answer is not among the options — check the question.",
    printKeyAmbiguous: "Two options are identical — the correct answer is not unique.",
    printKeyTooMany: "More than six options — verify by hand.",
    printKeyMissing: "This question has no answer key.",
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type PilotKey = keyof (typeof pilotDict)["en"];

/** Pure lookup, for tests and non-React callers. */
export function pilotText(lang: Lang, key: PilotKey): string {
  return pilotDict[lang][key];
}

/** Hook: returns a translator bound to the current UI language. */
export function usePilotText(): (key: PilotKey) => string {
  const { lang } = useI18n();
  return (key) => pilotText(lang, key);
}
