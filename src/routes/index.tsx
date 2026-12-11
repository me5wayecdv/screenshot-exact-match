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
  ShieldCheck,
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

/*
 * Landing (design v3, "Papyrus × Palm × Clay"). Every colour comes from the
 * design tokens in src/styles.css through Tailwind's semantic classes, so the
 * page follows the theme and never carries its own palette. Copy is factual:
 * no customer counts, no testimonials, no awards.
 */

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

const STEPS = [
  {
    n: "١",
    title: "جهز الامتحان",
    body: "ارفع ملف الدرس أو اكتب الأسئلة، وراجعها قبل النشر.",
  },
  {
    n: "٢",
    title: "شارك مع طلابك",
    body: "ابعت كود الانضمام، وحدد موعد الامتحان وتابع التسليمات.",
  },
  {
    n: "٣",
    title: "راجع واعتمد",
    body: "راجع الدرجة المقترحة والدليل، وعدل قبل ما تنشر النتيجة.",
  },
];

const FAQ = [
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
];

function Landing() {
  return (
    <div className="landing-page flex min-h-screen flex-col text-foreground">
      <header className="landing-header">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 md:px-8">
          <Link to="/" aria-label="قيمني" className="rounded-sm text-primary">
            <Brand />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/auth"
              className="hidden min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-primary hover:bg-secondary sm:inline-flex"
            >
              تسجيل الدخول
            </Link>
            <Link
              to="/auth"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              إنشاء حساب
              <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: one espresso card, text on the start side, the product on the end side. */}
        <section className="mx-auto w-full max-w-6xl px-5 pt-6 md:px-8 md:pt-10">
          <div className="landing-hero grid items-center gap-8 p-6 md:grid-cols-[1.05fr_0.95fr] md:gap-10 md:p-10">
            <div className="text-center md:text-start">
              <p className="section-kicker section-kicker-light">
                <Sparkles className="size-3.5" aria-hidden />
                مساعد الذكاء الاصطناعي للمدرس
              </p>
              <h1 className="mx-auto mt-5 max-w-xl font-display text-[2.1rem] font-bold leading-[1.3] md:mx-0 md:text-[2.9rem] md:leading-[1.25]">
                راجع إجابات طلابك. <span className="signal">واعتمد الدرجة</span> بنفسك.
              </h1>
              <p className="mx-auto mt-5 max-w-md text-[1rem] leading-8 text-sidebar-foreground/80 md:mx-0">
                ارفع الامتحان أو ورقة الإجابة، وراجع الدرجات المقترحة قبل ما توصل للطالب.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
                <Link
                  to="/auth"
                  className="inline-flex min-h-12 min-w-40 items-center justify-center gap-2 rounded-lg bg-sidebar-primary px-6 text-[0.95rem] font-bold text-sidebar-primary-foreground transition-colors hover:bg-sidebar-primary/90"
                >
                  ابدأ دلوقتي
                  <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-12 min-w-40 items-center justify-center rounded-lg border border-sidebar-foreground/30 px-6 text-[0.95rem] font-bold text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
                >
                  شوف الخطوات
                </a>
              </div>
              <p className="mt-4 inline-flex items-center gap-1.5 text-[0.85rem] text-sidebar-foreground/70">
                <ShieldCheck className="size-4 text-sidebar-primary" aria-hidden />
                النتيجة متتنشرش غير بموافقتك
              </p>
            </div>

            {/* Product preview: AI suggestion -> teacher decision. */}
            <div className="rounded-xl border border-border bg-card p-5 text-card-foreground shadow-lift md:p-6">
              <div className="flex items-center justify-between">
                <p className="text-[0.8rem] font-semibold text-muted-foreground">
                  اقتراح تصحيح · السؤال ٣
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/8 px-2.5 py-1 text-[0.7rem] font-bold text-primary">
                  <Sparkles className="size-3" aria-hidden />
                  اقتراح AI
                </span>
              </div>
              <div className="mt-4 rounded-lg border border-border bg-muted p-4 text-[0.85rem] leading-7">
                «تتبخر مياه البحر بفعل حرارة الشمس، وتتكاثف مرة أخرى على هيئة أمطار…»
              </div>
              <div className="mt-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[0.72rem] font-semibold text-muted-foreground">الدرجة المقترحة</p>
                  <p className="font-display text-2xl font-bold text-primary">٤ من ٥</p>
                </div>
                <p className="max-w-[55%] text-[0.75rem] leading-5 text-muted-foreground">
                  الدليل: ذكر التبخر والتكاثف، لكن لم يشرح دورة الماء كاملة.
                </p>
              </div>
              <div className="mt-5 rounded-lg border border-accent/40 bg-accent-soft p-3">
                <p className="text-[0.72rem] font-semibold text-accent">قرارك</p>
                <div className="mt-2 flex gap-2.5">
                  <button
                    type="button"
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent text-[0.9rem] font-bold text-accent-foreground"
                  >
                    <BadgeCheck className="size-4" aria-hidden />
                    اعتماد الدرجة
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-accent/50 bg-card px-4 text-[0.9rem] font-bold text-accent"
                  >
                    <PencilLine className="size-4" aria-hidden />
                    تعديل
                  </button>
                </div>
              </div>
            </div>
            <span className="landing-hero-index" dir="ltr">
              QAYYIMNI · 01
            </span>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-16">
          <p className="section-kicker">المميزات</p>
          <h2 className="mt-4 font-display text-2xl font-bold leading-snug md:text-3xl">
            كل خطوات التقييم، من الملف للدرجة المعتمدة
          </h2>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 md:mt-8 md:gap-4 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="feature-panel border border-border bg-card p-4 md:p-5">
                <span className="feature-icon">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-[1rem] font-bold">{title}</h3>
                <p className="mt-1.5 text-[0.85rem] leading-6 text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-16">
            <p className="section-kicker">من البداية للنتيجة</p>
            <h2 className="mt-4 font-display text-2xl font-bold md:text-3xl">
              ابدأ بامتحانك. وسيب آخر قرار ليك.
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
              {STEPS.map(({ n, title, body }) => (
                <div key={n} className="rounded-xl border border-border bg-background p-5">
                  <span className="step-number">{n}</span>
                  <h3 className="mt-4 font-bold">{title}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="questions" className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-16">
          <div className="grid gap-7 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
            <div>
              <p className="section-kicker">قبل ما تبدأ</p>
              <h2 className="mt-4 font-display text-2xl font-bold md:text-3xl">أسئلة سريعة</h2>
              <p className="mt-4 max-w-xs text-sm leading-7 text-muted-foreground">
                المساعد يقترح. وإنت تراجع وتقرر.
              </p>
            </div>
            <div className="divide-y divide-border rounded-xl border border-border bg-card px-5">
              {FAQ.map(({ q, a }) => (
                <div key={q} className="py-5">
                  <h3 className="text-[0.95rem] font-bold">{q}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 pb-14 md:px-8 md:pb-20">
          <div className="landing-close flex flex-col items-center justify-between gap-6 p-7 text-center md:flex-row md:p-10 md:text-start">
            <div>
              <h2 className="font-display text-2xl font-bold md:text-3xl">جاهز تبدأ أول امتحان؟</h2>
              <p className="mt-3 text-sm leading-7 text-sidebar-foreground/75">
                من تجهيز الأسئلة لمراجعة النتيجة، في مكان واحد.
              </p>
            </div>
            <Link
              to="/auth"
              className="inline-flex min-h-12 min-w-44 shrink-0 items-center justify-center gap-3 rounded-lg bg-sidebar-primary px-6 text-sm font-bold text-sidebar-primary-foreground transition-colors hover:bg-sidebar-primary/90"
            >
              إنشاء حساب
              <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 text-[0.8rem] text-muted-foreground md:px-8">
          <span className="text-primary">
            <Brand />
          </span>
          <div className="flex items-center gap-5">
            <Link to="/terms" className="hover:text-foreground">
              الشروط
            </Link>
            <Link to="/privacy" className="hover:text-foreground">
              الخصوصية
            </Link>
            <span dir="ltr">© 2026 Qayyimni</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
