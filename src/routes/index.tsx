import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  Eye,
  FileText,
  KeyRound,
  ListChecks,
  PencilLine,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/Brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "قيمني — مساعد الذكاء الاصطناعي للمدرس" },
      {
        name: "description",
        content:
          "قيمني يقترح تصحيح الامتحانات بالذكاء الاصطناعي، والمدرس يعتمد قبل ما أي درجة توصل للطالب.",
      },
      { property: "og:title", content: "قيمني — مساعد الذكاء الاصطناعي للمدرس" },
      { property: "og:description", content: "مساعدك الذكي في التدريس" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const INK = "#172126";
const TEAL = "#0E5F66";
const TEAL_DARK = "#0A4C52";
const BRONZE = "#B8792E";
const PAPER = "#F7F1E6";
const TINT = "#EFE6D6";
const LINE = "#E3D7C6";
const MUTED = "#6B6355";
const PANEL = "#FFFDF8";
const PANEL_SOFT = "#FBF6ED";
const DEEP = "#10343A";
const DEEP_LINE = "#1D5159";
const DEEP_MUTED = "#BFD0CE";
const CARD_BG = "#FFFFFF";
const CARD_SOFT = "#F8F2E8";
const CARD_INK = "#1D2B30";
const CARD_MUTED = "#706756";
const CARD_LINE = "#E3D7C6";
const CARD_TINT = "#E7F2EF";

const FEATURES = [
  {
    icon: FileText,
    title: "امتحان من ملف",
    body: "حول ملف PDF أو Word أو صورة إلى امتحان جاهز من غير إعادة كتابة.",
  },
  {
    icon: ScanLine,
    title: "تصحيح الأوراق",
    body: "ارفع أوراق الطلاب، والمساعد يقترح الدرجة مع الدليل من إجابة الطالب.",
  },
  {
    icon: ListChecks,
    title: "أسئلة متنوعة",
    body: "اختيار من متعدد، صح وخطأ، قصيرة ومقالية، بمفاتيح إجابة ومعايير تصحيح.",
  },
  {
    icon: KeyRound,
    title: "ربط الطلاب بكود",
    body: "شارك كود الانضمام مع طلابك، وراجع طلباتهم في مكان واحد.",
  },
  {
    icon: CalendarClock,
    title: "امتحانات بمواعيد",
    body: "حدد موعد نهائي لكل امتحان، وتابع التسليمات أول بأول.",
  },
  {
    icon: Eye,
    title: "نتائج واضحة للطالب",
    body: "الدرجة والملاحظات تظهر للطالب بعد اعتمادك فقط.",
  },
];

function Landing() {
  return (
    <div className="flex min-h-screen flex-col" style={{ background: PAPER, color: INK }}>
      {/* Header */}
      <header className="border-b" style={{ borderColor: LINE, background: PANEL }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 md:px-8">
          <Link to="/" aria-label="قيمني" className="rounded-sm" style={{ color: TEAL }}>
            <Brand />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              to="/auth"
              className="hidden min-h-11 items-center rounded-xl px-4 py-2 text-sm font-semibold sm:inline-flex"
              style={{ color: TEAL }}
            >
              تسجيل الدخول
            </Link>
            <Link
              to="/auth"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-semibold text-white transition-colors"
              style={{ background: TEAL }}
              onMouseEnter={(event) => {
                event.currentTarget.style.background = TEAL_DARK;
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.background = TEAL;
              }}
            >
              إنشاء حساب
              <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 py-10 md:grid-cols-[1.05fr_0.95fr] md:gap-10 md:px-8 md:py-16">
          <div className="text-center md:text-start">
            <p
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[0.8rem] font-semibold"
              style={{ borderColor: LINE, background: PANEL, color: TEAL }}
            >
              <Sparkles className="size-3.5" aria-hidden />
              مساعد الذكاء الاصطناعي للمدرس
            </p>
            <h1
              className="mx-auto mt-5 max-w-xl font-display text-[2rem] font-bold leading-[1.35] md:mx-0 md:text-[2.75rem] md:leading-[1.3]"
              style={{ color: INK }}
            >
              مساعدك الذكي <span style={{ color: TEAL }}>في التدريس</span>
            </h1>
            <p
              className="mx-auto mt-5 max-w-md text-[1rem] leading-8 md:mx-0"
              style={{ color: MUTED }}
            >
              ارفع الامتحان أو ورقة الإجابة، وراجع الدرجات المقترحة قبل ما توصل للطالب.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <Link
                to="/auth"
                className="inline-flex min-h-11 min-w-36 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[0.95rem] font-bold text-white transition-colors"
                style={{ background: TEAL }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.background = TEAL_DARK;
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.background = TEAL;
                }}
              >
                ابدأ دلوقتي
                <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex min-h-11 min-w-36 items-center justify-center rounded-xl border px-5 py-2.5 text-[0.95rem] font-bold transition-colors"
                style={{ borderColor: BRONZE, color: BRONZE, background: "transparent" }}
              >
                شوف الخطوات
              </a>
            </div>
            <p className="mt-3 text-[0.85rem]" style={{ color: MUTED }}>
              النتيجة متتنشرش غير بموافقتك
            </p>
          </div>

          {/* Product mock: AI suggestion -> teacher approval */}
          <div className="relative">
            <div
              className="rounded-2xl border p-5 shadow-[0_18px_50px_-30px_rgba(23,33,38,0.28)] md:p-6"
              style={{ background: CARD_BG, borderColor: CARD_LINE }}
            >
              <div className="flex items-center justify-between">
                <p className="text-[0.8rem] font-semibold" style={{ color: CARD_MUTED }}>
                  اقتراح تصحيح · السؤال ٣
                </p>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.7rem] font-bold"
                  style={{ background: CARD_TINT, color: TEAL }}
                >
                  <Sparkles className="size-3" aria-hidden />
                  اقتراح AI
                </span>
              </div>
              <div
                className="mt-4 rounded-xl border p-4 text-[0.85rem] leading-7"
                style={{ borderColor: CARD_LINE, background: CARD_SOFT, color: CARD_INK }}
              >
                «تتبخر مياه البحر بفعل حرارة الشمس، وتتكاثف مرة أخرى على هيئة أمطار…»
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-[0.72rem] font-semibold" style={{ color: CARD_MUTED }}>
                    الدرجة المقترحة
                  </p>
                  <p className="font-display text-2xl font-bold" style={{ color: TEAL }}>
                    <span>٤ من ٥</span>
                  </p>
                </div>
                <p className="max-w-[55%] text-[0.75rem] leading-5" style={{ color: CARD_MUTED }}>
                  الدليل: ذكر التبخر والتكاثف، لكن لم يشرح دورة الماء كاملة.
                </p>
              </div>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-[0.9rem] font-bold text-white"
                  style={{ background: BRONZE }}
                >
                  <BadgeCheck className="size-4" aria-hidden />
                  اعتماد الدرجة
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-[0.9rem] font-bold"
                  style={{ borderColor: CARD_LINE, color: BRONZE }}
                >
                  <PencilLine className="size-4" aria-hidden />
                  تعديل
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t" style={{ borderColor: LINE, background: PANEL }}>
          <div className="mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-14">
            <p className="text-[0.8rem] font-bold" style={{ color: TEAL }}>
              المميزات
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold leading-snug md:text-3xl">
              كل خطوات التقييم، من الملف للدرجة المعتمدة
            </h2>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 md:mt-8 md:gap-4 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-xl border p-4 md:p-5"
                  style={{ borderColor: LINE, background: PAPER }}
                >
                  <span
                    className="grid size-10 place-items-center rounded-lg"
                    style={{ background: TINT, color: TEAL }}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-[1rem] font-bold">{title}</h3>
                  <p className="mt-1.5 text-[0.85rem] leading-6" style={{ color: MUTED }}>
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-t" style={{ borderColor: LINE }}>
          <div className="mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-14">
            <p className="text-[0.8rem] font-bold" style={{ color: TEAL }}>
              من البداية للنتيجة
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold md:text-3xl">
              ابدأ بامتحانك. وسيب آخر قرار ليك.
            </h2>
            <div className="mt-8 grid gap-7 md:grid-cols-3 md:gap-8">
              {[
                {
                  n: "٠١",
                  title: "جهز الامتحان",
                  body: "ارفع ملف الدرس أو اكتب الأسئلة، وراجعها قبل النشر.",
                },
                {
                  n: "٠٢",
                  title: "شارك مع طلابك",
                  body: "ابعت كود الانضمام، وحدد موعد الامتحان وتابع التسليمات.",
                },
                {
                  n: "٠٣",
                  title: "راجع واعتمد",
                  body: "راجع الدرجة المقترحة والدليل، وعدل قبل ما تنشر النتيجة.",
                },
              ].map(({ n, title, body }) => (
                <div key={n} className="border-t pt-4" style={{ borderColor: LINE }}>
                  <span className="font-display text-3xl font-bold" style={{ color: BRONZE }}>
                    {n}
                  </span>
                  <h3 className="mt-4 font-bold">{title}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-7" style={{ color: MUTED }}>
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="questions"
          className="border-t"
          style={{ borderColor: DEEP_LINE, background: DEEP, color: "#EAF2F0" }}
        >
          <div className="mx-auto grid max-w-6xl gap-7 px-5 py-10 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:px-8 md:py-14">
            <div>
              <p className="text-[0.8rem] font-bold" style={{ color: "#D79A4A" }}>
                قبل ما تبدأ
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold md:text-3xl">أسئلة سريعة</h2>
              <p className="mt-4 max-w-xs text-sm leading-7" style={{ color: DEEP_MUTED }}>
                المساعد يقترح. وإنت تراجع وتقرر.
              </p>
            </div>
            <div className="divide-y" style={{ borderColor: DEEP_LINE }}>
              {[
                {
                  q: "الدرجة بتوصل للطالب على طول؟",
                  a: "لأ. الدرجة والملاحظات بتظهر بعد ما تراجعها وتعتمد نشرها.",
                },
                {
                  q: "أقدر أعدل اقتراح التصحيح؟",
                  a: "أيوه. تقدر تعدل الدرجة والملاحظات قبل الاعتماد.",
                },
                {
                  q: "أبدأ من ورقة ولا لازم أكتب كل حاجة؟",
                  a: "تقدر ترفع PDF أو Word أو صورة، أو تكتب الأسئلة بنفسك.",
                },
              ].map(({ q, a }) => (
                <div
                  key={q}
                  className="py-5 first:pt-0 last:pb-0"
                  style={{ borderColor: DEEP_LINE }}
                >
                  <h3 className="text-[0.95rem] font-bold">{q}</h3>
                  <p className="mt-2 text-sm leading-7" style={{ color: DEEP_MUTED }}>
                    {a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t" style={{ borderColor: LINE }}>
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-5 py-10 text-center md:flex-row md:text-start md:px-8 md:py-14">
            <div>
              <h2 className="font-display text-2xl font-bold md:text-3xl">جاهز تبدأ أول امتحان؟</h2>
              <p className="mt-3 text-sm leading-7" style={{ color: MUTED }}>
                من تجهيز الأسئلة لمراجعة النتيجة، في مكان واحد.
              </p>
            </div>
            <Link
              to="/auth"
              className="inline-flex min-h-11 min-w-40 shrink-0 items-center justify-center gap-3 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
              style={{ background: TEAL }}
            >
              إنشاء حساب
              <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t" style={{ borderColor: LINE, background: PANEL }}>
        <div
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 text-[0.8rem] md:px-8"
          style={{ color: MUTED }}
        >
          <span style={{ color: TEAL }}>
            <Brand />
          </span>
          <div className="flex items-center gap-5">
            <Link to="/terms" className="hover:opacity-70">
              الشروط
            </Link>
            <Link to="/privacy" className="hover:opacity-70">
              الخصوصية
            </Link>
            <span>© ٢٠٢٦ قيمني</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
