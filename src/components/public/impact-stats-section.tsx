"use client";

import { useEffect, useRef, useState } from "react";
import { Award, BookOpen, Building2, Users, Video, type LucideIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n/store";
import { cn } from "@/lib/utils";

export interface ImpactStatsProps {
  universities: number;
  courses: number;
  lessons: number;
  students: number;
  certificates: number;
}

interface StatItem {
  id: string;
  icon: LucideIcon;
  label: string;
  description: string;
  value: number;
  tone: "gold" | "emerald";
}

function AnimatedNumber({
  target,
  active,
  delay = 0,
}: {
  target: number;
  active: boolean;
  delay?: number;
}) {
  const [display, setDisplay] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    if (!active) return;

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let timeoutId = 0;
    const startVal = currentRef.current;
    const delta = target - startVal;

    if (reduce || delta === 0) {
      raf = requestAnimationFrame(() => {
        currentRef.current = target;
        setDisplay(target);
      });
      return () => cancelAnimationFrame(raf);
    }

    const duration = 1100;

    timeoutId = window.setTimeout(() => {
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextVal = Math.round(startVal + delta * eased);
        currentRef.current = nextVal;
        setDisplay(nextVal);
        if (progress < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          currentRef.current = target;
          setDisplay(target);
        }
      };
      raf = requestAnimationFrame(tick);
    }, delay);

    return () => {
      window.clearTimeout(timeoutId);
      cancelAnimationFrame(raf);
    };
  }, [target, active, delay]);

  return <>{display.toLocaleString()}</>;
}

export function ImpactStatsSection({
  universities,
  courses,
  lessons,
  students,
  certificates,
}: ImpactStatsProps) {
  const { t } = useI18n();
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const items: StatItem[] = [
    {
      id: "universities",
      icon: Building2,
      label: t("common.universities"),
      description: t("public.impactInstitutesDesc"),
      value: universities,
      tone: "gold",
    },
    {
      id: "courses",
      icon: BookOpen,
      label: t("common.courses"),
      description: t("public.impactCoursesDesc"),
      value: courses,
      tone: "emerald",
    },
    {
      id: "students",
      icon: Users,
      label: t("public.enrolledStudents"),
      description: t("public.impactStudentsDesc"),
      value: students,
      tone: "gold",
    },
    {
      id: "certificates",
      icon: Award,
      label: t("public.certificatesIssued"),
      description: t("public.impactCertificatesDesc"),
      value: certificates,
      tone: "emerald",
    },
  ];

  return (
    <section
      ref={sectionRef}
      aria-labelledby="impact-stats-heading"
      className="relative overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#202E2D] via-[#2F4240] to-[#1A2625] py-14 sm:py-16 text-white"
    >
      {/* Ambient glowing orbs behind frosted glass cards */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-ambient-drift absolute -left-24 -top-24 h-80 w-80 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(212, 156, 47, 0.28) 0%, rgba(212, 156, 47, 0.06) 55%, transparent 72%)",
          }}
        />
        <div
          className="animate-ambient-drift absolute -bottom-28 right-[-4%] h-96 w-96 rounded-full"
          style={{
            animationDelay: "-6s",
            background:
              "radial-gradient(circle, rgba(46, 125, 91, 0.34) 0%, rgba(92, 200, 152, 0.08) 55%, transparent 74%)",
          }}
        />
        <div
          className="animate-float-slow absolute left-1/2 top-1/2 h-64 w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-45"
          style={{
            background:
              "radial-gradient(ellipse, rgba(229, 179, 73, 0.14) 0%, rgba(46, 125, 91, 0.10) 48%, transparent 75%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(rgba(255, 255, 255, 0.18) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header strip */}
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E5B349]">
              {t("public.impactEyebrow")}
            </p>
            <h2
              id="impact-stats-heading"
              className="font-heading text-xl font-semibold tracking-tight text-white sm:text-2xl"
            >
              {t("public.impactTitle")}
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-4 py-1.5 text-xs font-medium text-[#DCEAE8] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
            <Video className="h-3.5 w-3.5 text-[#E5B349]" />
            <span className="tabular-nums font-semibold text-white">
              <AnimatedNumber target={lessons} active={visible} delay={150} />
            </span>
            <span>{t("about.videoLessons")}</span>
          </div>
        </div>

        {/* Glassmorphism cards grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const isGold = item.tone === "gold";
            return (
              <div
                key={item.id}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border border-white/15 bg-white/[0.08] p-6 backdrop-blur-xl transition-all duration-300 ease-out",
                  "shadow-[0_14px_34px_rgba(12,20,19,0.28),inset_0_1px_0_rgba(255,255,255,0.22)]",
                  "hover:-translate-y-1.5 hover:border-[#E5B349]/45 hover:bg-white/[0.12] hover:shadow-[0_22px_46px_rgba(12,20,19,0.38),inset_0_1px_0_rgba(255,255,255,0.30)]",
                  visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                )}
                style={{
                  transitionDelay: visible ? `${idx * 75}ms` : "0ms",
                }}
              >
                {/* Hover ambient corner glow inside glass */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{
                    background: isGold
                      ? "radial-gradient(circle, rgba(229, 179, 73, 0.25), transparent 70%)"
                      : "radial-gradient(circle, rgba(92, 200, 152, 0.24), transparent 70%)",
                  }}
                />

                <div className="relative flex items-start justify-between gap-3">
                  <div
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-xl border backdrop-blur-md transition-transform duration-300 group-hover:scale-105",
                      isGold
                        ? "border-[#E5B349]/35 bg-[#D49C2F]/20 text-[#E5B349]"
                        : "border-[#5CC898]/35 bg-[#2E7D5B]/25 text-[#5CC898]"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1 h-2 w-2 rounded-full transition-transform duration-300 group-hover:scale-125",
                      isGold
                        ? "bg-[#E5B349] shadow-[0_0_10px_rgba(229,179,73,0.75)]"
                        : "bg-[#5CC898] shadow-[0_0_10px_rgba(92,200,152,0.75)]"
                    )}
                  />
                </div>

                <div className="relative mt-5 space-y-1">
                  <p className="font-heading text-3xl font-bold tracking-tight text-white tabular-nums sm:text-[34px]">
                    <AnimatedNumber target={item.value} active={visible} delay={idx * 100} />
                  </p>
                  <p className="font-heading text-sm font-semibold tracking-tight text-[#EDF3F2]">
                    {item.label}
                  </p>
                  <p className="text-xs text-[#B7C7C5] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {/* Animated bottom glass hairline bar */}
                <div className="relative mt-5 h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={cn(
                      "h-full w-full origin-left rtl:origin-right rounded-full transition-transform duration-1000 ease-out",
                      isGold
                        ? "bg-gradient-to-r from-[#D49C2F] via-[#E5B349] to-[#5CC898]"
                        : "bg-gradient-to-r from-[#2E7D5B] via-[#5CC898] to-[#E5B349]"
                    )}
                    style={{
                      transform: visible ? "scaleX(1)" : "scaleX(0)",
                      transitionDelay: `${idx * 110 + 180}ms`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
