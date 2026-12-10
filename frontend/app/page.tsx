import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  Building2,
  Captions,
  Check,
  Clapperboard,
  FileText,
  Film,
  Images,
  Languages,
  Layers,
  Megaphone,
  Music2,
  Palette,
  PenLine,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getToken } from "@/lib/api/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { HeroDemo } from "@/components/landing/hero-demo";
import { TemplateShowcase } from "@/components/landing/template-showcase";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "PropReel – Video ads for real-estate projects",
  description:
    "Turn your project's details, photos and clips into on-brand video ads with voiceover, captions and music. Reels, feed and YouTube formats.",
};

const SIGN_UP = "/login?mode=register";

export default async function LandingPage() {
  const signedIn = Boolean(await getToken());
  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50">
      <Nav signedIn={signedIn} />
      <main>
        <Hero signedIn={signedIn} />
        <InputsStrip />
        <HowItWorks />
        <Features />
        <Templates />
        <Audiences />
        <Pricing signedIn={signedIn} />
        <Faq />
        <FinalCta signedIn={signedIn} />
      </main>
      <Footer />
    </div>
  );
}

/* ---------- Building blocks ---------- */

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="PropReel home">
      <span className="flex size-8 items-center justify-center rounded-lg bg-ink-900 text-brand-500">
        <Clapperboard className="size-4" />
      </span>
      <span className="font-display text-xl font-semibold tracking-wide">PropReel</span>
    </Link>
  );
}

function PrimaryCta({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
        className,
      )}
    >
      {children}
    </Link>
  );
}

function SecondaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-slate-800 ring-1 ring-slate-200 transition hover:bg-slate-100"
    >
      {children}
    </Link>
  );
}

function SectionHeading({ eyebrow, title, intro, center = true }: { eyebrow: string; title: string; intro?: string; center?: boolean }) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">{title}</h2>
      {intro ? <p className="mt-4 text-base leading-relaxed text-slate-500">{intro}</p> : null}
    </div>
  );
}

