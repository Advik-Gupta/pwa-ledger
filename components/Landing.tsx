"use client";

import { AnimatePresence, MotionConfig, motion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight,
  Bell,
  Check,
  CloudOff,
  Layers,
  Lock,
  Minus,
  PieChart,
  Plane,
  QrCode,
  ScanLine,
  Sparkles,
  Users,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

const ease = [0.2, 0.8, 0.2, 1] as const;

const rise = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
};

function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

function Phone({ src, alt, className, priority }: { src: string; alt: string; className?: string; priority?: boolean }) {
  return (
    <div className={cx("rounded-[44px] bg-[#111] p-[9px] shadow-[0_30px_80px_-20px_rgba(17,17,17,0.45)] ring-1 ring-black/10", className)}>
      <img src={src} alt={alt} width={390} height={844} loading={priority ? "eager" : "lazy"} className="block h-auto w-full rounded-[36px]" />
    </div>
  );
}

function Toast({ icon, title, body, tone, className, delay }: { icon: ReactNode; title: string; body: string; tone: "accent" | "pos"; className?: string; delay: number }) {
  return (
    <motion.div
      className={cx("absolute z-20 flex w-[250px] items-start gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-soft backdrop-blur", className)}
      initial={{ opacity: 0, y: 16, scale: 0.94 }}
      animate={{ opacity: 1, y: [0, -6, 0], scale: 1 }}
      transition={{ opacity: { delay, duration: 0.5 }, scale: { delay, duration: 0.5, ease }, y: { delay: delay + 0.5, duration: 5, repeat: Infinity, ease: "easeInOut" } }}
    >
      <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", tone === "pos" ? "bg-pos-soft text-pos" : "bg-accent-soft text-accent")}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold leading-snug">{title}</span>
        <span className="block text-[12px] leading-snug text-muted">{body}</span>
      </span>
    </motion.div>
  );
}

type Node = { id: string; label: string; paid: string; x: number; y: number };

const NODES: Node[] = [
  { id: "a", label: "You", paid: "paid ₹900", x: 230, y: 60 },
  { id: "b", label: "Riya", paid: "paid ₹300", x: 80, y: 250 },
  { id: "c", label: "Kabir", paid: "paid ₹100", x: 380, y: 250 },
];

const BEFORE = [
  { from: "b", to: "a", amount: "₹200" },
  { from: "c", to: "a", amount: "₹266.67" },
  { from: "c", to: "b", amount: "₹66.67" },
];

const AFTER = [
  { from: "c", to: "a", amount: "₹333.33" },
  { from: "b", to: "a", amount: "₹133.33" },
];

function arrow(fromId: string, toId: string) {
  const f = NODES.find((n) => n.id === fromId) ?? NODES[0];
  const t = NODES.find((n) => n.id === toId) ?? NODES[0];
  const dx = t.x - f.x;
  const dy = t.y - f.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const r = 44;
  const sx = f.x + ux * r;
  const sy = f.y + uy * r;
  const ex = t.x - ux * (r + 8);
  const ey = t.y - uy * (r + 8);
  const mx = (sx + ex) / 2 - uy * 22;
  const my = (sy + ey) / 2 + ux * 22;
  return { d: `M${sx},${sy} Q${mx},${my} ${ex},${ey}`, lx: (sx + ex) / 2 - uy * 34, ly: (sy + ey) / 2 + ux * 34 };
}

