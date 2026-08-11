"use client";

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import Image from "next/image";
import { auth, db } from "../lib/firebase";
import DashboardApp from "./dashboard-app";

export type AppRole = "owner" | "employee" | "sales";
export type AppSession = {
  uid: string;
  email: string;
  name: string;
  role: AppRole;
  staffRole: string;
  staffRoles: string[];
  companyId: string;
};

const OWNER_EMAIL = "altay52gt@gmail.com";
const COMPANY_ID = "alceix";

function messageFor(error: unknown) {
  const code = String((error as { code?: string })?.code || "");
  if (code.includes("invalid-credential")) return "E-posta veya şifre hatalı.";
  if (code.includes("email-already-in-use")) return "Bu e-posta zaten kayıtlı.";
  if (code.includes("weak-password")) return "Şifre en az 6 karakter olmalı.";
  if (code.includes("too-many-requests")) return "Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.";
  if (code.includes("network-request-failed")) return "İnternet bağlantısı kurulamadı.";
  if (code.includes("permission-denied")) return "Firebase erişim kuralları çalışan girişine izin vermiyor. Firestore > Rules bölümündeki kuralları yayınlayın.";
  if (code.includes("user-disabled")) return "Bu kullanıcı hesabı devre dışı bırakılmış.";
  if (code.includes("invalid-email")) return "Geçerli bir e-posta adresi girin.";
  return "İşlem tamamlanamadı. Bilgileri kontrol edip tekrar deneyin.";
}