function Section({ id, children, className }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-20 px-6 py-20 sm:py-28", className)}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

/* ---------- Sections ---------- */

function Nav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-slate-50/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-7 text-sm text-slate-600 md:flex">
          <a href="#how" className="hover:text-slate-900">How it works</a>
          <a href="#features" className="hover:text-slate-900">Features</a>
          <a href="#templates" className="hover:text-slate-900">Templates</a>
          <a href="#pricing" className="hover:text-slate-900">Pricing</a>
          <a href="#faq" className="hover:text-slate-900">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle className="hidden sm:flex" />
          {signedIn ? (
            <PrimaryCta href="/dashboard" className="h-9 rounded-lg px-4">
              Open dashboard <ArrowRight className="size-4" />
            </PrimaryCta>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:block">
                Sign in
              </Link>
              <PrimaryCta href={SIGN_UP} className="h-9 rounded-lg px-4">
                Start free
              </PrimaryCta>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative px-6 pb-20 pt-14 sm:pt-20">
      {/* Background: faint grid fading out, plus a warm glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--color-slate-200)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-slate-200)_1px,transparent_1px)] bg-[size:56px_56px] opacity-50 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
            <Building2 className="size-3.5 text-brand-600" /> Built for real-estate marketing teams
          </p>
          <h1 className="mt-6 text-balance font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl xl:text-6xl">
            Property video ads, <span className="text-brand-600">written and rendered</span> for you.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
            Add your project&apos;s details, photos and clips. PropReel writes the story, adds voiceover, captions and music,
            and renders on-brand ads for Reels, feeds and YouTube.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {signedIn ? (
              <PrimaryCta href="/dashboard/create">
                Create a video <ArrowRight className="size-4" />
              </PrimaryCta>
            ) : (
              <PrimaryCta href={SIGN_UP}>
                Create your first video free <ArrowRight className="size-4" />
              </PrimaryCta>
            )}
            <SecondaryCta href="#templates">See the templates</SecondaryCta>
          </div>
          <ul className="mt-10 grid max-w-lg grid-cols-1 gap-3 text-sm text-slate-600 sm:grid-cols-3">
            {["10 free credits on sign-up", "9:16, 1:1 and 16:9", "No editing skills needed"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="size-4 shrink-0 text-emerald-600" /> {item}
              </li>
            ))}
          </ul>
        </div>
        <HeroDemo />
      </div>
    </section>
  );
}

function InputsStrip() {
  const inputs = [
    { icon: FileText, label: "Project details" },
    { icon: Images, label: "Photos" },
    { icon: Film, label: "Video clips" },
    { icon: PenLine, label: "Your own script" },
    { icon: Megaphone, label: "Your own voice" },
    { icon: Palette, label: "Logo and brand" },
  ];
  return (
    <div className="border-y border-slate-200 bg-white px-6 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 lg:flex-row lg:justify-between">
        <p className="shrink-0 text-sm font-medium text-slate-500">Start from whatever you already have</p>
        <ul className="flex flex-wrap justify-center gap-x-7 gap-y-3">
          {inputs.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Icon className="size-4 text-brand-600" /> {label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    {
      title: "Add your project",
      body: "Location, configurations, price, amenities, nearby landmarks and RERA number, plus the photos and clips you already have.",
    },
    {
      title: "Choose how the story is told",
      body: "Let AI write it from your project facts, paste your own script word for word, or build it from your clips in order.",
    },
    {
      title: "Pick templates and render",
      body: "Choose up to four styles at once, review every scene in a live preview, then render MP4s ready to post or run as ads.",
    },
  ];
  return (
    <Section id="how">
      <SectionHeading eyebrow="How it works" title="From brochure to finished ad in three steps" />
      <ol className="mt-14 grid gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="relative rounded-2xl bg-white p-7 ring-1 ring-slate-200">
            <span className="font-display text-5xl font-semibold text-brand-500/40">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Features() {
  return (
    <Section id="features" className="bg-white">
      <SectionHeading
        eyebrow="Features"
        title="Everything an ad needs, handled"
        intro="The writing, the voice, the captions, the music and the edit, in one place and consistent with your brand."
      />
      <div className="mt-14 grid gap-4 md:grid-cols-6">
        <FeatureCard
          className="md:col-span-4"
          icon={Sparkles}
          title="A story written from your facts"
          body="PropReel writes the hook, scene text and voiceover from the details you enter, following each template's pacing. It only uses facts you provide, so prices and amenities are never made up. Prefer your own words? Paste a script and keep it exactly."
        >
          <div className="mt-6 grid gap-2 sm:grid-cols-3">
            {[
              ["Hook", "Wake up above the city"],
              ["Lifestyle", "Resort living, every day"],
              ["Call to action", "Book your site visit today"],
            ].map(([label, text]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
                <p className="mt-1 font-display text-sm font-semibold">{text}</p>
              </div>
            ))}
          </div>
        </FeatureCard>
        <FeatureCard
          className="md:col-span-2"
          icon={Captions}
          title="Your clips, captioned"
          body="Upload walkthroughs or pitches. Trim each clip, keep or mute its sound, and the speech becomes word-by-word captions."
        />
        <FeatureCard
          className="md:col-span-2"
          icon={Languages}
          title="Voiceover in 9 languages"
          body="English, Hindi, Marathi, Tamil, Telugu, Kannada, Gujarati, Bengali and Malayalam. Or upload your own recording."
        />
        <FeatureCard
          className="md:col-span-2"
          icon={Music2}
          title="Music that fits"
          body="Tracks picked to match the mood of the story, faded in and out, and turned down whenever someone speaks."
        />
        <FeatureCard
          className="md:col-span-2"
          icon={Palette}
          title="Always on brand"
          body="Your colours, font and logo on every video, with per-video overrides for co-branded campaigns."
        />
        <FeatureCard
          className="md:col-span-3"
          icon={Layers}
          title="Every format from one story"
          body="Vertical 9:16 for Reels and Shorts, square 1:1 for feeds, and 16:9 for YouTube and your website."
        >
          <div className="mt-6 flex items-end gap-3" aria-hidden>
            <div className="h-28 w-16 rounded-lg bg-ink-900/90 ring-1 ring-slate-200" />
            <div className="size-24 rounded-lg bg-brand-500/70 ring-1 ring-slate-200" />
            <div className="h-20 w-36 rounded-lg bg-slate-300 ring-1 ring-slate-200" />
          </div>
        </FeatureCard>
        <FeatureCard
          className="md:col-span-3"
          icon={ShieldCheck}
          title="Details that matter in real estate"
          body="Your RERA number, phone and website appear on the closing card automatically. Edit any scene with a live preview before you render, and failed renders are refunded."
        />
      </div>
    </Section>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  body,
  className,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-2xl bg-slate-50 p-7 ring-1 ring-slate-200", className)}>
      <span className="flex size-10 items-center justify-center rounded-xl bg-ink-900 text-brand-500">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-5 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
      {children}
    </div>
  );
}

function Templates() {
  return (
    <Section id="templates">
      <SectionHeading
        eyebrow="Templates"
        title="Eight styles, one story"
        intro="Same project, eight very different ads. Hover over a template to play it, or render up to four at once and compare."
      />
      <div className="mt-14">
        <TemplateShowcase />
      </div>
    </Section>
  );
}

function Audiences() {
  const groups = [
    {
      icon: Building2,
      title: "Developers",
      body: "Launch campaigns for every tower and phase without briefing an agency each time.",
    },
    {
      icon: Users,
      title: "Brokers and channel partners",
      body: "Turn every listing into a short video for WhatsApp, Instagram and portals, in your client's language.",
    },
    {
      icon: Megaphone,
      title: "Marketing agencies",
      body: "Produce more variations for more clients, each in their own brand kit, and test which style performs.",
    },
  ];
  return (
    <Section className="bg-white">
      <SectionHeading eyebrow="Who it's for" title="Made for the people who sell homes" />
      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {groups.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-2xl p-7 ring-1 ring-slate-200">
            <Icon className="size-6 text-brand-600" />
            <h3 className="mt-4 text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Pricing({ signedIn }: { signedIn: boolean }) {
  const points = [
    "10 free credits when you create an account",
    "1 credit per rendered video, in any template or format",
    "Writing, editing and previews don't use credits",
    "Failed renders are refunded automatically",
  ];
  return (
    <Section id="pricing">
      <div className="keep-palette grid items-center gap-10 rounded-3xl bg-ink-900 p-8 text-white sm:p-12 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-500">Pricing</p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">Pay per video. Start free.</h2>
          <p className="mt-4 text-slate-300">
            No subscription to begin with. You only spend credits when you render a finished video.
          </p>
          <div className="mt-8">
            <Link
              href={signedIn ? "/dashboard/billing" : SIGN_UP}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-[#0f172a] transition hover:bg-brand-600"
            >
              {signedIn ? "View your credits" : "Claim 10 free credits"} <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <ul className="grid gap-3">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-3 rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
              <Check className="mt-0.5 size-4 shrink-0 text-brand-500" />
              <span className="text-sm text-slate-200">{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function Faq() {
  const items = [
    {
      q: "Do I need any video editing experience?",
      a: "No. You fill in your project details and choose a template; PropReel handles the script, timing, transitions, captions and music. You can still edit any scene's text before rendering.",
    },
    {
      q: "Can I use my own footage and voice?",
      a: "Yes. Upload video clips, trim them and choose whether each keeps its own sound. Speech in your clips is transcribed into captions. You can also upload your own voiceover recording instead of an AI voice.",
    },
    {
      q: "Which languages are supported?",
      a: "Voiceovers can be generated in English, Hindi, Marathi, Tamil, Telugu, Kannada, Gujarati, Bengali and Malayalam, and the on-screen text is written in the language you choose.",
    },
    {
      q: "What sizes do the videos come in?",
      a: "Every template renders in vertical 9:16, square 1:1 and landscape 16:9, so the same story works for Reels, Shorts, feed posts, YouTube and your website.",
    },
    {
      q: "Can I use the music commercially?",
      a: "The built-in starter tracks are free to use in your ads. You can also upload tracks you hold the rights to, and they become part of your library.",
    },
    {
      q: "What happens if a render fails?",
      a: "The credit for that render is refunded automatically, and you can try again.",
    },
  ];
  return (
    <Section id="faq" className="bg-white">
      <SectionHeading eyebrow="FAQ" title="Questions, answered" />
      <div className="mx-auto mt-12 max-w-3xl divide-y divide-slate-200 border-y border-slate-200">
        {items.map(({ q, a }) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-medium [&::-webkit-details-marker]:hidden">
              {q}
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-3 pr-10 text-sm leading-relaxed text-slate-500">{a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

function FinalCta({ signedIn }: { signedIn: boolean }) {
  return (
    <Section>
      <div className="text-center">
        <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-5xl">
          Your next launch deserves a better video.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-slate-500">
          Set up your first project and see four versions of your ad before you spend a credit.
        </p>
        <div className="mt-8 flex justify-center">
          <PrimaryCta href={signedIn ? "/dashboard/create" : SIGN_UP}>
            {signedIn ? "Create a video" : "Start free"} <ArrowRight className="size-4" />
          </PrimaryCta>
        </div>
      </div>
    </Section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-200 px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <Logo />
          <p className="text-xs text-slate-500">Video ads for real-estate projects.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-6 text-sm text-slate-500">
          <a href="#features" className="hover:text-slate-900">Features</a>
          <a href="#templates" className="hover:text-slate-900">Templates</a>
          <a href="#pricing" className="hover:text-slate-900">Pricing</a>
          <Link href="/login" className="hover:text-slate-900">Sign in</Link>
        </nav>
        <p className="text-xs text-slate-400">© {new Date().getFullYear()} PropReel</p>
      </div>
    </footer>
  );
}