function SettleDemo() {
  const [after, setAfter] = useState(false);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setAfter((a) => !a), 3800);
    return () => clearInterval(t);
  }, [auto]);
  const list = after ? AFTER : BEFORE;

  return (
    <div className="rounded-[32px] border border-line bg-surface p-5 shadow-soft sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-surface-2 p-1 text-[13px] font-medium">
          {(["Pay everyone back", "Simplified"] as const).map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setAuto(false);
                setAfter(i === 1);
              }}
              className={cx("relative whitespace-nowrap rounded-full px-3 py-1.5 transition-colors", after === (i === 1) ? "text-fg" : "text-muted")}
            >
              {after === (i === 1) && <motion.span layoutId="demo-pill" className="absolute inset-0 rounded-full bg-surface shadow-soft" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <motion.span key={list.length} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cx("whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold", after ? "bg-pos-soft text-pos" : "bg-neg-soft text-neg")}>
          {list.length} payments
        </motion.span>
      </div>
      <svg viewBox="0 0 460 320" className="mt-2 block h-auto w-full" role="img" aria-label={after ? "Kabir pays you ₹333.33 and Riya pays you ₹133.33" : "Riya pays you ₹200, Kabir pays you ₹266.67 and Kabir pays Riya ₹66.67"}>
        <defs>
          <marker id="head" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
          </marker>
        </defs>
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => {
            const a = arrow(p.from, p.to);
            return (
              <motion.g key={`${after}-${p.from}-${p.to}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <motion.path
                  d={a.d}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  markerEnd="url(#head)"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, delay: i * 0.18, ease }}
                />
                <motion.g initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.18 }}>
                  <rect x={a.lx - 38} y={a.ly - 14} width={76} height={28} rx={14} fill="var(--surface)" stroke="var(--line)" />
                  <text x={a.lx} y={a.ly + 5} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--fg)">
                    {p.amount}
                  </text>
                </motion.g>
              </motion.g>
            );
          })}
        </AnimatePresence>
        {NODES.map((n) => (
          <g key={n.id}>
            <circle cx={n.x} cy={n.y} r={40} fill={n.id === "a" ? "var(--fg)" : "var(--surface-2)"} stroke="var(--line)" />
            <text x={n.x} y={n.y + 1} textAnchor="middle" fontSize={15} fontWeight={600} fill={n.id === "a" ? "var(--bg)" : "var(--fg)"}>
              {n.label}
            </text>
            <text x={n.x} y={n.y + 17} textAnchor="middle" fontSize={11} fill={n.id === "a" ? "var(--bg)" : "var(--muted)"} opacity={0.8}>
              {n.paid}
            </text>
          </g>
        ))}
      </svg>
      <p className="text-center text-[14px] text-muted">
        {after ? "Kabir pays you directly. Riya pays you less. Done in two." : "Kabir owes both of you, so the same money moves twice."}
      </p>
    </div>
  );
}

const FEATURES: { icon: ReactNode; title: string; text: string; wide?: boolean; image?: string }[] = [
  { icon: <Sparkles size={20} />, title: "Fewest payments, worked out for you", text: "Pocket Ledger finds the smallest set of payments that clears the whole group, and shows exactly how each number was reached.", wide: true, image: "/landing/settle.webp" },
  { icon: <ScanLine size={20} />, title: "Scan the bill, split by dish", text: "Point at a restaurant bill. Items are read on your phone, even offline. Tap who had what, and GST and service charge are shared fairly." },
  { icon: <Plane size={20} />, title: "Trips stay separate", text: "Trip mode files every expense under the trip and keeps your holiday out of your monthly budget." },
  { icon: <Bell size={20} />, title: "Friends hear about it, gently", text: "They are notified when you add an expense or they get paid. Reminders are capped at one a day, with quiet hours at night." },
  { icon: <QrCode size={20} />, title: "Pay in one tap with UPI", text: "Friends see your UPI QR on your profile with the amount already filled in. Open any UPI app and it is done." },
  { icon: <PieChart size={20} />, title: "Your own spending, too", text: "Budgets, category insights, recurring bills and a monthly recap. One app for money you share and money you don't.", wide: true, image: "/landing/insights.webp" },
  { icon: <Layers size={20} />, title: "Every way to split", text: "Equal, by shares, by percent, exact amounts or item by item. Odd paise stay with the payer, so nobody owes ₹0.01." },
  { icon: <CloudOff size={20} />, title: "Works without internet", text: "Add, scan and settle in airplane mode. Everything syncs the moment you are back online." },
  { icon: <Lock size={20} />, title: "Private by default", text: "PIN lock, one-tap backups and no ads. Your ledger lives on your phone first, and an account is optional." },
];

const COMPARE: { label: string; us: true; them: "yes" | "no" | string }[] = [
  { label: "Groups, friends and unequal splits", us: true, them: "yes" },
  { label: "Simplified group debts", us: true, them: "yes" },
  { label: "Unlimited expenses, free", us: true, them: "Often limited" },
  { label: "Scan a bill and split by item", us: true, them: "Often paid" },
  { label: "Fully works offline", us: true, them: "Rarely" },
  { label: "Personal budgets and insights", us: true, them: "no" },
  { label: "Trips kept out of monthly spending", us: true, them: "no" },
  { label: "UPI QR with the amount filled in", us: true, them: "no" },
  { label: "Find friends from your contacts", us: true, them: "Some" },
  { label: "No ads", us: true, them: "Often ads" },
];

const GALLERY = [
  { src: "/landing/home.webp", caption: "Your month at a glance" },
  { src: "/landing/people.webp", caption: "Who owes what, already simplified" },
  { src: "/landing/settle.webp", caption: "The settle-up plan" },
  { src: "/landing/trip.webp", caption: "Trip summary by day and person" },
  { src: "/landing/person.webp", caption: "Every balance explained" },
  { src: "/landing/home-dark.webp", caption: "Beautiful in dark mode" },
];

const MARQUEE = ["Equal, shares, % or exact", "Bill scanner", "Trip mode", "UPI QR", "Budgets", "Monthly recap", "Works offline", "PIN lock", "Reminders", "Contacts", "Dark mode", "CSV export"];

export function Landing() {
  const scroller = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ container: scroller });
  const leftY = useTransform(scrollY, [0, 700], [0, -60]);
  const rightY = useTransform(scrollY, [0, 700], [0, -110]);
  const centerY = useTransform(scrollY, [0, 700], [0, 30]);
  const navBg = useTransform(scrollY, [0, 80], [0, 1]);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={scroller} className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-bg text-fg">
        <motion.header className="sticky top-0 z-40" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <motion.div className="absolute inset-0 border-b border-line bg-bg/80 backdrop-blur-xl" style={{ opacity: navBg }} />
          <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
            <span className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-[9px]" />
              <span className="text-[16px] font-semibold tracking-tight">Pocket Ledger</span>
            </span>
            <nav className="flex items-center gap-1 sm:gap-2">
              <a href="#features" className="hidden rounded-full px-3 py-2 text-[14px] text-muted hover:text-fg sm:block">
                Features
              </a>
              <a href="#compare" className="hidden rounded-full px-3 py-2 text-[14px] text-muted hover:text-fg sm:block">
                Compare
              </a>
              <Link href="/?auth=login" className="rounded-full px-3 py-2 text-[14px] font-medium">
                Sign in
              </Link>
              <Link href="/?auth=signup" className="rounded-full bg-fg px-4 py-2 text-[14px] font-medium text-bg">
                Get started
              </Link>
            </nav>
          </div>
        </motion.header>

        <section className="relative">
          <div className="pointer-events-none absolute inset-0 -top-16 overflow-hidden">
            <motion.div className="absolute left-[-10%] top-[-10%] h-[520px] w-[520px] rounded-full bg-accent opacity-[0.16] blur-[110px]" animate={{ x: [0, 60, 0], y: [0, 40, 0] }} transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }} />
            <motion.div className="absolute right-[-8%] top-[20%] h-[460px] w-[460px] rounded-full bg-pos opacity-[0.12] blur-[110px]" animate={{ x: [0, -50, 0], y: [0, 50, 0] }} transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }} />
          </div>
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-10 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pb-20 lg:pt-16">
            <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.09 } } }}>
              <motion.div variants={rise} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[13px] text-muted backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-pos" /> Free · Works offline · Made for India
              </motion.div>
              <motion.h1 variants={rise} className="mt-5 text-[44px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[60px] lg:text-[68px]">
                Split trips. Track spending.{" "}
                <span className="bg-gradient-to-r from-accent to-pos bg-clip-text text-transparent">Settle in fewer payments.</span>
              </motion.h1>
              <motion.p variants={rise} className="mt-5 max-w-[520px] text-[18px] leading-relaxed text-muted">
                Everything you use a split app for, plus a personal budget tracker and a bill scanner. One free app for you and your friends that keeps working when the signal does not.
              </motion.p>
              <motion.div variants={rise} className="mt-8 flex flex-wrap gap-3">
                <Link href="/?auth=signup" className="group flex h-[52px] items-center gap-2 rounded-full bg-accent px-6 text-[16px] font-semibold text-accent-fg shadow-[0_12px_30px_-10px_var(--accent)]">
                  Get started free <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </Link>
                <Link href="/?local=1" className="flex h-[52px] items-center rounded-full border border-line bg-surface px-6 text-[16px] font-medium">
                  Try without an account
                </Link>
              </motion.div>
              <motion.ul variants={rise} className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-muted">
                {["No ads", "No expense limits", "Sign up with your mobile number"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check size={16} className="text-pos" /> {t}
                  </li>
                ))}
              </motion.ul>
            </motion.div>

            <div className="relative mx-auto h-[500px] w-full max-w-[520px] sm:h-[640px]">
              <motion.div style={{ y: leftY }} className="absolute left-0 top-16 w-[200px] sm:w-[230px]" initial={{ opacity: 0, x: 40, rotate: 0 }} animate={{ opacity: 1, x: 0, rotate: -7 }} transition={{ duration: 0.9, ease, delay: 0.25 }}>
                <Phone src="/landing/settle.webp" alt="The settle-up plan for a Goa trip" />
              </motion.div>
              <motion.div style={{ y: rightY }} className="absolute right-0 top-24 w-[200px] sm:w-[230px]" initial={{ opacity: 0, x: -40, rotate: 0 }} animate={{ opacity: 1, x: 0, rotate: 7 }} transition={{ duration: 0.9, ease, delay: 0.35 }}>
                <Phone src="/landing/people.webp" alt="Balances with friends" />
              </motion.div>
              <motion.div style={{ y: centerY }} className="absolute left-1/2 top-0 z-10 w-[230px] -translate-x-1/2 sm:w-[260px]" initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.1 }}>
                <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
                  <Phone src="/landing/home.webp" alt="Pocket Ledger home screen" priority />
                </motion.div>
              </motion.div>
              <Toast className="-left-2 top-[52%] sm:-left-8" delay={1.1} tone="accent" icon={<Bell size={18} />} title="Riya added Beach shack dinner" body="You owe ₹1,080 · Goa trip" />
              <Toast className="-right-2 bottom-10 sm:-right-6" delay={1.6} tone="pos" icon={<WalletCards size={18} />} title="Kabir paid you ₹7,855" body="Goa trip is settled for you" />
            </div>
          </div>
        </section>

        <div className="relative overflow-hidden border-y border-line bg-surface py-4">
          <motion.div className="flex w-max gap-3" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 40, repeat: Infinity, ease: "linear" }}>
            {[...MARQUEE, ...MARQUEE].map((m, i) => (
              <span key={i} className="whitespace-nowrap rounded-full bg-surface-2 px-4 py-2 text-[14px] text-muted">
                {m}
              </span>
            ))}
          </motion.div>
        </div>

        <section className="mx-auto max-w-6xl px-5 py-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <Reveal>
              <span className="text-[14px] font-semibold uppercase tracking-wider text-accent">Smart settle up</span>
              <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">Kabir owes Riya. Riya owes you. So Kabir just pays you.</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">
                On a trip, everyone pays for something. Instead of everyone paying back everyone, Pocket Ledger works out the fewest payments that make it fair, so money only moves once.
              </p>
              <ul className="mt-6 space-y-3 text-[15px]">
                {[
                  "The fewest payments possible, not just a good guess",
                  "A clear breakdown: what each person paid, their share and what is left",
                  "Every phone in the group sees the same plan, updated as people pay",
                ].map((t) => (
                  <li key={t} className="flex gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pos-soft text-pos">
                      <Check size={13} strokeWidth={3} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.1}>
              <SettleDemo />
            </Reveal>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
          <Reveal className="max-w-2xl">
            <span className="text-[14px] font-semibold uppercase tracking-wider text-accent">Everything in one place</span>
            <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">The split app and the money diary you wished were one.</h2>
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 0.06} className={cx(f.wide && "md:col-span-2 md:row-span-1")}>
                <motion.div whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300, damping: 24 }} className={cx("relative h-full overflow-hidden rounded-[28px] border border-line bg-surface p-6", f.wide && "md:grid md:grid-cols-[1fr_200px] md:gap-6 md:pb-0")}>
                  <div className={cx(f.wide && "md:pb-6")}>
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">{f.icon}</span>
                    <h3 className="mt-4 text-[19px] font-semibold tracking-tight">{f.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-muted">{f.text}</p>
                  </div>
                  {f.image && (
                    <div className="mt-6 hidden h-[230px] overflow-hidden md:mt-0 md:block">
                      <img src={f.image} alt="" loading="lazy" width={390} height={844} className="w-full rounded-t-[24px] border border-b-0 border-line shadow-soft" />
                    </div>
                  )}
                </motion.div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="pb-24">
          <Reveal className="mx-auto max-w-6xl px-5">
            <span className="text-[14px] font-semibold uppercase tracking-wider text-accent">A closer look</span>
            <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">Calm, quick and made for your thumb.</h2>
          </Reveal>
          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-6 sm:px-[max(20px,calc((100vw-72rem)/2+20px))]">
            {GALLERY.map((g, i) => (
              <motion.figure
                key={g.src}
                className="w-[230px] shrink-0 snap-center sm:w-[250px]"
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.6, ease, delay: i * 0.07 }}
              >
                <Phone src={g.src} alt={g.caption} />
                <figcaption className="mt-4 text-center text-[14px] text-muted">{g.caption}</figcaption>
              </motion.figure>
            ))}
          </div>
        </section>

        <section id="compare" className="mx-auto max-w-4xl scroll-mt-20 px-5 pb-24">
          <Reveal className="text-center">
            <span className="text-[14px] font-semibold uppercase tracking-wider text-accent">Compare</span>
            <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">More than a split app. Still free.</h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-10 overflow-hidden rounded-[28px] border border-line bg-surface">
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="px-5 py-4 font-medium text-muted">Feature</th>
                  <th className="w-[120px] bg-accent-soft px-3 py-4 text-center font-semibold text-accent sm:w-[160px]">Pocket Ledger</th>
                  <th className="w-[110px] px-3 py-4 text-center font-medium text-muted sm:w-[160px]">Typical split apps</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.label} className="border-b border-line last:border-0">
                    <td className="px-5 py-3.5">{row.label}</td>
                    <td className="bg-accent-soft px-3 py-3.5 text-center">
                      <Check size={20} className="mx-auto text-pos" strokeWidth={2.5} aria-label="Yes" />
                    </td>
                    <td className="px-3 py-3.5 text-center text-[13px] text-muted">
                      {row.them === "yes" ? <Check size={20} className="mx-auto text-muted" aria-label="Yes" /> : row.them === "no" ? <Minus size={20} className="mx-auto text-faint" aria-label="No" /> : row.them}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { n: "1", icon: <Users size={20} />, title: "Add your friends", text: "Sign up with your mobile number and see which contacts are already here." },
              { n: "2", icon: <Sparkles size={20} />, title: "Add as you go", text: "Type it, scan the bill, or let trip mode file it. Friends see it on their phone." },
              { n: "3", icon: <QrCode size={20} />, title: "Settle in a tap", text: "Follow the plan, pay by UPI and mark it paid. Everyone is square." },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 0.08}>
                <div className="h-full rounded-[28px] bg-surface-2 p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-fg text-[15px] font-semibold text-bg">{s.n}</span>
                    <span className="text-accent">{s.icon}</span>
                  </div>
                  <h3 className="mt-4 text-[19px] font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="px-5 pb-24">
          <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-fg px-6 py-16 text-center text-bg sm:py-20">
            <motion.div className="pointer-events-none absolute -left-20 -top-20 h-80 w-80 rounded-full bg-accent opacity-40 blur-[90px]" animate={{ x: [0, 80, 0] }} transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }} />
            <motion.div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-pos opacity-30 blur-[90px]" animate={{ x: [0, -70, 0] }} transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }} />
            <div className="relative">
              <h2 className="text-[36px] font-semibold leading-tight tracking-[-0.02em] sm:text-[52px]">Your next trip, sorted.</h2>
              <p className="mx-auto mt-4 max-w-md text-[17px] opacity-70">Free, no ads, and ready in a minute. Install it on your home screen and it works like an app.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/?auth=signup" className="flex h-[52px] items-center gap-2 rounded-full bg-bg px-6 text-[16px] font-semibold text-fg">
                  Get started free <ArrowRight size={18} />
                </Link>
                <Link href="/?local=1" className="flex h-[52px] items-center rounded-full border border-white/20 px-6 text-[16px] font-medium">
                  Open the app
                </Link>
              </div>
              <p className="mx-auto mt-8 max-w-lg text-[13px] opacity-60">
                iPhone: open in Safari, tap Share, then Add to Home Screen. Android: tap Install in Chrome&apos;s menu.
              </p>
            </div>
          </Reveal>
        </section>

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[14px] text-muted" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 32px)" }}>
            <span className="flex items-center gap-2">
              <img src="/icons/icon-192.png" alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-md" />
              Pocket Ledger · Made in India
            </span>
            <span className="flex gap-5">
              <Link href="/?local=1" className="hover:text-fg">
                Open app
              </Link>
              <Link href="/?auth=login" className="hover:text-fg">
                Sign in
              </Link>
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
