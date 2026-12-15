"use client";

import { useState, useEffect, type FormEvent } from "react";
import { Mail, Lock, User, ArrowLeft, Loader2, Eye, EyeOff, X } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { useI18n } from "@/lib/i18n/store";
import { apiPost } from "@/hooks/use-api";
import { toast } from "@/hooks/use-toast";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { setSessionToken } from "@/lib/auth/client-token";
import type { PublicUser } from "@/types";
import { GraduationCap } from "lucide-react";
import "./auth-switch.css";

interface SavedCredential {
  email: string;
  password: string;
  name?: string;
}

const SAVED_ACCOUNTS_KEY = "courselearn_saved_accounts";
const REMEMBER_ME_KEY = "courselearn_remember_credentials";

function readSavedAccounts(): SavedCredential[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedCredential =>
        typeof item?.email === "string" && typeof item?.password === "string"
    );
  } catch {
    return [];
  }
}

function writeSavedAccounts(accounts: SavedCredential[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts.slice(0, 6)));
  } catch {
    /* ignore storage quota errors */
  }
}

function storeBrowserPasswordCredential(email: string, password: string, name?: string) {
  if (typeof window === "undefined") return;
  try {
    const CredCtor = (window as unknown as {
      PasswordCredential?: new (data: { id: string; password: string; name?: string }) => Credential;
    }).PasswordCredential;
    if (CredCtor && navigator.credentials?.store) {
      const cred = new CredCtor({ id: email, password, name: name || email });
      void navigator.credentials.store(cred).catch(() => {});
    }
  } catch {
    /* ignore unsupported browser API */
  }
}

/**
 * AuthSwitch
 * ----------
 * Animated sign-in / sign-up panel with a sliding circular transition.
 * Sign-in authenticates against /api/auth/login and saves remembered credentials.
 * Sign-up creates a student account directly against /api/auth/register.
 */