async function resolveProfile(user: User): Promise<AppSession | null> {
  const email = (user.email || "").toLocaleLowerCase("tr-TR");
  const profileRef = doc(db, "users", user.uid);

  if (email === OWNER_EMAIL) {
    const owner: AppSession = {
      uid: user.uid,
      email,
      name: "Altay Satılmış",
      role: "owner",
      staffRole: "Firma Sahibi",
      staffRoles: ["Firma Sahibi"],
      companyId: COMPANY_ID,
    };
    await setDoc(profileRef, { ...owner, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }, { merge: true }).catch(() => undefined);
    return owner;
  }

  const invitation = await getDoc(doc(db, "invitations", email));
  if (!invitation.exists() || invitation.data().active === false) return null;
  const data = invitation.data();
  const profile = await getDoc(profileRef);
  const session: AppSession = {
    uid: user.uid,
    email,
    name: String(data.name || email.split("@")[0]),
    role: data.role === "sales" ? "sales" : "employee",
    staffRole: String(data.staffRole || (Array.isArray(data.staffRoles) ? data.staffRoles[0] : "Çalışan")),
    staffRoles: Array.isArray(data.staffRoles) && data.staffRoles.length ? data.staffRoles.map(String) : [String(data.staffRole || "Çalışan")],
    companyId: String(data.companyId || COMPANY_ID),
  };
  const stored = profile.data();
  const needsSync = !profile.exists() ||
    stored?.email !== session.email ||
    stored?.name !== session.name ||
    stored?.role !== session.role ||
    stored?.staffRole !== session.staffRole ||
    JSON.stringify(stored?.staffRoles || []) !== JSON.stringify(session.staffRoles) ||
    stored?.companyId !== session.companyId;
  if (needsSync) {
    await setDoc(profileRef, {
      ...session,
      createdAt: profile.exists() ? stored?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }
  return session;
}

export default function AuthGate() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [session, setSession] = useState<AppSession | null>(null);
  const [pendingUser, setPendingUser] = useState<User | null>(null);
  const [verifyUser, setVerifyUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const openVerifiedAccount = async (user: User) => {
    await user.reload();
    await user.getIdToken(true);
    if (!user.emailVerified) {
      setVerifyUser(user);
      return;
    }
    const profile = await resolveProfile(user);
    setVerifyUser(null);
    if (profile) {
      setPendingUser(null);
      setSession(profile);
    } else {
      setPendingUser(user);
    }
  };

  const sendVerification = async (user: User) => {
    await sendEmailVerification(user, { url: window.location.origin, handleCodeInApp: false });
  };

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    setLoading(true);
    setError("");
    if (!user) {
      setSession(null);
      setPendingUser(null);
      setVerifyUser(null);
      setLoading(false);
      return;
    }
    if (!user.emailVerified) {
      setVerifyUser(user);
      setLoading(false);
      return;
    }
    try {
      await user.getIdToken(true);
      const profile = await resolveProfile(user);
      if (profile) {
        setPendingUser(null);
        setSession(profile);
      } else setPendingUser(user);
    } catch (reason) {
      setError(messageFor(reason));
    } finally {
      setLoading(false);
    }
  }), []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim().toLowerCase();
    const password = String(form.get("password") || "");
    try {
      if (mode === "login") {
        const result = await signInWithEmailAndPassword(auth, email, password);
        await openVerifiedAccount(result.user);
      }
      else {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await sendVerification(result.user);
        setVerifyUser(result.user);
        setNotice("Doğrulama bağlantısı e-posta adresinize gönderildi.");
      }
    } catch (reason) {
      setError(messageFor(reason));
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    const email = window.prompt("Şifre yenileme bağlantısının gönderileceği e-posta:");
    if (!email) return;
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice("Şifre yenileme bağlantısı gönderildi.");
    } catch (reason) {
      setError(messageFor(reason));
    }
  };

  if (loading) return <div className="auth-loading"><LoaderCircle /><span>Sistem hazırlanıyor…</span></div>;
  if (session) return <DashboardApp session={session} onLogout={() => signOut(auth)} />;

  if (verifyUser) return (
    <main className="auth-page">
      <section className="pending-card">
        <Image src="/alceix-logo.png" alt="Alceix Group" width={1900} height={559} priority />
        <Mail />
        <h1>E-postanı doğrula</h1>
        <p><b>{verifyUser.email}</b> adresine doğrulama bağlantısı gönderdik. Bağlantıya tıkladıktan sonra aşağıdaki butona bas.</p>
        {notice && <div className="auth-notice">{notice}</div>}
        <button className="auth-primary" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await openVerifiedAccount(verifyUser); if (!verifyUser.emailVerified) setNotice("Doğrulama henüz görünmüyor. E-postadaki bağlantıya tıklayın."); } catch (reason) { setError(messageFor(reason)); } finally { setBusy(false); } }}>{busy ? "Kontrol ediliyor…" : "Doğruladım, panele geç"}</button>
        <button className="auth-secondary" onClick={async () => { try { await sendVerification(verifyUser); setNotice("Doğrulama e-postası tekrar gönderildi."); } catch (reason) { setError(messageFor(reason)); } }}>E-postayı tekrar gönder</button>
        {error && <div className="auth-error">{error}</div>}
        <button className="auth-link" onClick={() => signOut(auth)}>Farklı hesap kullan</button>
      </section>
    </main>
  );

  if (pendingUser) return (
    <main className="auth-page">
      <section className="pending-card">
        <Image src="/alceix-logo.png" alt="Alceix Group" width={1900} height={559} priority />
        <ShieldCheck />
        <h1>Davet bekleniyor</h1>
        <p><b>{pendingUser.email}</b> için aktif çalışan daveti bulunamadı. Firma sahibi Çalışanlar sayfasından bu e-postayı ekledikten sonra tekrar giriş yapın.</p>
        <button className="auth-primary" onClick={() => signOut(auth)}>Çıkış yap</button>
      </section>
    </main>
  );

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Image src="/alceix-logo.png" alt="Alceix Group Yazılım Hizmetleri" width={1900} height={559} priority />
        <div>
          <span className="auth-kicker"><ShieldCheck /> Güvenli ekip yönetimi</span>
          <h1>Tüm operasyonunuz tek merkezde.</h1>
          <p>Görevler, müşteriler, satış, içerik üretimi, finans ve ekip performansı Alceix İşletme Yönetim Sistemi’nde.</p>
          <ul><li>Role göre kişisel çalışma alanı</li><li>Gerçek zamanlı görev ve firma takibi</li><li>7 günlük şeffaf mesai kayıt politikası</li></ul>
        </div>
      </section>
      <section className="auth-form-panel">
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-mobile-logo"><Image src="/alceix-logo.png" alt="Alceix Group" width={1900} height={559} priority /></div>
          <span className="auth-badge">ALCEIX WORKSPACE</span>
          <h2>{mode === "login" ? "Tekrar hoş geldiniz" : "Çalışan hesabını oluştur"}</h2>
          <p>{mode === "login" ? "Size tanımlanan e-posta ve şifrenizle giriş yapın." : "Firma sahibinin davet ettiği e-posta ile kayıt olun."}</p>
          <label><span>E-posta adresi</span><div><Mail /><input name="email" type="email" autoComplete="email" required placeholder="ornek@firma.com" /></div></label>
          <label><span>Şifre</span><div><LockKeyhole /><input name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={6} placeholder="En az 6 karakter" /><button type="button" aria-label="Şifreyi göster" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff /> : <Eye />}</button></div></label>
          {error && <div className="auth-error">{error}</div>}
          {notice && <div className="auth-notice">{notice}</div>}
          <button className="auth-primary" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" /> İşleniyor…</> : mode === "login" ? "Giriş yap" : "Hesap oluştur"}</button>
          {mode === "login" && <button type="button" className="auth-link" onClick={resetPassword}>Şifremi unuttum</button>}
          <div className="auth-divider"><span>veya</span></div>
          <button type="button" className="auth-secondary" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "Davetliyim, hesap oluştur" : "Zaten hesabım var, giriş yap"}</button>
          <small>Hesap oluşturarak şirket çalışma ve gizlilik politikasını kabul etmiş olursunuz.</small>
        </form>
      </section>
    </main>
  );
}