export default function AuthSwitch({
  initialMode = "signin",
}: {
  initialMode?: "signin" | "signup";
}) {
  const { t } = useI18n();
  const navigate = useAppStore((s) => s.navigate);
  const branding = useAppStore((s) => s.branding);
  const refreshUser = useAppStore((s) => s.refreshUser);
  const setUser = useAppStore((s) => s.setUser);
  const appName = branding.appName || "CourseLearn";

  const [isSignUp, setIsSignUp] = useState(initialMode === "signup");

  // Sign-in fields (isolated from sign-up so browser autofill & mode switches never overwrite)
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [savedAccounts, setSavedAccounts] = useState<SavedCredential[]>([]);

  // Sign-up fields
  const [username, setUsername] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [branding.logoUrl]);

  useEffect(() => {
    const saved = readSavedAccounts();
    setSavedAccounts(saved);
    try {
      const pref = window.localStorage.getItem(REMEMBER_ME_KEY);
      const shouldRemember = pref !== "false";
      setRememberMe(shouldRemember);
      if (shouldRemember && saved.length > 0) {
        setSignInEmail(saved[0].email);
        setSignInPassword(saved[0].password);
      }
    } catch {
      /* ignore */
    }
  }, []);

  function persistCredential(emailVal: string, passwordVal: string, nameVal?: string) {
    const cleanEmail = emailVal.trim().toLowerCase();
    const current = readSavedAccounts().filter(
      (item) => item.email.toLowerCase() !== cleanEmail
    );
    const updated = [{ email: cleanEmail, password: passwordVal, name: nameVal }, ...current];
    writeSavedAccounts(updated);
    setSavedAccounts(updated);
    storeBrowserPasswordCredential(cleanEmail, passwordVal, nameVal);
  }

  function removeSavedAccount(emailToRemove: string) {
    const updated = savedAccounts.filter(
      (item) => item.email.toLowerCase() !== emailToRemove.toLowerCase()
    );
    writeSavedAccounts(updated);
    setSavedAccounts(updated);
    if (signInEmail.trim().toLowerCase() === emailToRemove.toLowerCase()) {
      setSignInEmail("");
      setSignInPassword("");
    }
  }

  function applySavedAccount(cred: SavedCredential) {
    setSignInEmail(cred.email);
    setSignInPassword(cred.password);
    setError(null);
    setIsSignUp(false);
  }

  function fillDemoCredentials(email: string, password: string) {
    setSignInEmail(email);
    setSignInPassword(password);
    setError(null);
    setIsSignUp(false);
  }

  async function onSignInSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const cleanEmail = signInEmail.trim();
    if (!cleanEmail || !signInPassword) {
      setError(t("auth.pleaseCompleteFields"));
      return;
    }
    setLoading(true);
    try {
      const result = await apiPost<{ token?: string; user: PublicUser }>(
        "/api/auth/login",
        {
          email: cleanEmail,
          password: signInPassword,
        }
      );
      if (result?.token) {
        setSessionToken(result.token);
      }
      if (result?.user) {
        setUser(result.user);
      }
      try {
        window.localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe));
      } catch {
        /* ignore */
      }
      if (rememberMe) {
        persistCredential(
          result?.user?.email || cleanEmail,
          signInPassword,
          result?.user?.name
        );
      }
      toast({ title: t("auth.welcomeBackToast"), description: t("auth.loggedInDesc") });
      await refreshUser();
      const role = result?.user?.role;
      if (role === "ADMIN") {
        navigate(["admin", "overview"]);
      } else if (role === "STUDENT") {
        navigate(["student", "overview"]);
      } else if (role === "UNIVERSITY") {
        navigate(["university", "overview"]);
      } else if (role === "INSTRUCTOR") {
        navigate(["university", "overview"]);
      }
    } catch (e: any) {
      setError(e?.message || t("auth.loginFailed"));
    } finally {
      setLoading(false);
    }
  }

  async function onSignUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (username.trim().length < 2 || !signUpEmail.trim() || signUpPassword.length < 6) {
      setError(t("auth.pleaseCompleteFields"));
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = signUpEmail.trim();
      const result = await apiPost<{ token?: string; user?: PublicUser }>("/api/auth/register", {
        name: username.trim(),
        email: cleanEmail,
        password: signUpPassword,
      });
      if (result?.token) {
        setSessionToken(result.token);
      }
      if (result?.user) {
        setUser(result.user);
      }
      persistCredential(cleanEmail, signUpPassword, username.trim());
      setSignInEmail(cleanEmail.toLowerCase());
      setSignInPassword(signUpPassword);
      toast({
        title: t("auth.accountCreated"),
        description: `Welcome to ${appName}. You can browse all courses and start learning free ones right away.`,
      });
      await refreshUser();
      navigate(["student", "overview"]);
    } catch (e: any) {
      setError(e?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-switch" dir="ltr">
      {/* Flowing waves, soft depth orbs & glowing glass curves behind the auth card */}
      <div className="auth-backdrop" aria-hidden="true">
        <div className="auth-depth-orb auth-depth-orb--warm" />
        <div className="auth-depth-orb auth-depth-orb--sage" />
        <div className="auth-depth-orb auth-depth-orb--slate" />

        {/* Back flowing silk wave (tilted up-right) */}
        <div className="auth-wave-band auth-wave-band--1">
          <svg className="auth-wave-svg auth-wave-track--slow-rev" viewBox="0 0 3200 900" preserveAspectRatio="none">
            <defs>
              <linearGradient id="authWaveGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#384C4B" stopOpacity="0.24" />
                <stop offset="50%" stopColor="#5E7774" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#D49C2F" stopOpacity="0.10" />
              </linearGradient>
              <linearGradient id="authWaveEdge1" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#E5B349" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.45" />
              </linearGradient>
            </defs>
            <path
              d="M0,490 C200,330 600,330 800,490 C1000,650 1400,650 1600,490 C1800,330 2200,330 2400,490 C2600,650 3000,650 3200,490 L3200,900 L0,900 Z"
              fill="url(#authWaveGrad1)"
            />
            <path
              d="M0,490 C200,330 600,330 800,490 C1000,650 1400,650 1600,490 C1800,330 2200,330 2400,490 C2600,650 3000,650 3200,490"
              fill="none"
              stroke="url(#authWaveEdge1)"
              strokeWidth="2"
            />
          </svg>
        </div>

        {/* Mid flowing translucent glass wave */}
        <div className="auth-wave-band auth-wave-band--2">
          <svg className="auth-wave-svg auth-wave-track--med" viewBox="0 0 3200 900" preserveAspectRatio="none">
            <defs>
              <linearGradient id="authWaveGrad2" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
                <stop offset="45%" stopColor="#DCE8E6" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#384C4B" stopOpacity="0.16" />
              </linearGradient>
              <linearGradient id="authWaveGoldCrest" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFF7DE" stopOpacity="0.85" />
                <stop offset="30%" stopColor="#E5B349" stopOpacity="0.92" />
                <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#E5B349" stopOpacity="0.88" />
              </linearGradient>
            </defs>
            <path
              d="M0,530 C220,680 580,680 800,530 C1020,380 1380,380 1600,530 C1820,680 2180,680 2400,530 C2620,380 2980,380 3200,530 L3200,900 L0,900 Z"
              fill="url(#authWaveGrad2)"
            />
            <path
              className="auth-wave-glow-crest"
              d="M0,530 C220,680 580,680 800,530 C1020,380 1380,380 1600,530 C1820,680 2180,680 2400,530 C2620,380 2980,380 3200,530"
              fill="none"
              stroke="url(#authWaveGoldCrest)"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        {/* Upper delicate glass ribbon curve */}
        <div className="auth-wave-band auth-wave-band--3">
          <svg className="auth-wave-svg auth-wave-track--fast-rev" viewBox="0 0 3200 900" preserveAspectRatio="none">
            <defs>
              <linearGradient id="authWaveGrad3" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#D49C2F" stopOpacity="0.16" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#2E7D5B" stopOpacity="0.14" />
              </linearGradient>
            </defs>
            <path
              d="M0,340 C240,210 560,210 800,340 C1040,470 1360,470 1600,340 C1840,210 2160,210 2400,340 C2640,470 2960,470 3200,340 L3200,900 L0,900 Z"
              fill="url(#authWaveGrad3)"
            />
            <path
              d="M0,340 C240,210 560,210 800,340 C1040,470 1360,470 1600,340 C1840,210 2160,210 2400,340 C2640,470 2960,470 3200,340"
              fill="none"
              stroke="rgba(255, 250, 232, 0.72)"
              strokeWidth="1.8"
            />
          </svg>
        </div>

        {/* Lower deep-sage glass wave sweep */}
        <div className="auth-wave-band auth-wave-band--4">
          <svg className="auth-wave-svg auth-wave-track--slow" viewBox="0 0 3200 900" preserveAspectRatio="none">
            <defs>
              <linearGradient id="authWaveGrad4" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2E7D5B" stopOpacity="0.18" />
                <stop offset="50%" stopColor="#384C4B" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2E7D5B" stopOpacity="0.18" />
              </linearGradient>
            </defs>
            <path
              d="M0,640 C210,520 590,520 800,640 C1010,760 1390,760 1600,640 C1810,520 2190,520 2400,640 C2610,760 2990,760 3200,640 L3200,900 L0,900 Z"
              fill="url(#authWaveGrad4)"
            />
            <path
              className="auth-wave-glow-crest"
              d="M0,640 C210,520 590,520 800,640 C1010,760 1390,760 1600,640 C1810,520 2190,520 2400,640 C2610,760 2990,760 3200,640"
              fill="none"
              stroke="rgba(229, 179, 73, 0.62)"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>

      {/* Floating top bar — overlays the gradient, never disrupts the card */}
      <div className="topbar">
        <button
          type="button"
          className="topbar-brand"
          onClick={() => navigate([""])}
          aria-label={`${appName} home`}
        >
          <span className="mark">
            {branding.logoUrl && !logoFailed ? (
              <img
                key="auth-logo-img"
                src={branding.logoUrl}
                alt={appName}
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-contain bg-white/95 p-0.5"
              />
            ) : (
              <GraduationCap key="auth-logo-icon" className="h-5 w-5" />
            )}
          </span>
          {appName === "CourseLearn" ? (
            <span key="auth-name-default">
              Course<span style={{ color: "#B37E18" }}>Learn</span>
            </span>
          ) : (
            <span key="auth-name-custom">{appName}</span>
          )}
        </button>
        <div className="topbar-actions">
          <LanguageSwitcher />
          <button
            type="button"
            className="topbar-btn"
            onClick={() => navigate([""])}
          >
            <ArrowLeft className="h-4 w-4" />
            {t("auth.backToHome")}
          </button>
        </div>
      </div>

      <div className={isSignUp ? "container sign-up-mode" : "container"}>
        <div className="forms-container">
          <div className="signin-signup">
            {/* ── Sign in ── */}
            <form id="sign-in-form" className="sign-in-form" method="post" onSubmit={onSignInSubmit}>
              <h2 className="title">{t("auth.signIn")}</h2>
              <div className="input-field">
                <i>
                  <Mail className="h-5 w-5" />
                </i>
                <input
                  id="signin-email"
                  name="email"
                  type="email"
                  required
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  placeholder={t("common.email")}
                  autoComplete="username"
                />
              </div>
              <div className="input-field">
                <i>
                  <Lock className="h-5 w-5" />
                </i>
                <input
                  id="signin-password"
                  name="password"
                  type={showSignInPassword ? "text" : "password"}
                  required
                  value={signInPassword}
                  onChange={(e) => setSignInPassword(e.target.value)}
                  placeholder={t("common.password")}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowSignInPassword((v) => !v)}
                  aria-label={showSignInPassword ? t("auth.hide") : t("auth.show")}
                >
                  {showSignInPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="remember-row">
                <label className="remember-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setRememberMe(next);
                      try {
                        window.localStorage.setItem(REMEMBER_ME_KEY, String(next));
                      } catch {
                        /* ignore */
                      }
                    }}
                  />
                  <span>Save email &amp; password</span>
                </label>
              </div>
              {error && !isSignUp && <p className="error-text">{error}</p>}
              <button type="submit" className="btn solid" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("auth.signingIn")}
                  </>
                ) : (
                  t("auth.signIn")
                )}
              </button>
              {savedAccounts.length > 0 && (
                <div className="saved-accounts" aria-label="Saved accounts">
                  {savedAccounts.slice(0, 3).map((cred) => (
                    <div key={cred.email} className="saved-chip">
                      <button
                        type="button"
                        className="saved-chip-email"
                        style={{ background: "none", border: "none", padding: 0, color: "inherit", font: "inherit", cursor: "pointer" }}
                        onClick={() => applySavedAccount(cred)}
                        title={`Fill saved login for ${cred.email}`}
                      >
                        {cred.email}
                      </button>
                      <button
                        type="button"
                        className="saved-chip-remove"
                        aria-label={`Remove saved login ${cred.email}`}
                        onClick={() => removeSavedAccount(cred.email)}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="demo-creds-list" aria-label="Demo login credentials">
                <button
                  type="button"
                  className="demo-chip"
                  onClick={() => fillDemoCredentials("admin@courselearn.dev", "admin123")}
                >
                  {t("auth.demoAdminChip")}
                </button>
                <button
                  type="button"
                  className="demo-chip"
                  onClick={() => fillDemoCredentials("tech@courselearn.dev", "tech123")}
                >
                  {t("auth.demoUniversityChip")}
                </button>
                <button
                  type="button"
                  className="demo-chip"
                  onClick={() => fillDemoCredentials("demo@courselearn.dev", "password123")}
                >
                  {t("auth.demoStudentChip")}
                </button>
              </div>
            </form>

            {/* ── Sign up ── */}
            <form id="sign-up-form" className="sign-up-form" method="post" onSubmit={onSignUpSubmit}>
              <h2 className="title">{t("auth.signUp")}</h2>
              <div className="input-field">
                <i>
                  <User className="h-5 w-5" />
                </i>
                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t("auth.username")}
                  autoComplete="name"
                />
              </div>
              <div className="input-field">
                <i>
                  <Mail className="h-5 w-5" />
                </i>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  required
                  value={signUpEmail}
                  onChange={(e) => setSignUpEmail(e.target.value)}
                  placeholder={t("common.email")}
                  autoComplete="username"
                />
              </div>
              <div className="input-field">
                <i>
                  <Lock className="h-5 w-5" />
                </i>
                <input
                  id="signup-password"
                  name="password"
                  type={showSignUpPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={signUpPassword}
                  onChange={(e) => setSignUpPassword(e.target.value)}
                  placeholder={t("common.password")}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowSignUpPassword((v) => !v)}
                  aria-label={showSignUpPassword ? t("auth.hide") : t("auth.show")}
                >
                  {showSignUpPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {error && isSignUp && <p className="error-text">{error}</p>}
              <button
                type="submit"
                className="btn"
                disabled={loading}
                style={{ width: "auto", padding: "0 28px" }}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("auth.creatingAccount")}
                  </>
                ) : (
                  t("auth.signUp")
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="panels-container">
          <div className="panel left-panel">
            <div className="content">
              <h3>{t("auth.newHere")}</h3>
              <p>{t("auth.newHereDesc")}</p>
              <button
                type="button"
                className="btn transparent"
                onClick={() => {
                  setError(null);
                  setIsSignUp(true);
                }}
              >
                {t("auth.signUp")}
              </button>
            </div>
          </div>

          <div className="panel right-panel">
            <div className="content">
              <h3>{t("auth.oneOfUs")}</h3>
              <p>{t("auth.oneOfUsDesc")}</p>
              <button
                type="button"
                className="btn transparent"
                onClick={() => {
                  setError(null);
                  setIsSignUp(false);
                }}
              >
                {t("auth.signIn")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
