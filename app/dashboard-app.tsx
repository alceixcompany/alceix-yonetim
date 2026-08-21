"use client";

import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Code2,
  FileText,
  Film,
  FolderOpen,
  LayoutDashboard,
  Megaphone,
  Menu,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Target,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  X,
  Zap,
  Building2,
  Camera,
  Instagram,
  CalendarPlus,
  Edit3,
  Trash2,
  Handshake,
  ClipboardList,
  Globe2,
  BadgeDollarSign,
  Upload,
  FileSpreadsheet,
  Mail,
  MapPin,
  Monitor,
  Play,
  Pause,
  Square,
  Lock,
  Eye,
  LogOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { collection, deleteDoc, doc, onSnapshot, runTransaction, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import type { AppSession } from "./auth-gate";
import { db } from "../lib/firebase";

type Role = "owner" | "employee" | "sales";
type StaffRole =
  | "Yazılımcı"
  | "Meta Ads Uzmanı"
  | "Google Ads Uzmanı"
  | "Video Editör"
  | "İçerik Paylaşım Uzmanı"
  | "Tasarım Uzmanı"
  | "Blog Yazarı"
  | "İçerik & Blog Uzmanı"
  | "Google My Business Uzmanı"
  | "Google My Business Yayın Uzmanı"
  | "Telefon Aramaları Uzmanı"
  | "Satış Uzmanı";
type TeamMember = {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  roles?: string[];
  active: boolean;
  screenCaptureRequired?: boolean;
};
type TaskStatus = "Bekliyor" | "Devam Ediyor" | "Kontrol" | "Tamamlandı";
type RoleDefinition = {
  name: string;
  system?: boolean;
  permissions: Record<string, boolean>;
};
type Task = {
  id: number;
  title: string;
  category: string;
  owner: string;
  due: string;
  status: TaskStatus;
  priority: string;
  progress: number;
  description?: string;
  repeat?: boolean;
  repeatDays?: string[];
  sourceClientId?: number;
  planItemKey?: string;
  comments?: Array<{ author: string; message: string; createdAt: string }>;
  completedDates?: string[];
  calendarOverride?: boolean;
};

const permissionModules = [
  "Dashboard",
  "Müşteri Firmalar",
  "Satış Havuzu",
  "Görevler",
  "Video Edit",
  "Yazılım",
  "Telefon Aramaları",
  "SEO & Reklam",
  "Gelir / Gider",
  "Çalışanlar",
] as const;
const permissionActions = ["Görüntüle", "Oluştur", "Düzenle", "Sil", "Onayla"] as const;
const makePermissions = (visibleModules: readonly string[], full = false) =>
  Object.fromEntries(
    permissionModules.flatMap((module) =>
      permissionActions.map((action) => [
        module + action,
        full || (visibleModules.includes(module) && ["Görüntüle", "Oluştur", "Düzenle"].includes(action)),
      ]),
    ),
  );
const defaultRoleDefinitions: RoleDefinition[] = [
  { name: "Firma Sahibi", system: true, permissions: makePermissions(permissionModules, true) },
  { name: "Yazılımcı", system: true, permissions: makePermissions(["Dashboard", "Görevler", "Yazılım"]) },
  { name: "Meta Ads Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler", "SEO & Reklam"]) },
  { name: "Google Ads Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler", "SEO & Reklam"]) },
  { name: "Video Editör", system: true, permissions: makePermissions(["Dashboard", "Görevler", "Video Edit"]) },
  { name: "İçerik Paylaşım Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler"]) },
  { name: "Tasarım Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler"]) },
  { name: "Blog Yazarı", system: true, permissions: makePermissions(["Dashboard", "Görevler"]) },
  { name: "İçerik & Blog Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler"]) },
  { name: "Google My Business Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler", "SEO & Reklam"]) },
  { name: "Google My Business Yayın Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Görevler", "SEO & Reklam"]) },
  { name: "Telefon Aramaları Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Telefon Aramaları"]) },
  { name: "Satış Uzmanı", system: true, permissions: makePermissions(["Dashboard", "Satış Havuzu", "Görevler", "Telefon Aramaları"]) },
];
type Appointment = {
  id: number;
  date: string;
  time: string;
  type: string;
  note: string;
  status: "Planlandı" | "Tamamlandı";
};
type ClientCompany = {
  id: number;
  name: string;
  sector: string;
  contact: string;
  phone: string;
  status: "Aktif" | "Beklemede";
  metaAds: boolean;
  googleAds: boolean;
  videoShooting: boolean;
  website: boolean;
  myBusinessEnabled?: boolean;
  monthlyFee: number;
  dailyStories: number;
  storyTimes: string[];
  storyDays: string[];
  dailyVideoStories?: number;
  videoStoryTimes?: string[];
  videoStoryDays?: string[];
  weeklyPosts: number;
  postDays: string[];
  weeklyReels: number;
  reelDays: string[];
  weeklyBlogs: number;
  blogDays: string[];
  monthlyPostDesigns?: number;
  monthlyStoryDesigns?: number;
  monthlyGmbPosts: number;
  gmbDays: string[];
  adVideos: number;
  adVideoDays: string[];
  monthlyShoots: number;
  usedShoots: number;
  shootDate: string;
  notes: string;
  appointments: Appointment[];
};
type LeadStatus =
  | "Aranmadı"
  | "Arandı"
  | "Görüşüldü"
  | "Teklif Verildi"
  | "Satış Kapandı"
  | "Olumsuz";
type SalesLead = {
  id: number;
  company: string;
  sector: string;
  location?: string;
  contact: string;
  phone: string;
  email?: string;
  website: "Yok" | "Var" | "Bilinmiyor";
  source: string;
  assignedTo: string;
  status: LeadStatus;
  note: string;
  nextCall: string;
};
type CallRecord = {
  id: number;
  company: string;
  employee: string;
  phone: string;
  result: "Aranmadı" | "Arandı" | "Ulaşılamadı" | "Geri Ara" | "Teklif";
  nextCall: string;
  note: string;
};
type FinanceTransaction = {
  id: number;
  title: string;
  type: "Gelir" | "Gider";
  amount: number;
  date: string;
  status: "Ödendi" | "Bekliyor";
  note: string;
};
type TeamNotification = {
  id: number;
  recipient: string;
  email: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  dedupeKey?: string;
};
type WorkStatus = "Çalışıyor" | "Molada" | "Çevrimdışı";
type WorkRecord = {
  seconds: number;
  totalSeconds?: number;
  status: WorkStatus;
  workDate: string;
  warnings: number;
  updatedAt?: string;
  employeeName?: string;
  employeeEmail?: string;
  staffRole?: string;
};
type WorkHistory = Record<string, Record<string, WorkRecord>>;
type ScreenCapture = { id: string; employeeId: string; employeeName: string; capturedAt: string; url: string; expiresAt: string };
type WorkActivity = {
  id: number;
  member: string;
  role: StaffRole;
  status: WorkStatus;
  todayMinutes: number;
  weekMinutes: number;
  activityRate: number;
  lastCapture: string;
  currentTask: string;
  device: "Windows" | "macOS";
};
type CaptureRequest = {
  member: string;
  requestedAt: string;
  requestedBy: string;
  status: "Bekliyor" | "Alındı" | "Korunan ekran" | "Alınamadı";
};

const IDLE_LIMIT_MS = 4 * 60 * 1000;
const IDLE_GRACE_SECONDS = 30;
const CAPTURE_INTERVAL_MS = 15 * 60 * 1000;
const MAX_CAPTURE_BYTES = 650_000;

const ownerNav = [
  ["Genel Bakış", LayoutDashboard],
  ["Müşteri Firmalar", Building2],
  ["Satış Havuzu", Handshake],
  ["Haftalık Takvim", CalendarDays],
  ["Çalışanlar", Users],
  ["Mesai & Ekran Takibi", Monitor],
  ["Roller ve Yetkiler", ShieldCheck],
  ["Video Edit", Film],
  ["Yazılım", Code2],
  ["Telefon Aramaları", Phone],
  ["SEO & Reklam", Megaphone],
  ["Gelir / Gider", Wallet],
  ["Bildirim Merkezi", Bell],
  ["Raporlar", BarChart3],
  ["Ayarlar", Settings],
] as const;

const initialClients: ClientCompany[] = [
  {
    id: 101,
    name: "Kahve Keyfi",
    sector: "Kafe & Restoran",
    contact: "Ece Yılmaz",
    phone: "0532 555 12 34",
    status: "Aktif",
    metaAds: true,
    googleAds: false,
    videoShooting: true,
    website: false,
    monthlyFee: 18500,
    dailyStories: 3,
    storyTimes: ["10:00", "14:00", "19:00"],
    storyDays: [
      "Pazartesi",
      "Salı",
      "Çarşamba",
      "Perşembe",
      "Cuma",
      "Cumartesi",
    ],
    weeklyPosts: 2,
    postDays: ["Pazartesi", "Perşembe"],
    weeklyReels: 2,
    reelDays: ["Salı", "Cuma"],
    weeklyBlogs: 1,
    blogDays: ["Çarşamba"],
    monthlyGmbPosts: 4,
    gmbDays: ["Pazartesi"],
    adVideos: 1,
    adVideoDays: ["Cuma"],
    monthlyShoots: 2,
    usedShoots: 1,
    shootDate: "2026-08-12",
    notes: "Yeni ürünler Story tarafında öncelikli.",
    appointments: [
      {
        id: 1,
        date: "2026-08-12",
        time: "11:00",
        type: "Ürün Çekimi",
        note: "Yeni kahve menüsü",
        status: "Planlandı",
      },
    ],
  },
  {
    id: 102,
    name: "Nova Mobilya",
    sector: "Mobilya",
    contact: "Burak Nova",
    phone: "0544 221 08 19",
    status: "Aktif",
    metaAds: true,
    googleAds: true,
    videoShooting: true,
    website: true,
    monthlyFee: 32000,
    dailyStories: 2,
    storyTimes: ["12:00", "18:30"],
    storyDays: ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"],
    weeklyPosts: 3,
    postDays: ["Pazartesi", "Çarşamba", "Cuma"],
    weeklyReels: 3,
    reelDays: ["Pazartesi", "Çarşamba", "Cumartesi"],
    weeklyBlogs: 2,
    blogDays: ["Salı", "Perşembe"],
    monthlyGmbPosts: 8,
    gmbDays: ["Salı", "Cuma"],
    adVideos: 2,
    adVideoDays: ["Çarşamba", "Cumartesi"],
    monthlyShoots: 4,
    usedShoots: 2,
    shootDate: "2026-08-18",
    notes: "Reels videolarında mağaza ve ürün detayları.",
    appointments: [],
  },
].filter(() => false) as ClientCompany[];

const initialTeam: TeamMember[] = [
  {
    id: 1,
    name: "Mehmet Demir",
    email: "mehmet@isletmem.com",
    phone: "0532 100 10 01",
    role: "Yazılımcı",
    active: true,
  },
  {
    id: 2,
    name: "Elif Karahan",
    email: "elif@isletmem.com",
    phone: "0532 100 10 02",
    role: "Meta Ads Uzmanı",
    active: true,
  },
  {
    id: 3,
    name: "Bora Yıldız",
    email: "bora@isletmem.com",
    phone: "0532 100 10 03",
    role: "Google Ads Uzmanı",
    active: true,
  },
  {
    id: 4,
    name: "Zeynep Kaya",
    email: "zeynep@isletmem.com",
    phone: "0532 100 10 04",
    role: "Video Editör",
    active: true,
  },
  {
    id: 5,
    name: "Derya Akın",
    email: "derya@isletmem.com",
    phone: "0532 100 10 05",
    role: "İçerik & Blog Uzmanı",
    active: true,
  },
  {
    id: 6,
    name: "Mert Güneş",
    email: "mert@isletmem.com",
    phone: "0532 100 10 06",
    role: "Google My Business Uzmanı",
    active: true,
  },
  {
    id: 7,
    name: "Caner Aksoy",
    email: "caner@isletmem.com",
    phone: "0532 100 10 07",
    role: "Satış Uzmanı",
    active: true,
  },
].filter(() => false) as TeamMember[];
const staffRoles: StaffRole[] = [
  "Yazılımcı",
  "Meta Ads Uzmanı",
  "Google Ads Uzmanı",
  "Video Editör",
  "İçerik Paylaşım Uzmanı",
  "Tasarım Uzmanı",
  "Blog Yazarı",
  "İçerik & Blog Uzmanı",
  "Google My Business Uzmanı",
  "Telefon Aramaları Uzmanı",
  "Satış Uzmanı",
];
const assignableRoles: StaffRole[] = [
  "Yazılımcı",
  "İçerik Paylaşım Uzmanı",
  "Tasarım Uzmanı",
  "Blog Yazarı",
  "Meta Ads Uzmanı",
  "Google Ads Uzmanı",
  "Video Editör",
  "Satış Uzmanı",
  "Google My Business Yayın Uzmanı",
];
const memberRoles = (member: TeamMember) => member.roles?.length ? member.roles : [member.role];
const taskRequiredRole = (task: Task): StaffRole | null => {
  const value = `${task.title} ${task.category}`.toLocaleLowerCase("tr-TR");
  if (value.includes("meta ads")) return "Meta Ads Uzmanı";
  if (value.includes("google ads")) return "Google Ads Uzmanı";
  if (value.includes("blog")) return "Blog Yazarı";
  if (value.includes("google my business")) return "Google My Business Yayın Uzmanı";
  if (value.includes("story tasarımı") || value.includes("post tasarımı") || value.includes("içerik tasarım")) return "Tasarım Uzmanı";
  if (value.includes("görsel story") || value.includes("post")) return "İçerik Paylaşım Uzmanı";
  if (value.includes("video") || value.includes("reels")) return "Video Editör";
  if (value.includes("telefon") || value.includes("arama")) return "Satış Uzmanı";
  if (value.includes("web sitesi") || value.includes("yazılım")) return "Yazılımcı";
  return null;
};
const redistributeGeneratedTasks = (items: Task[], team: TeamMember[]) => {
  const turns = new Map<string, number>();
  return items.map((task) => {
    if (!(task.sourceClientId || task.planItemKey || generatedTaskPattern.test(task.title))) return task;
    const requiredRole = taskRequiredRole(task);
    if (!requiredRole) return task;
    const legacyRole = requiredRole === "İçerik Paylaşım Uzmanı" || requiredRole === "Blog Yazarı"
      ? "İçerik & Blog Uzmanı"
      : requiredRole === "Google My Business Yayın Uzmanı" ? "Google My Business Uzmanı" : requiredRole;
    const pool = team.filter((member) => member.active && (memberRoles(member).includes(requiredRole) || memberRoles(member).includes(legacyRole)));
    if (!pool.length) return { ...task, owner: `${requiredRole} atanmadı` };
    const index = turns.get(requiredRole) || 0;
    turns.set(requiredRole, index + 1);
    const owner = pool[index % pool.length].name;
    return task.owner === owner ? task : { ...task, owner };
  });
};
const initialWorkActivity: WorkActivity[] = [
  {
    id: 1,
    member: "Mehmet Demir",
    role: "Yazılımcı",
    status: "Çalışıyor",
    todayMinutes: 382,
    weekMinutes: 1910,
    activityRate: 82,
    lastCapture: "14:45",
    currentTask: "Nova Mobilya web sitesi",
    device: "macOS",
  },
  {
    id: 2,
    member: "Elif Karahan",
    role: "Meta Ads Uzmanı",
    status: "Çalışıyor",
    todayMinutes: 354,
    weekMinutes: 1768,
    activityRate: 76,
    lastCapture: "14:46",
    currentTask: "Kahve Keyfi kampanya optimizasyonu",
    device: "Windows",
  },
  {
    id: 3,
    member: "Zeynep Kaya",
    role: "Video Editör",
    status: "Molada",
    todayMinutes: 298,
    weekMinutes: 1655,
    activityRate: 71,
    lastCapture: "14:31",
    currentTask: "Nova Mobilya Reels kurgusu",
    device: "macOS",
  },
  {
    id: 4,
    member: "Derya Akın",
    role: "İçerik & Blog Uzmanı",
    status: "Çalışıyor",
    todayMinutes: 331,
    weekMinutes: 1704,
    activityRate: 79,
    lastCapture: "14:43",
    currentTask: "Ağustos blog içerikleri",
    device: "Windows",
  },
  {
    id: 5,
    member: "Mert Güneş",
    role: "Google My Business Uzmanı",
    status: "Çevrimdışı",
    todayMinutes: 244,
    weekMinutes: 1490,
    activityRate: 68,
    lastCapture: "13:58",
    currentTask: "Google İşletme yayın planı",
    device: "Windows",
  },
  {
    id: 6,
    member: "Caner Aksoy",
    role: "Satış Uzmanı",
    status: "Çalışıyor",
    todayMinutes: 367,
    weekMinutes: 1845,
    activityRate: 84,
    lastCapture: "14:44",
    currentTask: "Satış havuzu aramaları",
    device: "Windows",
  },
].filter(() => false) as WorkActivity[];

const initialLeads: SalesLead[] = [
  {
    id: 201,
    company: "Atlas Diş Kliniği",
    sector: "Sağlık",
    location: "İstanbul / Kadıköy",
    contact: "Dr. Ayşe Atlas",
    phone: "0533 410 22 18",
    email: "info@atlasdis.com",
    website: "Yok",
    source: "Instagram",
    assignedTo: "Caner Aksoy",
    status: "Aranmadı",
    note: "Yeni açılan klinik, sosyal medya ihtiyacı var.",
    nextCall: "2026-08-10",
  },
  {
    id: 202,
    company: "Mavi Yapı",
    sector: "İnşaat",
    location: "Ankara / Çankaya",
    contact: "Cem Mavi",
    phone: "0542 630 19 90",
    email: "iletisim@maviyapi.com",
    website: "Var",
    source: "Referans",
    assignedTo: "Caner Aksoy",
    status: "Görüşüldü",
    note: "Meta Ads ve video çekimi teklifi bekliyor.",
    nextCall: "2026-08-11",
  },
].filter(() => false) as SalesLead[];

const employeeNav = [
  ["Ana Sayfam", LayoutDashboard],
  ["Mesai Takibi", Clock3],
  ["Haftalık Planım", CalendarDays],
  ["Video Edit", Film],
  ["Dosyalar", FolderOpen],
  ["Bildirimler", Bell],
  ["Profilim", UserCog],
] as const;
const salesNav = [
  ["Satış Paneli", LayoutDashboard],
  ["Mesai Takibi", Clock3],
  ["Satış Aramaları", Phone],
  ["Haftalık Planım", CalendarDays],
  ["Bildirimler", Bell],
  ["Profilim", UserCog],
] as const;
const staffEmails: Record<string, string> = {
  "Zeynep Kaya": "zeynep@isletmem.com",
  "Elif Karahan": "elif@isletmem.com",
  "Mehmet Demir": "mehmet@isletmem.com",
  "Caner Aksoy": "caner@isletmem.com",
  "Ahmet Yılmaz": "ahmet@isletmem.com",
};

const initialTasks: Task[] = [
  {
    id: 1,
    title: "Tanıtım videosu",
    category: "Video Edit",
    owner: "Zeynep Kaya",
    due: "Bugün 17:00",
    status: "Bekliyor",
    priority: "Yüksek",
    progress: 20,
  },
  {
    id: 2,
    title: "CRM müşteri modülü",
    category: "Yazılım",
    owner: "Mehmet Demir",
    due: "Yarın 15:00",
    status: "Devam Ediyor",
    priority: "Yüksek",
    progress: 64,
  },
  {
    id: 3,
    title: "20 müşteri araması",
    category: "Satış",
    owner: "Caner Aksoy",
    due: "Bugün 16:30",
    status: "Devam Ediyor",
    priority: "Orta",
    progress: 55,
  },
  {
    id: 4,
    title: "Google Ads optimizasyonu",
    category: "SEO & Reklam",
    owner: "Elif Karahan",
    due: "25 Mayıs",
    status: "Kontrol",
    priority: "Orta",
    progress: 90,
  },
  {
    id: 5,
    title: "Web sitesi revizyonu",
    category: "Yazılım",
    owner: "Ahmet Yılmaz",
    due: "24 Mayıs",
    status: "Tamamlandı",
    priority: "Düşük",
    progress: 100,
  },
  {
    id: 6,
    title: "Ürün videosu revize",
    category: "Video Edit",
    owner: "Zeynep Kaya",
    due: "Bugün 14:30",
    status: "Kontrol",
    priority: "Yüksek",
    progress: 82,
  },
  {
    id: 7,
    title: "SEO aylık raporu",
    category: "SEO & Reklam",
    owner: "Elif Karahan",
    due: "Cuma 17:00",
    status: "Bekliyor",
    priority: "Orta",
    progress: 10,
  },
  {
    id: 8,
    title: "Teklif takip aramaları",
    category: "Telefon",
    owner: "Caner Aksoy",
    due: "Bugün 13:00",
    status: "Tamamlandı",
    priority: "Yüksek",
    progress: 100,
  },
].filter(() => false) as Task[];

const employees = [
  ["Ahmet Yılmaz", "Proje Yöneticisi", "Yazılım", 82, "Orta", "Aktif"],
  ["Zeynep Kaya", "Video Editör", "Video Edit", 91, "Yüksek", "Aktif"],
  ["Mehmet Demir", "Yazılımcı", "Yazılım", 65, "Orta", "Aktif"],
  ["Elif Karahan", "SEO Uzmanı", "SEO & Reklam", 76, "Orta", "İzinli"],
  ["Caner Aksoy", "Çağrı Uzmanı", "Telefon Aramaları", 48, "Yüksek", "Aktif"],
].filter(() => false);

const days = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"];
const localDateKey = (date = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const generatedTaskPattern = / · (Görsel Story|Video Story|Post|Reels|Blog Yazısı|Post Tasarımı|Story Tasarımı|Google My Business|Reklam Videosu|Meta Ads|Google Ads|Video çekimi|Web sitesi|\d+ Post Tasarımı|\d+ Story Tasarımı)/;
const taskStatusRank: Record<TaskStatus, number> = { Bekliyor: 0, "Devam Ediyor": 1, Kontrol: 2, Tamamlandı: 3 };
const normalizeTaskText = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
const normalizeSearchText = (value: string) => value
  .toLocaleLowerCase("tr-TR")
  .replace(/[çğıöşü]/g, (letter) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[letter] || letter)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();
const generatedTaskIdentity = (task: Task) =>
  `${task.sourceClientId || normalizeTaskText(task.title.split(" · ")[0] || "")}|${normalizeTaskText(task.title)}|${normalizeTaskText(task.due)}`;
const sameTask = (task: Task, selected: Task) => selected.planItemKey && task.planItemKey
  ? task.planItemKey === selected.planItemKey
  : task.id === selected.id;
const taskBelongsToClient = (task: Task, client: ClientCompany) =>
  task.sourceClientId === client.id || task.planItemKey?.startsWith(`${client.id}:`) || task.title.startsWith(`${client.name} · `);
const setTaskCompletion = (task: Task, date: string, completed: boolean): Task => {
  if (!task.repeat) {
    return { ...task, status: completed ? "Tamamlandı" : "Bekliyor", progress: completed ? 100 : 0 };
  }
  const completedDates = new Set(task.completedDates || []);
  if (completed) completedDates.add(date);
  else completedDates.delete(date);
  return { ...task, completedDates: [...completedDates].sort() };
};
const toggleTaskCompletion = (task: Task, date: string): Task => setTaskCompletion(
  task,
  date,
  task.repeat ? !task.completedDates?.includes(date) : task.status !== "Tamamlandı",
);
const dedupeGeneratedTasks = (items: Task[]) => {
  const unique = new Map<string, Task>();
  items.forEach((task) => {
    const generated = Boolean(task.sourceClientId || task.planItemKey || generatedTaskPattern.test(task.title));
    const key = generated ? `generated:${generatedTaskIdentity(task)}` : `manual:${task.id}`;
    const current = unique.get(key);
    if (!current || taskStatusRank[task.status] > taskStatusRank[current.status]) unique.set(key, task);
  });
  return [...unique.values()];
};
function buildClientTasks(client: ClientCompany, team: TeamMember[]) {
  const created: Task[] = [];
  const turns: Partial<Record<StaffRole, number>> = {};
  const assignee = (role: StaffRole) => {
    const compatible = role === "İçerik Paylaşım Uzmanı" || role === "Blog Yazarı"
      ? "İçerik & Blog Uzmanı"
      : role === "Google My Business Yayın Uzmanı" ? "Google My Business Uzmanı" : role;
    const pool = team.filter((x) => x.active && (memberRoles(x).includes(role) || memberRoles(x).includes(compatible)));
    if (!pool.length) return `${role} atanmadı`;
    const index = turns[role] || 0;
    turns[role] = index + 1;
    return pool[index % pool.length].name;
  };
  const add = (
    title: string,
    category: string,
    due: string,
    role: StaffRole,
    priority = "Orta",
  ) => {
    const fullTitle = `${client.name} · ${title}`;
    const planItemKey = `${client.id}:${title}:${category}:${due}`;
    const repeatingDayIndex = days.findIndex((day) => due === day || due.startsWith(`${day} `));
    created.push({
      id: Date.now() + created.length + Math.floor(Math.random() * 1000),
      title: fullTitle,
      category,
      owner: assignee(role),
      due,
      status: "Bekliyor",
      priority,
      progress: 0,
      sourceClientId: client.id,
      planItemKey,
      repeat: repeatingDayIndex >= 0,
      repeatDays: repeatingDayIndex >= 0 ? [["Pzt", "Sal", "Çar", "Per", "Cum"][repeatingDayIndex]] : [],
    });
  };
  const monthLabel = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date());
  const monthlyDesignDue = `1 ${monthLabel} 09:00`;
  (client.storyDays || []).forEach((day) => {
    for (let i = 0; i < (client.dailyStories || 0); i++)
      add(
        `Görsel Story ${i + 1}`,
        "İçerik",
        `${day} ${client.storyTimes?.[i] || client.storyTimes?.at(-1) || "12:00"}`,
        "İçerik Paylaşım Uzmanı",
      );
  });
  (client.videoStoryDays || []).forEach((day) => {
    for (let i = 0; i < (client.dailyVideoStories || 0); i++)
      add(
        `Video Story ${i + 1}`,
        "Video Edit",
        `${day} ${client.videoStoryTimes?.[i] || client.videoStoryTimes?.at(-1) || "12:00"}`,
        "Video Editör",
      );
  });
  for (let i = 0; i < (client.weeklyPosts || 0); i++)
    add(
      `Post ${i + 1}`,
      "İçerik",
      client.postDays?.[i % (client.postDays?.length || 1)] || "Cuma",
      "İçerik Paylaşım Uzmanı",
    );
  for (let i = 0; i < (client.weeklyReels || 0); i++)
    add(
      `Reels ${i + 1}`,
      "Video Edit",
      client.reelDays?.[i % (client.reelDays?.length || 1)] || "Cuma",
      "Video Editör",
      "Yüksek",
    );
  for (let i = 0; i < (client.weeklyBlogs || 0); i++)
    add(
      `Blog Yazısı ${i + 1}`,
      "Blog",
      client.blogDays?.[i % (client.blogDays?.length || 1)] || "Perşembe",
      "Blog Yazarı",
    );
  if ((client.monthlyPostDesigns || 0) > 0)
    add(
      `${client.monthlyPostDesigns} Post Tasarımı`,
      "İçerik Tasarım",
      monthlyDesignDue,
      "Tasarım Uzmanı",
      "Yüksek",
    );
  if ((client.monthlyStoryDesigns || 0) > 0)
    add(
      `${client.monthlyStoryDesigns} Story Tasarımı`,
      "İçerik Tasarım",
      monthlyDesignDue,
      "Tasarım Uzmanı",
      "Yüksek",
    );
  if (client.myBusinessEnabled !== false) for (let i = 0; i < (client.monthlyGmbPosts || 0); i++)
    add(
      `Google My Business Yayını ${i + 1}`,
      "Google My Business",
      client.gmbDays?.[i % (client.gmbDays?.length || 1)] || "Pazartesi",
      "Google My Business Yayın Uzmanı",
    );
  for (let i = 0; i < (client.adVideos || 0); i++)
    add(
      `Reklam Videosu ${i + 1}`,
      "Video Edit",
      client.adVideoDays?.[i % (client.adVideoDays?.length || 1)] || "Cuma",
      "Video Editör",
      "Yüksek",
    );
  if (client.metaAds)
    add(
      "Meta Ads haftalık kontrol",
      "Meta Ads",
      "Pazartesi 10:00",
      "Meta Ads Uzmanı",
      "Yüksek",
    );
  if (client.googleAds)
    add(
      "Google Ads haftalık kontrol",
      "Google Ads",
      "Salı 10:00",
      "Google Ads Uzmanı",
      "Yüksek",
    );
  if (client.videoShooting && client.shootDate)
    add(
      "Video çekimi",
      "Video Edit",
      client.shootDate,
      "Video Editör",
      "Yüksek",
    );
  if (client.website)
    add(
      "Web sitesi yapımı (tek seferlik)",
      "Yazılım",
      "Planlanacak",
      "Yazılımcı",
      "Yüksek",
    );
  return created;
}

const syncClientPlanTasks = (items: Task[], clients: ClientCompany[], team: TeamMember[], suppressedPlanItemKeys: string[] = []) => {
  const activeClients = clients.filter((client) => client.status === "Aktif");
  const existing = new Map(items.map((task) => [generatedTaskIdentity(task), task]));
  const existingByPlanKey = new Map(items.filter((task) => task.planItemKey).map((task) => [task.planItemKey, task]));
  const suppressed = new Set(suppressedPlanItemKeys);
  const expected = activeClients.flatMap((client) => buildClientTasks(client, team))
    .filter((task) => !task.planItemKey || !suppressed.has(task.planItemKey))
    .map((task) => {
    const previous = (task.planItemKey && existingByPlanKey.get(task.planItemKey)) || existing.get(generatedTaskIdentity(task));
    if (previous?.calendarOverride) return previous;
    return previous
      ? { ...task, id: previous.id, status: previous.status, progress: previous.progress, description: previous.description, comments: previous.comments, completedDates: previous.completedDates }
      : task;
  });
  const clientIds = new Set(activeClients.map((client) => client.id));
  const clientNames = activeClients.map((client) => `${client.name} · `);
  const untouched = items.filter((task) => {
    if (task.sourceClientId || task.planItemKey) return false;
    const belongsToSyncedClient = (task.sourceClientId && clientIds.has(task.sourceClientId)) || clientNames.some((prefix) => task.title.startsWith(prefix));
    return !belongsToSyncedClient;
  });
  return dedupeGeneratedTasks([...expected, ...untouched]);
};

function IconBox({
  children,
  tone = "blue",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={`icon-box tone-${tone}`}>{children}</span>;
}

function Kpi({
  label,
  value,
  note,
  icon,
  tone = "blue",
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone?: string;
}) {
  return (
    <article className="kpi-card">
      <IconBox tone={tone}>{icon}</IconBox>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </article>
  );
}

function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function Pill({
  children,
  tone = "gray",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

function MiniBars() {
  return (
    <div className="chart-bars">
      {[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0].map((h, i) => (
        <span key={i} style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

function OwnerDashboard({
  tasks,
  transactions,
  onNavigate,
}: {
  tasks: Task[];
  transactions: FinanceTransaction[];
  onNavigate: (page: string) => void;
}) {
  const [week, setWeek] = useState(0);
  const weekOffset = week === 1 ? -1 : week === 2 ? 1 : 0;
  const monday = new Date();
  monday.setHours(12, 0, 0, 0);
  const currentDay = monday.getDay();
  monday.setDate(monday.getDate() - (currentDay === 0 ? 6 : currentDay - 1) + weekOffset * 7);
  const dashboardWeekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return localDateKey(date);
  });
  const dashboardShortDays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const dashboardLongDays = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
  const taskOnDashboardDay = (task: Task, date: string, dayIndex: number) => {
    if (task.repeat && task.repeatDays?.length) return task.repeatDays.includes(dashboardShortDays[dayIndex]);
    const due = task.due.trim();
    if (due === date || due.startsWith(`${date} `)) return true;
    if (due === dashboardLongDays[dayIndex] || due.startsWith(`${dashboardLongDays[dayIndex]} `)) return true;
    return (due === "Bugün" || due.startsWith("Bugün ")) && date === localDateKey();
  };
  const weeklyProgress = dashboardWeekDates.map((date, dayIndex) => {
    const dayTasks = tasks.filter((task) => taskOnDashboardDay(task, date, dayIndex));
    const completedTasks = dayTasks.filter((task) => task.repeat ? task.completedDates?.includes(date) : task.status === "Tamamlandı");
    return { date, total: dayTasks.length, completed: completedTasks.length };
  });
  const chartMax = Math.max(1, ...weeklyProgress.map((row) => row.total));
  const todayDay = new Date().getDay();
  const todayIndex = todayDay === 0 ? 6 : todayDay - 1;
  const todayTasks = tasks
    .filter((task) => taskOnDashboardDay(task, localDateKey(), todayIndex))
    .sort((a, b) => (a.due.match(/\b\d{2}:\d{2}\b/)?.[0] || "99:99").localeCompare(b.due.match(/\b\d{2}:\d{2}\b/)?.[0] || "99:99"));
  const done = tasks.filter((t) => t.status === "Tamamlandı").length;
  const active = tasks.filter((t) => t.status !== "Tamamlandı").length;
  const overdue = tasks.filter(
    (t) => t.status !== "Tamamlandı" && /^\d{4}-\d{2}-\d{2}/.test(t.due) && t.due.slice(0, 10) < localDateKey(),
  ).length;
  const currentMonth = localDateKey().slice(0, 7);
  const monthlyNet = transactions
    .filter((item) => item.status === "Ödendi" && item.date.startsWith(currentMonth))
    .reduce((sum, item) => sum + (item.type === "Gelir" ? item.amount : -item.amount), 0);
  const stageData: Array<[TaskStatus, number, string]> = [
    ["Bekliyor", tasks.filter((t) => t.status === "Bekliyor").length, "gray"],
    ["Devam Ediyor", tasks.filter((t) => t.status === "Devam Ediyor").length, "blue"],
    ["Kontrol", tasks.filter((t) => t.status === "Kontrol").length, "amber"],
    ["Tamamlandı", done, "green"],
  ];
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Genel Bakış</h1>
          <p>Firmanızın bugünkü durumunu tek ekrandan yönetin.</p>
        </div>
        <button
          className="date-button"
          onClick={() => setWeek((value) => (value + 1) % 3)}
        >
          <CalendarDays size={17} />{" "}
          {week === 0
            ? "Bu Hafta"
            : week === 1
              ? "Geçen Hafta"
              : "Gelecek Hafta"}{" "}
          <ChevronDown size={16} />
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Aktif İşler"
          value={String(active)}
          note="Toplam aktif iş sayısı"
          icon={<FileText />}
        />
        <Kpi
          label="Tamamlanan"
          value={String(done)}
          note="Toplam tamamlanan işler"
          tone="green"
          icon={<CheckCircle2 />}
        />
        <Kpi
          label="Geciken"
          value={String(overdue)}
          note="Aksiyon bekliyor"
          tone="amber"
          icon={<Clock3 />}
        />
        <Kpi
          label="Bu Ay Net"
          value={tl(monthlyNet)}
          note="Gelir - Gider = Net"
          tone="blue"
          icon={<TrendingUp />}
        />
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Haftalık İş İlerlemesi"
          action={
            <div className="legend">
              <i className="blue" />
              Tamamlanan <i />
              Toplam
            </div>
          }
        >
          <div className="bar-chart">
            <div className="y-labels">
              <span>{chartMax}</span>
              <span>{Math.round(chartMax * .75)}</span>
              <span>{Math.round(chartMax * .5)}</span>
              <span>{Math.round(chartMax * .25)}</span>
              <span>0</span>
            </div>
            {weeklyProgress.map((row, i) => (
              <div className="bar-pair" key={row.date} title={`${row.completed} tamamlanan / ${row.total} toplam`}>
                <i style={{ height: `${Math.max(row.completed ? 5 : 0, (row.completed / chartMax) * 175)}px` }} />
                <b style={{ height: `${Math.max(row.total ? 5 : 0, (row.total / chartMax) * 175)}px` }} />
                <span>
                  {dashboardShortDays[i]}<small>{row.completed}/{row.total}</small>
                </span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Bugünkü Program"
          action={
            <button
              className="link-button"
              onClick={() => onNavigate("Haftalık Takvim")}
            >
              Tümünü gör
            </button>
          }
        >
          <div className="agenda">
            {todayTasks.slice(0, 5).map((task) => (
              <div key={task.planItemKey || task.id}>
                <span className="avatar">
                  {task.owner.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                </span>
                <p>
                  <strong>{task.owner}</strong>
                  <small>{task.title}</small>
                </p>
                <time>{task.due.match(/\b\d{2}:\d{2}\b/)?.[0] || "Saat yok"}</time>
              </div>
            ))}
            {todayTasks.length === 0 && <div className="empty-state"><p>Bugün için planlanmış iş yok.</p></div>}
          </div>
        </Panel>
        <Panel title="İşlerin Aşaması" className="span-two">
          <div className="stage-row">
            {stageData.map(([x, n, t]) => (
              <div className={`stage stage-${t}`} key={String(x)}>
                <Pill tone={String(t)}>{x}</Pill>
                <strong>{n}</strong>
                <small>{x} işler</small>
                <div className="mini-list">
                  {n === 0 ? "Henüz iş yok" : tasks.filter((task) => task.status === x).slice(0, 2).map((task) => <span key={task.planItemKey || task.id}>{task.title}</span>)}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

function Kanban({
  tasks,
  setTasks,
  employeeOnly = false,
  person = "",
}: {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  employeeOnly?: boolean;
  person?: string;
}) {
  const [period, setPeriod] = useState<"3" | "7" | "late" | "mine">("3");
  const [query, setQuery] = useState("");
  const statuses: TaskStatus[] = [
    "Bekliyor",
    "Devam Ediyor",
    "Kontrol",
    "Tamamlandı",
  ];
  const baseVisible = employeeOnly
    ? tasks.filter((t) => t.owner === person)
    : tasks;
  const visible = baseVisible.filter((task) => {
    const matchesQuery = `${task.title} ${task.category} ${task.owner}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesPeriod =
      period === "late"
        ? task.priority === "Yüksek" && task.status !== "Tamamlandı"
        : period === "mine"
          ? task.owner === person
          : true;
    return matchesQuery && matchesPeriod;
  });
  const advance = (id: number) =>
    setTasks((xs) =>
      xs.map((t) =>
        t.id === id
          ? {
              ...t,
              status: statuses[Math.min(statuses.indexOf(t.status) + 1, 3)],
              progress: Math.min(t.progress + 30, 100),
            }
          : t,
      ),
    );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{employeeOnly ? "Görevlerim" : "Tüm İşler"}</h1>
          <p>
            {employeeOnly
              ? "Sana atanan işleri tamamla ve kontrole gönder."
              : "Tüm işleri aşama, sorumlu ve tarihe göre takip edin."}
          </p>
        </div>
      </div>
      <div className="filters">
        <button
          className={period === "3" ? "active" : ""}
          onClick={() => setPeriod("3")}
        >
          Son 3 Gün
        </button>
        <button
          className={period === "7" ? "active" : ""}
          onClick={() => setPeriod("7")}
        >
          7 Günlük
        </button>
        <button
          className={period === "late" ? "active" : ""}
          onClick={() => setPeriod("late")}
        >
          Geciken
        </button>
        <button
          className={period === "mine" ? "active" : ""}
          onClick={() => setPeriod("mine")}
        >
          {employeeOnly ? "Bana Atanan" : "Tüm Görevler"}
        </button>
        <label>
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="İş ara..."
          />
        </label>
      </div>
      <div className="kanban">
        {statuses.map((s, si) => (
          <section key={s} className={`kanban-col col-${si}`}>
            <header>
              <h3>{s}</h3>
              <span>{visible.filter((t) => t.status === s).length}</span>
            </header>
            {visible
              .filter((t) => t.status === s)
              .map((t) => (
                <article className="task-card" key={t.id}>
                  <div>
                    <Pill
                      tone={
                        t.category.includes("Yazılım")
                          ? "blue"
                          : t.category.includes("Video")
                            ? "violet"
                            : "amber"
                      }
                    >
                      {t.category}
                    </Pill>
                    <MoreHorizontal size={17} />
                  </div>
                  <h4>{t.title}</h4>
                  <p>
                    <span className="avatar small">
                      {t.owner
                        .split(" ")
                        .map((x) => x[0])
                        .join("")}
                    </span>
                    {t.owner}
                  </p>
                  <footer>
                    <small>
                      <CalendarDays size={14} />
                      {t.due}
                    </small>
                    <Pill tone={t.priority === "Yüksek" ? "red" : "gray"}>
                      {t.priority}
                    </Pill>
                  </footer>
                  <div className="progress">
                    <i style={{ width: `${t.progress}%` }} />
                  </div>
                  {employeeOnly && t.status !== "Tamamlandı" && (
                    <button
                      className="task-action"
                      onClick={() => advance(t.id)}
                    >
                      {t.status === "Kontrol"
                        ? "Tamamlandı İşaretle"
                        : t.status === "Devam Ediyor"
                          ? "Kontrole Gönder"
                          : "İşe Başla"}
                    </button>
                  )}
                </article>
              ))}
          </section>
        ))}
      </div>
    </>
  );
}

function CalendarTaskEditModal({ task, team, onClose, onSave }: {
  task: Task;
  team: TeamMember[];
  onClose: () => void;
  onSave: (task: Task) => Promise<void>;
}) {
  const timeMatch = task.due.match(/\b\d{2}:\d{2}\b/);
  const [title, setTitle] = useState(task.title);
  const [category, setCategory] = useState(task.category);
  const [owner, setOwner] = useState(task.owner);
  const [dueBase, setDueBase] = useState(task.due.replace(/\s*\b\d{2}:\d{2}\b/, "").trim());
  const [dueTime, setDueTime] = useState(timeMatch?.[0] || "");
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [priority, setPriority] = useState(task.priority);
  const [description, setDescription] = useState(task.description || "");
  const [repeat, setRepeat] = useState(Boolean(task.repeat));
  const [repeatDays, setRepeatDays] = useState(task.repeatDays || []);
  const [saving, setSaving] = useState(false);
  const owners = Array.from(new Set([task.owner, ...team.filter((member) => member.active).map((member) => member.name)]));
  const save = async () => {
    if (!title.trim() || !owner || !dueBase.trim()) return;
    setSaving(true);
    try {
      await onSave({
        ...task,
        title: title.trim(),
        category: category.trim() || "Genel",
        owner,
        due: `${dueBase.trim()}${dueTime ? ` ${dueTime}` : ""}`,
        status,
        priority,
        progress: status === "Tamamlandı" ? 100 : task.status === "Tamamlandı" ? 0 : task.progress,
        description: description.trim(),
        repeat,
        repeatDays: repeat ? repeatDays : [],
        calendarOverride: Boolean(task.planItemKey) || task.calendarOverride,
      });
      onClose();
    } catch {
      // Üst seviye Firestore bildirimi hatayı gösterir; modal düzeltme için açık kalır.
    } finally {
      setSaving(false);
    }
  };
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="modal">
      <header><div><h2>Takvim İşini Düzenle</h2><p>Değişiklikler çalışan takvimine de yansır.</p></div><button type="button" onClick={onClose}><X /></button></header>
      <div className="form-grid">
        <label className="full">Görev Başlığı<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>Kategori<input value={category} onChange={(event) => setCategory(event.target.value)} /></label>
        <label>Sorumlu Çalışan<select value={owner} onChange={(event) => setOwner(event.target.value)}>{owners.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>Plan Tarihi / Günü<input value={dueBase} onChange={(event) => setDueBase(event.target.value)} placeholder="2026-08-21 veya Pazartesi" /></label>
        <label>Saat<input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} /></label>
        <label>Durum<select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>{(["Bekliyor", "Devam Ediyor", "Kontrol", "Tamamlandı"] as TaskStatus[]).map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Öncelik<select value={priority} onChange={(event) => setPriority(event.target.value)}>{["Düşük", "Orta", "Yüksek"].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="full">Açıklama<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></label>
      </div>
      <div className="repeat-box"><div><b>Her hafta tekrarla</b><small>Seçilen günlerde takvimde görünür.</small></div><button type="button" className={`toggle ${repeat ? "on" : ""}`} onClick={() => setRepeat((value) => !value)}><i /></button></div>
      {repeat && <div className="day-chips">{["Pzt", "Sal", "Çar", "Per", "Cum"].map((day) => <button type="button" className={repeatDays.includes(day) ? "active" : ""} onClick={() => setRepeatDays((items) => items.includes(day) ? items.filter((item) => item !== day) : [...items, day])} key={day}>{day}</button>)}</div>}
      <footer><button type="button" className="secondary" onClick={onClose} disabled={saving}>Vazgeç</button><button type="button" className="primary" onClick={() => void save()} disabled={saving || !title.trim() || !owner || !dueBase.trim()}>{saving ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}</button></footer>
    </div>
  </div>;
}

function WeeklyCalendar({ employee = false, title, onCreate, onToggleDone, onSaveDescription, onEditTask, onDeleteTask, team = [], tasks = [], setTasks }: { employee?: boolean; title?: string; onCreate?: (date?: string) => void; onToggleDone?: (task: Task, date: string) => void; onSaveDescription?: (task: Task, description: string) => Promise<void>; onEditTask?: (selected: Task, updated: Task) => Promise<void>; onDeleteTask?: (task: Task) => Promise<void>; team?: TeamMember[]; tasks?: Task[]; setTasks: React.Dispatch<React.SetStateAction<Task[]>> }) {
  const [personIndex, setPersonIndex] = useState(0);
  const [weekOffset, setWeekOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [openCompanyByDate, setOpenCompanyByDate] = useState<Record<string, string>>({});
  const [editingDescriptionKey, setEditingDescriptionKey] = useState("");
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [descriptionSaving, setDescriptionSaving] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTaskKey, setDeletingTaskKey] = useState("");
  const people = ["Tüm Çalışanlar"];
  const currentMonday = new Date();
  currentMonday.setHours(12, 0, 0, 0);
  const currentDay = currentMonday.getDay();
  currentMonday.setDate(currentMonday.getDate() - (currentDay === 0 ? 6 : currentDay - 1) + weekOffset * 7);
  const weekDates = days.map((_, index) => {
    const date = new Date(currentMonday);
    date.setDate(date.getDate() + index);
    return date.toISOString().slice(0, 10);
  });
  const weekLabel = `${new Date(`${weekDates[0]}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })} – ${new Date(`${weekDates[4]}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" })}`;
  const overdueTasks = tasks.filter((task) => task.status !== "Tamamlandı" && /^\d{4}-\d{2}-\d{2}/.test(task.due) && task.due.slice(0, 10) < localDateKey());
  const taskIsOnDay = (task: Task, day: string, dayIndex: number) => {
    const shortDay = ["Pzt", "Sal", "Çar", "Per", "Cum"][dayIndex];
    if (task.repeat && task.repeatDays?.length) return task.repeatDays.includes(shortDay);
    const due = task.due.trim();
    if (due === day || due.startsWith(`${day} `) || due.startsWith(weekDates[dayIndex])) return true;
    return (due === "Bugün" || due.startsWith("Bugün ")) && weekDates[dayIndex] === localDateKey();
  };
  const occurrenceIsDone = (task: Task, date: string) => task.repeat
    ? Boolean(task.completedDates?.includes(date))
    : task.status === "Tamamlandı";
  const toggleDone = (selected: Task, date: string) => {
    if (onToggleDone) {
      onToggleDone(selected, date);
      return;
    }
    setTasks((items) => items.map((task) => sameTask(task, selected) ? toggleTaskCompletion(task, date) : task));
  };
  const searchTerms = normalizeSearchText(query).split(" ").filter(Boolean);
  const taskMatchesSearch = (task: Task) => {
    if (!searchTerms.length) return true;
    const searchable = normalizeSearchText([
      task.title,
      task.owner,
      task.category,
      task.description || "",
      task.status,
      task.priority,
      task.due,
    ].join(" "));
    return searchTerms.every((term) => searchable.includes(term));
  };
  const taskCompany = (task: Task) => task.title.includes(" · ")
    ? task.title.split(" · ")[0].trim()
    : task.category === "Genel" ? "Genel Görevler" : task.category;
  const taskShortTitle = (task: Task) => task.title.includes(" · ")
    ? task.title.split(" · ").slice(1).join(" · ").trim()
    : task.title;
  const tasksForDay = (day: string, dayIndex: number) => tasks
    .filter((task) => taskIsOnDay(task, day, dayIndex))
    .filter(taskMatchesSearch)
    .sort((a, b) => {
      const doneDifference = Number(occurrenceIsDone(a, weekDates[dayIndex])) - Number(occurrenceIsDone(b, weekDates[dayIndex]));
      if (doneDifference) return doneDifference;
      const timeA = a.due.match(/\b\d{2}:\d{2}\b/)?.[0] || "99:99";
      const timeB = b.due.match(/\b\d{2}:\d{2}\b/)?.[0] || "99:99";
      return timeA.localeCompare(timeB) || a.title.localeCompare(b.title, "tr");
    });
  const companyGroupsForDay = (day: string, dayIndex: number) => {
    const groups = new Map<string, Task[]>();
    tasksForDay(day, dayIndex).forEach((task) => {
      const company = taskCompany(task);
      groups.set(company, [...(groups.get(company) || []), task]);
    });
    return [...groups.entries()].sort(([companyA], [companyB]) => companyA.localeCompare(companyB, "tr"));
  };
  const visibleTaskCount = days.reduce((total, day, index) => total + tasksForDay(day, index).length, 0);
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{title || (employee ? "Haftalık Planım" : "Haftalık İş Planı")}</h1>
          <p>
            {employee
              ? "Planlanan görevlerin ve zaman blokların."
              : "Tekrarlayan haftalık işleri çalışanlara atayın."}
          </p>
        </div>
        {!employee && (
          <button
            className="primary"
            onClick={() => onCreate?.()}
          >
            <Plus size={18} /> Görev Ata
          </button>
        )}
      </div>
      {!employee && overdueTasks.length > 0 && <div className="overdue-summary"><AlertCircle /><span><b>{overdueTasks.length} gecikmiş görev var</b><small>Tamamlanmayan görevler firma sahibine her gün yeniden bildirilir.</small></span>{overdueTasks.slice(0, 3).map((task) => <Pill key={task.id} tone="amber">{task.title}</Pill>)}</div>}
      <div className="calendar-toolbar">
        <button
          onClick={() => setPersonIndex((value) => (value + 1) % people.length)}
        >
          {employee ? "Kişisel Plan" : people[personIndex]}
          <ChevronDown size={16} />
        </button>
        <button onClick={() => setWeekOffset((value) => value - 1)} aria-label="Önceki hafta">←</button>
        <button onClick={() => setWeekOffset(0)}><CalendarDays size={16} /> {weekLabel}</button>
        <button onClick={() => setWeekOffset((value) => value + 1)} aria-label="Sonraki hafta">→</button>
        <Pill tone="green">↻ Her hafta tekrarlanır</Pill>
        <div className="calendar-search" role="search">
          <Search size={15} />
          <input type="search" autoComplete="off" aria-label="Takvim görevlerinde ara" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Bu haftada firma veya görev ara…" />
          {query && <button type="button" className="calendar-search-clear" aria-label="Takvim aramasını temizle" onClick={() => setQuery("")}><X size={14} /></button>}
        </div>
        <small className="calendar-search-count" aria-live="polite">{query ? `${visibleTaskCount} sonuç` : `${visibleTaskCount} görev`}</small>
      </div>
      <div className="weekly-calendar">
        {days.map((d, di) => {
          const companyGroups = companyGroupsForDay(d, di);
          return <div className="day-col" key={d}>
            <header>
              <b>{d}</b>
              <small>{new Date(`${weekDates[di]}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</small>
              {!employee && <button className="calendar-day-add" onClick={() => onCreate?.(weekDates[di])} aria-label={`${d} gününe görev ekle`}><Plus size={13} /> Görev</button>}
            </header>
            {companyGroups.map(([company, companyTasks]) => {
              const open = openCompanyByDate[weekDates[di]] === company;
              const pending = companyTasks.filter((task) => !occurrenceIsDone(task, weekDates[di]));
              const completed = companyTasks.filter((task) => occurrenceIsDone(task, weekDates[di]));
              const companyProgressTone = completed.length === 0 ? "not-started" : pending.length === 0 ? "all-done" : "in-progress";
              const taskSection = (label: string, sectionTasks: Task[], done: boolean) => (
                <section className={`calendar-company-status ${done ? "completed" : "pending"}`}>
                  <header><b>{label}</b><i>{sectionTasks.length}</i></header>
                  {sectionTasks.map((task) => {
                    const taskKey = `${task.planItemKey || task.id}-${weekDates[di]}`;
                    const editingDescription = editingDescriptionKey === taskKey;
                    return <article className={done ? "is-done" : ""} key={taskKey}>
                      <div className="calendar-company-task-copy">
                        <b>{taskShortTitle(task)}</b>
                        <small>{task.due.match(/\b\d{2}:\d{2}\b/)?.[0] || "Saat yok"} · {task.owner}</small>
                        {task.description && <p className="calendar-task-description"><FileText size={12} />{task.description}</p>}
                        {!employee && onSaveDescription && !editingDescription && <button type="button" className="calendar-description-edit" onClick={() => { setEditingDescriptionKey(taskKey); setDescriptionDraft(task.description || ""); }}><Edit3 size={12} />{task.description ? "Açıklamayı düzenle" : "Açıklama ekle"}</button>}
                        {editingDescription && <div className="calendar-description-form">
                          <textarea value={descriptionDraft} onChange={(event) => setDescriptionDraft(event.target.value)} maxLength={1000} placeholder="Çalışanın göreceği görev açıklamasını yazın…" autoFocus />
                          <div><small>{descriptionDraft.length}/1000</small><button type="button" onClick={() => setEditingDescriptionKey("")} disabled={descriptionSaving}>Vazgeç</button><button type="button" disabled={descriptionSaving} onClick={async () => { setDescriptionSaving(true); try { await onSaveDescription?.(task, descriptionDraft.trim()); setEditingDescriptionKey(""); } catch { /* Hata üst bildirimde gösterilir; düzenleme açık kalır. */ } finally { setDescriptionSaving(false); } }}>{descriptionSaving ? "Kaydediliyor…" : "Kaydet"}</button></div>
                        </div>}
                      </div>
                      <div className="calendar-task-actions">
                        {!employee && onEditTask && <button type="button" className="calendar-task-edit" aria-label={`${taskShortTitle(task)} işini düzenle`} onClick={() => setEditingTask(task)}><Edit3 size={12} /></button>}
                        {!employee && onDeleteTask && <button type="button" className="calendar-task-delete" aria-label={`${taskShortTitle(task)} işini sil`} disabled={deletingTaskKey === taskKey} onClick={async () => { if (!confirm(`${taskShortTitle(task)} işi takvimden silinsin mi?`)) return; setDeletingTaskKey(taskKey); try { await onDeleteTask(task); } catch { /* Üst bildirim hatayı açıklar. */ } finally { setDeletingTaskKey(""); } }}><Trash2 size={12} /></button>}
                        <button type="button" className="calendar-task-complete" onClick={() => toggleDone(task, weekDates[di])}>{done ? "Geri al" : "Tamamla"}</button>
                      </div>
                    </article>;
                  })}
                  {!sectionTasks.length && <small className="calendar-company-empty">Görev yok</small>}
                </section>
              );
              return <div className={`calendar-company ${companyProgressTone} ${open ? "open" : ""}`} key={`${company}-${weekDates[di]}`}>
                <button type="button" className="calendar-company-button" aria-expanded={open} onClick={() => setOpenCompanyByDate((current) => ({ ...current, [weekDates[di]]: open ? "" : company }))}>
                  <Building2 size={16} /><span><b>{company}</b><small>{pending.length} yapılmayan · {completed.length} yapılan</small></span><ChevronDown size={15} />
                </button>
                {open && <div className="calendar-company-tasks">{taskSection("Yapılmayanlar", pending, false)}{taskSection("Yapılanlar", completed, true)}</div>}
              </div>;
            })}
            {!companyGroups.length && <div className="empty-state"><p>{query ? "Eşleşen firma veya görev yok" : "Plan yok"}</p></div>}
          </div>;
        })}
      </div>
      {editingTask && onEditTask && <CalendarTaskEditModal task={editingTask} team={team} onClose={() => setEditingTask(null)} onSave={(updated) => onEditTask(editingTask, updated)} />}
    </>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function EmployeesPage() {
  const [selected, setSelected] = useState(0);
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Çalışan Yönetimi</h1>
          <p>
            Ekibinizi yönetin, performansı takip edin ve iş yükünü dengeleyin.
          </p>
        </div>
        <button
          className="primary"
          onClick={() => alert("Çalışan ekleme formu açıldı.")}
        >
          <Plus size={18} /> Çalışan Ekle
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Toplam Çalışan"
          value="5"
          note="Tüm zamanlar"
          icon={<Users />}
        />
        <Kpi
          label="Bugün Aktif"
          value="4"
          note="%80 aktiflik oranı"
          tone="green"
          icon={<CheckCircle2 />}
        />
        <Kpi
          label="İzinli"
          value="1"
          note="Bugün izinli"
          tone="amber"
          icon={<CalendarDays />}
        />
        <Kpi
          label="Geciken Görev"
          value="3"
          note="Aksiyon bekliyor"
          tone="red"
          icon={<AlertCircle />}
        />
      </div>
      <div className="employee-layout">
        <Panel
          title="Çalışanlar"
          action={
            <div className="search-mini">
              <Search size={15} /> Çalışan ara...
            </div>
          }
        >
          <div className="employee-table">
            <div className="table-head">
              <span>Çalışan</span>
              <span>Rol</span>
              <span>Departman</span>
              <span>Haftalık Tamamlama</span>
              <span>İş Yükü</span>
              <span>Durum</span>
            </div>
            {employees.map((e, i) => (
              <button
                key={e[0]}
                onClick={() => setSelected(i)}
                className={selected === i ? "selected" : ""}
              >
                <span>
                  <i className="avatar">
                    {String(e[0])
                      .split(" ")
                      .map((x) => x[0])
                      .join("")}
                  </i>
                  <b>{e[0]}</b>
                </span>
                <span>{e[1]}</span>
                <span>{e[2]}</span>
                <span>
                  <i className="line-progress">
                    <b style={{ width: `${e[3]}%` }} />
                  </i>
                  {e[3]}%
                </span>
                <span>
                  <Pill tone={e[4] === "Yüksek" ? "red" : "amber"}>{e[4]}</Pill>
                </span>
                <span>
                  <Pill tone={e[5] === "Aktif" ? "green" : "amber"}>
                    {e[5]}
                  </Pill>
                </span>
              </button>
            ))}
          </div>
        </Panel>
        <aside className="profile-card">
          <span className="avatar large">
            {String(employees[selected][0])
              .split(" ")
              .map((x) => x[0])
              .join("")}
          </span>
          <h2>{employees[selected][0]}</h2>
          <Pill tone="blue">{employees[selected][1]}</Pill>
          <hr />
          <h3>Görev ve Çalışma Bilgileri</h3>
          <dl>
            <dt>Departman</dt>
            <dd>{employees[selected][2]}</dd>
            <dt>Çalışma Saatleri</dt>
            <dd>09:00 – 18:00</dd>
            <dt>Performans</dt>
            <dd>{employees[selected][3]}%</dd>
            <dt>Açık Görev</dt>
            <dd>3 görev</dd>
          </dl>
          <div className="score">
            4.6 <span>★★★★★</span>
          </div>
            <button className="primary wide" onClick={() => alert(`${employees[selected][0]} için görev oluşturma ekranı açıldı.`)}>
            <Plus size={17} /> Görev Ata
          </button>
            <button className="secondary wide" onClick={() => alert(`${employees[selected][0]} profili düzenlemeye açıldı.`)}>Profili Düzenle</button>
        </aside>
      </div>
    </>
  );
}

function RolesPage({
  roles,
  setRoles,
  onSave,
  team,
}: {
  roles: RoleDefinition[];
  setRoles: React.Dispatch<React.SetStateAction<RoleDefinition[]>>;
  onSave: (roles: RoleDefinition[]) => Promise<void>;
  team: TeamMember[];
}) {
  const [role, setRole] = useState(roles[0]?.name || "Firma Sahibi");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const selected = roles.find((item) => item.name === role) || roles[0];
  const togglePermission = (module: string, action: string) => {
    if (!selected || selected.name === "Firma Sahibi") return;
    setRoles((items) => items.map((item) =>
      item.name === selected.name
        ? { ...item, permissions: { ...item.permissions, [module + action]: !item.permissions[module + action] } }
        : item,
    ));
  };
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Roller ve Yetkiler</h1>
          <p>Rolleri yönetin ve sayfa bazlı yetkileri düzenleyin.</p>
        </div>
        <button
          className="primary"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave(roles);
              setSaved(true);
              window.setTimeout(() => setSaved(false), 1800);
            } catch (error) {
              window.alert(`Roller kaydedilemedi: ${error instanceof Error ? error.message : "Firestore erişimini kontrol edin."}`);
            } finally {
              setSaving(false);
            }
          }}
        >
          <ShieldCheck size={18} /> {saving ? "Kaydediliyor…" : saved ? "Kaydedildi ✓" : "Değişiklikleri Kaydet"}
        </button>
      </div>
      <div className="roles-layout">
        <Panel title="Roller">
          <div className="role-list">
            {roles.map((item) => (
              <button
                className={role === item.name ? "active" : ""}
                onClick={() => setRole(item.name)}
                key={item.name}
              >
                <IconBox tone="blue">
                  <UserCog size={18} />
                </IconBox>
                <span>
                  <b>{item.name}</b>
                  <small>{item.name === "Firma Sahibi" ? "1 kullanıcı" : `${team.filter((member) => memberRoles(member).includes(item.name)).length} çalışan`}</small>
                </span>
              </button>
            ))}
            <button
              className="new-role"
              onClick={() => {
                const name = prompt("Yeni rolün adı nedir?");
                if (name?.trim()) {
                  setRoles((items) => [...items, { name: name.trim(), permissions: makePermissions([]) }]);
                  setRole(name.trim());
                }
              }}
            >
              <Plus size={16} /> Yeni Rol
            </button>
          </div>
        </Panel>
        <Panel title={`${role} Yetkileri`}>
          <div className="permission-table">
            <div className="permission-head">
              <span>Sayfalar / Modüller</span>
              {["Görüntüle", "Oluştur", "Düzenle", "Sil", "Onayla"].map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
            {permissionModules.map((m) => (
              <div className="permission-row" key={m}>
                <b>{m}</b>
                {permissionActions.map(
                  (p) => (
                    <button
                      aria-label={`${m} ${p}`}
                      key={p}
                      className={`toggle ${selected?.permissions[m + p] ? "on" : ""}`}
                      disabled={selected?.name === "Firma Sahibi"}
                      onClick={() => togglePermission(m, p)}
                    >
                      <i />
                    </button>
                  ),
                )}
              </div>
            ))}
          </div>
          {selected && !selected.system && (
            <button className="danger-button" onClick={() => {
              if (team.some((member) => memberRoles(member).includes(selected.name))) {
                window.alert("Bu role bağlı çalışan var. Önce çalışanların rolünü değiştirin.");
                return;
              }
              if (!confirm(`${selected.name} rolü silinsin mi?`)) return;
              setRoles((items) => items.filter((item) => item.name !== selected.name));
              setRole("Firma Sahibi");
            }}><Trash2 size={16} /> Rolü Sil</button>
          )}
        </Panel>
      </div>
    </>
  );
}

function DepartmentPage({ kind, onCreate, tasks, setTasks }: { kind: "video" | "software"; onCreate: (category: string) => void; tasks: Task[]; setTasks: React.Dispatch<React.SetStateAction<Task[]>> }) {
  const video = kind === "video";
  const title = video ? "Video Edit Yönetimi" : "Yazılım İşleri";
  const cols = video
    ? ["Brief", "Kurgu", "Revize", "Kontrol", "Teslim Edildi"]
    : ["Backlog", "Geliştirme", "Test", "Yayın Bekliyor", "Tamamlandı"];
  const cards = tasks.filter((task) => task.category === (video ? "Video Edit" : "Yazılım"));
  const columnFor = (task: Task) => task.status === "Tamamlandı" ? 4 : task.status === "Kontrol" ? 3 : task.status === "Devam Ediyor" ? 1 : 0;
  const advance = (task: Task) => setTasks((items) => items.map((item) => item.id === task.id ? {
    ...item,
    status: item.status === "Bekliyor" ? "Devam Ediyor" : item.status === "Devam Ediyor" ? "Kontrol" : item.status === "Kontrol" ? "Tamamlandı" : item.status,
    progress: item.status === "Bekliyor" ? 40 : item.status === "Devam Ediyor" ? 85 : item.status === "Kontrol" ? 100 : item.progress,
  } : item));
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{title}</h1>
          <p>
            {video
              ? "Tüm video süreçlerini aşama bazlı yönetin."
              : "Yazılım projelerinizi ve geliştirme süreçlerinizi yönetin."}
          </p>
        </div>
        <button
          className="primary"
          onClick={() => onCreate(video ? "Video Edit" : "Yazılım")}
        >
          <Plus size={18} /> Yeni {video ? "Proje" : "İş"}
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label={video ? "Aktif Projeler" : "Aktif Proje"}
          value={String(cards.filter((task) => task.status !== "Tamamlandı").length)}
          note="Devam ediyor"
          icon={video ? <Film /> : <FolderOpen />}
        />
        <Kpi
          label={video ? "Bugün Teslim" : "Açık Hata"}
          value={String(cards.filter((task) => task.status === "Tamamlandı").length)}
          note="Takipte"
          tone="green"
          icon={<CheckCircle2 />}
        />
        <Kpi
          label={video ? "Revize Bekleyen" : "Deploy (Bu Ay)"}
          value={String(cards.filter((task) => task.status === "Kontrol").length)}
          note="Bu ay"
          tone="amber"
          icon={<Zap />}
        />
        <Kpi
          label="Geciken"
          value={String(cards.filter((task) => task.priority === "Yüksek" && task.status !== "Tamamlandı").length)}
          note="Aksiyon bekliyor"
          tone="red"
          icon={<Clock3 />}
        />
      </div>
      <div className="department-board">
        {cols.map((c, i) => (
          <section key={c}>
            <header>
              <h3>{c}</h3>
              <span>{cards.filter((task) => columnFor(task) === i).length}</span>
            </header>
            {cards
              .filter((task) => columnFor(task) === i)
              .map((task, ci) => (
                <article key={task.id}>
                  {video ? (
                    <div className={`video-thumb thumb-${(i + ci) % 4}`}>
                      <Film />
                    </div>
                  ) : (
                    <Pill tone={ci % 2 ? "red" : "blue"}>
                      {ci % 2 ? "Hata" : "Özellik"}
                    </Pill>
                  )}
                  <h4>{task.title}</h4>
                  <p>
                    Sorumlu: {task.owner}
                  </p>
                  <small>
                    <CalendarDays size={13} /> {task.due}
                  </small>
                  <div className="progress">
                    <i style={{ width: `${task.progress}%` }} />
                  </div>
                  {task.status !== "Tamamlandı" && <button className="task-action" onClick={() => advance(task)}>Sonraki Aşama</button>}
                </article>
              ))}
            {cards.length === 0 && <div className="empty-state"><p>Henüz kayıt yok.</p></div>}
          </section>
        ))}
      </div>
    </>
  );
}

type VideoStage =
  "Yeni İş" | "Dosya Bekliyor" | "Kurguda" | "Kontrol" | "Teslim";
type VideoProject = {
  id: number;
  title: string;
  client: string;
  stage: VideoStage;
  due: string;
  format: string;
  duration: string;
  assets: number;
  comments: number;
  progress: number;
};

function VideoEditorWorkspace({
  tasks,
  setTasks,
  person,
  onOpenFiles,
}: {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  person: string;
  onOpenFiles: () => void;
}) {
  const stages: VideoStage[] = [
    "Yeni İş",
    "Dosya Bekliyor",
    "Kurguda",
    "Kontrol",
    "Teslim",
  ];
  /* Eski prototip video kayıtları kaldırıldı.
    {
      id: 1,
      title: "Yeni Menü Reels",
      client: "Kahve Keyfi",
      stage: "Kurguda",
      due: "Bugün 17:00",
      format: "9:16 · Reels",
      duration: "00:30",
      assets: 18,
      comments: 2,
      progress: 64,
    },
    {
      id: 2,
      title: "Koltuk Koleksiyonu",
      client: "Nova Mobilya",
      stage: "Yeni İş",
      due: "Yarın 12:00",
      format: "9:16 · Reels",
      duration: "00:45",
      assets: 26,
      comments: 1,
      progress: 10,
    },
    {
      id: 3,
      title: "Meta Reklam V2",
      client: "Kahve Keyfi",
      stage: "Kontrol",
      due: "Bugün 15:30",
      format: "1:1 · Reklam",
      duration: "00:20",
      assets: 12,
      comments: 4,
      progress: 90,
    },
    {
      id: 4,
      title: "Mağaza Tanıtımı",
      client: "Nova Mobilya",
      stage: "Dosya Bekliyor",
      due: "Cuma 16:00",
      format: "16:9 · YouTube",
      duration: "01:15",
      assets: 7,
      comments: task.comments?.length || 0,
      progress: 20,
    },
    {
      id: 5,
      title: "Hafta Sonu Story",
      client: "Kahve Keyfi",
      stage: "Teslim",
      due: "Teslim edildi",
      format: "9:16 · Story",
      duration: "00:15",
      assets: 9,
      comments: 0,
      progress: 100,
    },
  ] */
  const projects = tasks
    .filter((task) => task.owner === person && task.category === "Video Edit")
    .map<VideoProject>((task) => ({
      id: task.id,
      title: task.title,
      client: task.title.includes(" · ") ? task.title.split(" · ")[0] : "Genel",
      stage: task.status === "Tamamlandı" ? "Teslim" : task.status === "Kontrol" ? "Kontrol" : task.status === "Devam Ediyor" ? "Kurguda" : "Yeni İş",
      due: task.due,
      format: "Belirtilmedi",
      duration: "—",
      assets: 0,
      comments: 0,
      progress: task.progress,
    }));
  const [selectedId, setSelectedId] = useState(0);
  const [note, setNote] = useState("");
  const [previewNotice, setPreviewNotice] = useState(false);
  const selected = projects.find((x) => x.id === selectedId) || projects[0];
  const selectedTask = selected ? tasks.find((task) => task.id === selected.id) : undefined;
  const advance = (project: VideoProject) => {
    const index = stages.indexOf(project.stage);
    const next = stages[Math.min(stages.length - 1, index + 1)];
    const taskStatus: TaskStatus = next === "Teslim" ? "Tamamlandı" : next === "Kontrol" ? "Kontrol" : next === "Kurguda" ? "Devam Ediyor" : "Bekliyor";
    setTasks((items) => items.map((task) => task.id === project.id ? { ...task, status: taskStatus, progress: [10, 20, 65, 90, 100][stages.indexOf(next)] } : task));
  };
  if (!selected) {
    return (
      <>
        <div className="page-title"><div><h1>Video Edit Çalışma Alanım</h1><p>Sana atanan video işleri burada görünecek.</p></div></div>
        <div className="kpi-grid">
          <Kpi label="Bana Atanan" value="0" note="Aktif video işi" icon={<Film />} />
          <Kpi label="Kurguda" value="0" note="Devam eden" tone="blue" icon={<Play />} />
          <Kpi label="Kontrol" value="0" note="Onay bekleyen" tone="amber" icon={<Eye />} />
          <Kpi label="Teslim" value="0" note="Tamamlanan" tone="green" icon={<CheckCircle2 />} />
        </div>
        <Panel title="Video İşleri"><div className="empty-state"><p>Henüz sana atanmış video işi yok.</p></div></Panel>
      </>
    );
  }
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Video Edit Çalışma Alanım</h1>
          <p>
            Brief, ham dosya, kurgu, revize ve teslim sürecini tek ekrandan
            yürüt.
          </p>
        </div>
        <div className="editor-today">
          <Clock3 />
          <span>
            <b>Bugün 2 teslim</b>
            <small>Öncelikli işleri yukarı aldık</small>
          </span>
        </div>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Bana Atanan"
          value={String(projects.filter((x) => x.stage !== "Teslim").length)}
          note="Aktif video işi"
          icon={<Film />}
        />
        <Kpi
          label="Kurguda"
          value={String(projects.filter((x) => x.stage === "Kurguda").length)}
          note="Şu an çalışılan"
          tone="violet"
          icon={<Activity />}
        />
        <Kpi
          label="Kontrol Bekleyen"
          value={String(projects.filter((x) => x.stage === "Kontrol").length)}
          note="Yönetici / müşteri"
          tone="amber"
          icon={<Eye />}
        />
        <Kpi
          label="Teslim Edilen"
          value={String(projects.filter((x) => x.stage === "Teslim").length)}
          note="Bu hafta"
          tone="green"
          icon={<CheckCircle2 />}
        />
      </div>
      <div className="video-workspace">
        <div className="video-pipeline">
          {stages.map((stage) => (
            <section key={stage}>
              <header>
                <span>
                  <i className={`stage-dot stage-${stages.indexOf(stage)}`} />
                  {stage}
                </span>
                <b>{projects.filter((x) => x.stage === stage).length}</b>
              </header>
              {projects
                .filter((x) => x.stage === stage)
                .map((project) => (
                  <article
                    key={project.id}
                    className={selectedId === project.id ? "selected" : ""}
                    onClick={() => setSelectedId(project.id)}
                  >
                    <div className={`editor-thumb thumb-${project.id % 4}`}>
                      <Film />
                      <span>{project.duration}</span>
                    </div>
                    <h3>{project.title}</h3>
                    <p>{project.client}</p>
                    <div className="project-meta">
                      <span>
                        <CalendarDays />
                        {project.due}
                      </span>
                      <span>{project.format}</span>
                    </div>
                    <div className="progress">
                      <i style={{ width: `${project.progress}%` }} />
                    </div>
                    <footer>
                      <span>
                        <FolderOpen /> {project.assets} dosya
                      </span>
                      <span>
                        <FileText /> {project.comments} yorum
                      </span>
                    </footer>
                    {stage !== "Teslim" && (
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          advance(project);
                        }}
                      >
                        {stage === "Yeni İş"
                          ? "İşi Kabul Et"
                          : stage === "Dosya Bekliyor"
                            ? "Dosyalar Geldi"
                            : stage === "Kurguda"
                              ? "Kontrole Gönder"
                              : "Teslim Et"}
                      </button>
                    )}
                  </article>
                ))}
            </section>
          ))}
        </div>
        <aside className="editor-detail">
          <header>
            <span className="company-avatar">
              <Film />
            </span>
            <div>
              <h2>{selected.title}</h2>
              <p>
                {selected.client} · {selected.format}
              </p>
            </div>
            <Pill tone="violet">{selected.stage}</Pill>
          </header>
          <section>
            <h3>İş Özeti</h3>
            <p>
              Marka diline uygun, ilk 3 saniyesi güçlü ve altyazılı kurgu
              hazırlanacak. Müzik ritmine göre hızlı geçiş kullanılacak.
            </p>
            <div className="brief-checks">
              <span>✓ Logo paketi hazır</span>
              <span>✓ Marka renkleri hazır</span>
              <span>
                {selected.assets >= 10 ? "✓" : "!"} Ham görüntüler:{" "}
                {selected.assets}
              </span>
              <span>✓ Çıkış: 1080×1920</span>
            </div>
          </section>
          <section>
            <h3>Hızlı Dosyalar</h3>
            <button
              className="file-shortcut"
              onClick={onOpenFiles}
            >
              <FolderOpen />
              <span>
                <b>Ham Görüntüler</b>
                <small>{selected.assets} dosya · 4.8 GB</small>
              </span>
              <ChevronDown />
            </button>
            <button
              className="file-shortcut"
              onClick={() => setPreviewNotice(true)}
            >
              <Film />
              <span>
                <b>Son Kurgu</b>
                <small>v{selected.comments + 1} · 184 MB</small>
              </span>
              <Eye />
            </button>
            {previewNotice && <div className="auth-notice">Bu işe henüz önizleme dosyası yüklenmemiş. Dosyalar bölümünden kurgu yükleyebilirsin.</div>}
          </section>
          <section>
            <h3>Son Yorumlar</h3>
            <div className="editor-comments">
              {(selectedTask?.comments || []).map((comment, index) => <div key={`${comment.createdAt}-${index}`}>
                <span className="avatar small">{comment.author.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span>
                <p><b>{comment.author}</b><small>{comment.message}</small></p>
              </div>)}
              {!selectedTask?.comments?.length && <div className="empty-state"><p>Henüz yorum yok.</p></div>}
            </div>
            <div className="comment-input">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Yorum veya çalışma notu yaz…"
              />
              <button onClick={() => {
                if (!note.trim() || !selectedTask) return;
                setTasks((items) => items.map((task) => task.id === selectedTask.id ? { ...task, comments: [...(task.comments || []), { author: person, message: note.trim(), createdAt: new Date().toLocaleString("tr-TR") }] } : task));
                setNote("");
              }} disabled={!note.trim()}>
                Ekle
              </button>
            </div>
          </section>
          <button
            className="primary wide"
            onClick={() => advance(selected)}
            disabled={selected.stage === "Teslim"}
          >
            {selected.stage === "Kontrol"
              ? "Teslim Edildi İşaretle"
              : "Bir Sonraki Aşamaya Geç"}
          </button>
        </aside>
      </div>
    </>
  );
}

type ProjectFile = {
  id: number;
  name: string;
  project: string;
  type: string;
  size: string;
  updated: string;
  url?: string;
};
function EmployeeFilesPage() {
  const [project, setProject] = useState("Tümü");
  const [query, setQuery] = useState("");
  const [files, setFiles] = useState<ProjectFile[]>([
    {
      id: 1,
      name: "kahve-keyfi-ham-cekim.zip",
      project: "Kahve Keyfi",
      type: "Ham Dosya",
      size: "4.8 GB",
      updated: "Bugün 13:42",
    },
    {
      id: 2,
      name: "menu-reels-v3.mp4",
      project: "Kahve Keyfi",
      type: "Kurgu",
      size: "184 MB",
      updated: "Bugün 14:18",
    },
    {
      id: 3,
      name: "nova-logo-paketi.zip",
      project: "Nova Mobilya",
      type: "Marka",
      size: "24 MB",
      updated: "Dün 17:05",
    },
    {
      id: 4,
      name: "koltuk-reels-brief.pdf",
      project: "Nova Mobilya",
      type: "Brief",
      size: "2.1 MB",
      updated: "Dün 16:20",
    },
  ].filter(() => false));
  const visible = files.filter(
    (file) =>
      (project === "Tümü" || file.project === project) &&
      `${file.name} ${file.type}`.toLowerCase().includes(query.toLowerCase()),
  );
  const upload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    setFiles((items) => [
      {
        id: Date.now(),
        name: chosen.name,
        project: project === "Tümü" ? "Genel" : project,
        type: "Yeni Dosya",
        size: `${Math.max(1, Math.round(chosen.size / 1024 / 1024))} MB`,
        updated: "Şimdi",
        url: URL.createObjectURL(chosen),
      },
      ...items,
    ]);
  };
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Proje Dosyalarım</h1>
          <p>
            Yalnızca sana atanan projelerin brief, ham görüntü, kurgu ve teslim
            dosyaları.
          </p>
        </div>
        <label className="primary file-upload">
          <Upload /> Dosya Yükle
          <input type="file" onChange={upload} />
        </label>
      </div>
      <div className="file-project-tabs">
        {["Tümü", ...Array.from(new Set(files.map((file) => file.project)))].map((name) => (
          <button
            key={name}
            className={project === name ? "active" : ""}
            onClick={() => setProject(name)}
          >
            {name}
            <span>
              {name === "Tümü"
                ? files.length
                : files.filter((x) => x.project === name).length}
            </span>
          </button>
        ))}
      </div>
      <div className="client-toolbar">
        <label>
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Dosya veya tür ara…"
          />
        </label>
        <Pill tone="blue">{visible.length} dosya</Pill>
      </div>
      <div className="files-layout">
        <Panel title="Klasörler">
          <div className="folder-grid">
            {[
              ["Ham Görüntüler", "4.8 GB", Camera],
              ["Brief & Marka", "28 MB", FileText],
              ["Kurgular", "420 MB", Film],
              ["Teslimler", "312 MB", CheckCircle2],
            ].map(([name, size, Icon]) => {
              const FolderIcon = Icon as typeof Camera;
              return (
                <button
                  key={String(name)}
                  onClick={() => setQuery(String(name).split(" ")[0])}
                >
                  <IconBox
                    tone={
                      String(name).includes("Teslim")
                        ? "green"
                        : String(name).includes("Kurgu")
                          ? "violet"
                          : "blue"
                    }
                  >
                    <FolderIcon />
                  </IconBox>
                  <span>
                    <b>{String(name)}</b>
                    <small>{String(size)}</small>
                  </span>
                  <ChevronDown />
                </button>
              );
            })}
          </div>
        </Panel>
        <Panel title="Son Dosyalar">
          <div className="project-files">
            <div className="file-head">
              <span>Dosya</span>
              <span>Proje</span>
              <span>Tür</span>
              <span>Boyut</span>
              <span>Güncelleme</span>
              <span>İşlem</span>
            </div>
            {visible.map((file) => (
              <div key={file.id}>
                <span>
                  <i className="file-type">
                    {file.name.split(".").at(-1)?.toUpperCase()}
                  </i>
                  <b>{file.name}</b>
                </span>
                <span>{file.project}</span>
                <Pill
                  tone={
                    file.type === "Kurgu"
                      ? "violet"
                      : file.type === "Brief"
                        ? "amber"
                        : "blue"
                  }
                >
                  {file.type}
                </Pill>
                <span>{file.size}</span>
                <span>{file.updated}</span>
                <span className="row-actions">
                  <button
                    title="Önizle"
                    disabled={!file.url}
                    onClick={() => file.url && window.open(file.url, "_blank", "noopener,noreferrer")}
                  >
                    <Eye />
                  </button>
                  <button
                    title="İndir"
                    disabled={!file.url}
                    onClick={() => {
                      if (!file.url) return;
                      const link = document.createElement("a");
                      link.href = file.url;
                      link.download = file.name;
                      link.click();
                    }}
                  >
                    <Upload />
                  </button>
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

function EmployeeWeeklyPlan({
  tasks,
  setTasks,
  person,
}: {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  person: string;
}) {
  const week = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"];
  const mine = tasks.filter((task) => task.owner === person);
  const assignedDay = (task: Task, index: number) =>
    week.find((day) => task.due.includes(day)) || week[index % week.length];
  const advance = (task: Task) =>
    setTasks((items) =>
      items.map((item) =>
        item.id === task.id
          ? {
              ...item,
              status:
                item.status === "Bekliyor"
                  ? "Devam Ediyor"
                  : item.status === "Devam Ediyor"
                    ? "Kontrol"
                    : "Tamamlandı",
              progress:
                item.status === "Bekliyor"
                  ? 45
                  : item.status === "Devam Ediyor"
                    ? 85
                    : 100,
            }
          : item,
      ),
    );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Bu Haftaki Planım</h1>
          <p>Sadece sana atanan işler; bugün yapman gerekenler en üstte.</p>
        </div>
        <Pill tone="blue">
          {person} · {mine.length} iş
        </Pill>
      </div>
      <div className="personal-week-summary">
        <div>
          <small>Bu hafta</small>
          <b>{mine.length} görev</b>
        </div>
        <div>
          <small>Tamamlanan</small>
          <b>{mine.filter((x) => x.status === "Tamamlandı").length}</b>
        </div>
        <div>
          <small>Devam eden</small>
          <b>{mine.filter((x) => x.status === "Devam Ediyor").length}</b>
        </div>
        <div>
          <small>Kontrol bekleyen</small>
          <b>{mine.filter((x) => x.status === "Kontrol").length}</b>
        </div>
        <i>
          <b
            style={{
              width: `${mine.length ? Math.round((mine.filter((x) => x.status === "Tamamlandı").length / mine.length) * 100) : 0}%`,
            }}
          />
        </i>
      </div>
      <div className="personal-week">
        {week.map((day, dayIndex) => {
          const dayTasks = mine.filter(
            (task, index) => assignedDay(task, index) === day,
          );
          return (
            <section key={day} className={dayIndex === 0 ? "today" : ""}>
              <header>
                <span>
                  <b>{day}</b>
                  <small>{10 + dayIndex} Ağustos</small>
                </span>
                <Pill tone={dayIndex === 0 ? "blue" : "gray"}>
                  {dayTasks.length} iş
                </Pill>
              </header>
              {dayTasks.length === 0 ? (
                <div className="free-day">
                  <CheckCircle2 />
                  <span>
                    <b>Planlanmış iş yok</b>
                    <small>Bu günü yeni işler için kullanabilirsin.</small>
                  </span>
                </div>
              ) : (
                dayTasks.map((task, taskIndex) => (
                  <article key={task.id}>
                    <time>
                      {["09:30", "11:00", "14:00", "16:00"][taskIndex % 4]}
                    </time>
                    <div>
                      <span>
                        <Pill
                          tone={task.priority === "Yüksek" ? "red" : "blue"}
                        >
                          {task.category}
                        </Pill>
                        <small>{task.due}</small>
                      </span>
                      <h3>{task.title}</h3>
                      <div className="progress">
                        <i style={{ width: `${task.progress}%` }} />
                      </div>
                      <footer>
                        <span className="avatar small">
                          {person
                            .split(" ")
                            .map((x) => x[0])
                            .join("")}
                        </span>
                        <Pill
                          tone={
                            task.status === "Tamamlandı"
                              ? "green"
                              : task.status === "Kontrol"
                                ? "amber"
                                : "gray"
                          }
                        >
                          {task.status}
                        </Pill>
                        {task.status !== "Tamamlandı" && (
                          <button onClick={() => advance(task)}>
                            {task.status === "Bekliyor"
                              ? "İşe Başla"
                              : task.status === "Devam Ediyor"
                                ? "Kontrole Gönder"
                                : "Tamamla"}
                          </button>
                        )}
                      </footer>
                    </div>
                  </article>
                ))
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function CallRecordModal({ salesPeople, onClose, onSave }: { salesPeople: string[]; onClose: () => void; onSave: (record: CallRecord) => void }) {
  const [company, setCompany] = useState("");
  const [employee, setEmployee] = useState(salesPeople[0] || "Atanmadı");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<CallRecord["result"]>("Aranmadı");
  const [nextCall, setNextCall] = useState("");
  const [note, setNote] = useState("");
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <form className="modal" onSubmit={(event) => { event.preventDefault(); onSave({ id: Date.now(), company: company.trim(), employee, phone: phone.trim(), result, nextCall, note: note.trim() }); onClose(); }}>
      <header><div><h2>Yeni Arama Kaydı</h2><p>Firma ve görüşme bilgilerini kaydedin.</p></div><button type="button" onClick={onClose}><X size={18} /></button></header>
      <div className="form-grid">
        <label>Firma adı<input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Örn. ABC İnşaat" /></label>
        <label>Telefon<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05xx xxx xx xx" /></label>
        <label>Satış personeli<select value={employee} onChange={(e) => setEmployee(e.target.value)}>{salesPeople.length ? salesPeople.map((name) => <option key={name}>{name}</option>) : <option>Atanmadı</option>}</select></label>
        <label>Arama sonucu<select value={result} onChange={(e) => setResult(e.target.value as CallRecord["result"])}>{["Aranmadı", "Arandı", "Ulaşılamadı", "Geri Ara", "Teklif"].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Sonraki arama<input type="datetime-local" value={nextCall} onChange={(e) => setNextCall(e.target.value)} /></label>
        <label className="full">Not<textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Görüşme notu..." /></label>
      </div>
      <footer><button type="button" className="secondary" onClick={onClose}>Vazgeç</button><button className="primary" type="submit">Aramayı Kaydet</button></footer>
    </form>
  </div>;
}

function CallsPage({ salesPeople, calls, setCalls }: { salesPeople: string[]; calls: CallRecord[]; setCalls: React.Dispatch<React.SetStateAction<CallRecord[]>> }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const visible = calls.filter((item) => `${item.company} ${item.employee} ${item.phone}`.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")));
  const reached = calls.filter((item) => item.result !== "Ulaşılamadı" && item.result !== "Aranmadı").length;
  const positive = calls.filter((item) => item.result === "Teklif").length;
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Telefon Aramaları</h1>
          <p>
            Potansiyel müşterileri arayın, görüşmeleri kaydedin ve sonuçları
            takip edin.
          </p>
        </div>
        <button
          className="primary"
          onClick={() => setOpen(true)}
        >
          <Plus size={18} /> Yeni Arama Kaydı
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Bugünkü Hedef"
          value={String(calls.length)}
          note="Toplam kayıt"
          icon={<Target />}
        />
        <Kpi
          label="Aranan"
          value={String(calls.filter((item) => item.result !== "Aranmadı").length)}
          note="Aranan firmalar"
          icon={<Phone />}
        />
        <Kpi
          label="Ulaşılan"
          value={String(reached)}
          note="Ulaşılan firma"
          tone="green"
          icon={<Users />}
        />
        <Kpi
          label="Olumlu"
          value={String(positive)}
          note="Olumlu görüşme"
          tone="green"
          icon={<CheckCircle2 />}
        />
      </div>
      <div className="call-layout">
        <Panel
          title="Arama Listesi"
          action={
            <label className="search-mini"><Search size={15} /><input aria-label="Arama kayıtlarında ara" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Müşteri ara..." /></label>
          }
        >
          <div className="call-table">
            <div className="call-head">
              <span>Müşteri</span>
              <span>Çalışan</span>
              <span>Sonuç</span>
              <span>Sonraki Arama</span>
              <span>Not</span>
            </div>
            {visible.length === 0 ? <div className="empty-state"><p>Henüz arama kaydı yok.</p></div> : visible.map((c) => (
              <div key={c.id}>
                <b>{c.company}<small>{c.phone}</small></b>
                <span>{c.employee}</span>
                <Pill
                  tone={
                    c.result === "Arandı" || c.result === "Teklif"
                      ? "green"
                      : c.result === "Ulaşılamadı"
                        ? "red"
                        : "amber"
                  }
                >
                  {c.result}
                </Pill>
                <span>{c.nextCall ? new Date(c.nextCall).toLocaleString("tr-TR") : "—"}</span>
                <small>{c.note || "Not yok"} <button aria-label={`${c.company} kaydını sil`} onClick={() => setCalls((items) => items.filter((item) => item.id !== c.id))}><Trash2 size={14} /></button></small>
              </div>
            ))}
          </div>
        </Panel>
        <div className="side-stack">
          <Panel title="Dönüşüm Hunisi">
            <div className="funnel">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="funnel-labels">
              <span>Kayıt {calls.length}</span>
              <span>Aranan {calls.filter((item) => item.result !== "Aranmadı").length}</span>
              <span>Ulaşılan {reached}</span>
              <span>Teklif {positive}</span>
            </div>
          </Panel>
          <Panel title="Çalışan Performansı">
            <div className="perform-list">
              {salesPeople.map((name) => {
                const assigned = calls.filter((item) => item.employee === name);
                const rate = assigned.length ? Math.round(assigned.filter((item) => item.result !== "Aranmadı").length / assigned.length * 100) : 0;
                return <div key={name}>
                  <b>{name}</b>
                  <i>
                    <span style={{ width: `${rate}%` }} />
                  </i>
                  <small>%{rate}</small>
                </div>;
              })}
            </div>
          </Panel>
        </div>
      </div>
      {open && <CallRecordModal salesPeople={salesPeople} onClose={() => setOpen(false)} onSave={(record) => setCalls((items) => [record, ...items])} />}
    </>
  );
}

function downloadCsvFile(filename: string, rows: string[][]) {
  const content = rows
    .map((row) =>
      row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","),
    )
    .join("\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + content], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function AdsPage() {
  const [tab, setTab] = useState("Google Ads");
  return (
    <>
      <div className="page-title">
        <div>
          <h1>SEO & Reklam Yönetimi</h1>
          <p>SEO, Google Ads ve Meta Ads performansını tek ekrandan yönetin.</p>
        </div>
        <button
          className="secondary"
          onClick={() =>
            downloadCsvFile("reklam-raporu.csv", [
              ["Kanal", "Harcama", "Dönüşüm"],
              [tab, "0", "0"],
            ])
          }
        >
          Dışa Aktar
        </button>
      </div>
      <div className="tabs">
        {["SEO", "Google Ads", "Meta Ads"].map((name) => (
          <button
            key={name}
            className={tab === name ? "active" : ""}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Toplam Harcama"
          value="₺0"
          note="Henüz harcama yok"
          icon={<Wallet />}
        />
        <Kpi
          label="Dönüşümler"
          value="0"
          note="Henüz dönüşüm yok"
          tone="green"
          icon={<Users />}
        />
        <Kpi
          label="Lead Başına Maliyet"
          value="₺0"
          note="Henüz veri yok"
          tone="violet"
          icon={<Target />}
        />
        <Kpi
          label="ROAS"
          value="0"
          note="Henüz veri yok"
          tone="amber"
          icon={<TrendingUp />}
        />
      </div>
      <div className="ads-grid">
        <Panel title="Harcama & Dönüşümler">
          <MiniBars />
        </Panel>
        <Panel title="Kanal Karşılaştırması">
          <div className="channel-bars">
            {([] as Array<[string, number]>).map((x) => (
              <div key={String(x[0])}>
                <span>{x[0]}</span>
                <i>
                  <b style={{ width: `${x[1]}%` }} />
                </i>
                <small>{x[1]}K</small>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Kampanyalar">
        <div className="campaign-table">
          <div>
            <b>Kampanya</b>
            <b>Platform</b>
            <b>Sorumlu</b>
            <b>Bütçe</b>
            <b>Harcama</b>
            <b>Leads</b>
            <b>ROAS</b>
            <b>Durum</b>
          </div>
          {[
            [
              "Arama Ağı – Genel",
              "Google",
              "Ahmet Yılmaz",
              "15.000",
              "12.845",
              "198",
              "4,81",
            ],
            [
              "Performance Max – Satış",
              "Google",
              "Zeynep Kaya",
              "20.000",
              "18.763",
              "214",
              "4,12",
            ],
            [
              "YouTube Marka Bilinirliği",
              "YouTube",
              "Mehmet Demir",
              "5.000",
              "4.218",
              "23",
              "2,15",
            ],
            [
              "Remarketing",
              "Meta",
              "Elif Aksoy",
              "3.000",
              "2.145",
              "18",
              "1,92",
            ],
          ].filter(() => false).map((r) => (
            <div key={r[0]}>
              {r.map((x) => (
                <span key={x}>{x}</span>
              ))}
              <Pill tone="green">Aktif</Pill>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}

function FinanceTransactionModal({ item, onClose, onSave }: { item?: FinanceTransaction; onClose: () => void; onSave: (item: FinanceTransaction) => void }) {
  const [title, setTitle] = useState(item?.title || "");
  const [type, setType] = useState<FinanceTransaction["type"]>(item?.type || "Gelir");
  const [amount, setAmount] = useState(item ? String(item.amount) : "");
  const [date, setDate] = useState(item?.date || localDateKey());
  const [status, setStatus] = useState<FinanceTransaction["status"]>(item?.status || "Ödendi");
  const [note, setNote] = useState(item?.note || "");
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <form className="modal" onSubmit={(event) => { event.preventDefault(); const numericAmount = Number(amount); if (!numericAmount || numericAmount <= 0) return; onSave({ id: item?.id || Date.now(), title: title.trim(), type, amount: numericAmount, date, status, note: note.trim() }); onClose(); }}>
      <header><div><h2>{item ? "İşlemi Düzenle" : "Yeni Gelir / Gider"}</h2><p>Nakit hareketini ve ödeme durumunu kaydedin.</p></div><button type="button" onClick={onClose}><X size={18} /></button></header>
      <div className="form-grid">
        <label className="full">İşlem açıklaması<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn. Ağustos hizmet ödemesi" /></label>
        <label>İşlem türü<select value={type} onChange={(e) => setType(e.target.value as FinanceTransaction["type"])}><option>Gelir</option><option>Gider</option></select></label>
        <label>Tutar (₺)<input required min="0.01" step="0.01" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>Tarih<input required type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>Durum<select value={status} onChange={(e) => setStatus(e.target.value as FinanceTransaction["status"])}><option>Ödendi</option><option>Bekliyor</option></select></label>
        <label className="full">Not<textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="İsteğe bağlı not..." /></label>
      </div>
      <footer><button type="button" className="secondary" onClick={onClose}>Vazgeç</button><button className="primary" type="submit">{item ? "Değişiklikleri Kaydet" : "İşlemi Kaydet"}</button></footer>
    </form>
  </div>;
}

function FinancePage({ transactions, setTransactions }: { transactions: FinanceTransaction[]; setTransactions: React.Dispatch<React.SetStateAction<FinanceTransaction[]>> }) {
  const [modal, setModal] = useState<"new" | FinanceTransaction | null>(null);
  const paidIncome = transactions.filter((item) => item.type === "Gelir" && item.status === "Ödendi").reduce((sum, item) => sum + item.amount, 0);
  const paidExpense = transactions.filter((item) => item.type === "Gider" && item.status === "Ödendi").reduce((sum, item) => sum + item.amount, 0);
  const expectedIncome = transactions.filter((item) => item.type === "Gelir" && item.status === "Bekliyor").reduce((sum, item) => sum + item.amount, 0);
  const upcomingExpense = transactions.filter((item) => item.type === "Gider" && item.status === "Bekliyor").reduce((sum, item) => sum + item.amount, 0);
  const balance = paidIncome - paidExpense;
  const projected = balance + expectedIncome - upcomingExpense;
  const cashFlow = [...transactions]
    .filter((item) => item.status === "Ödendi" && /^\d{4}-\d{2}-\d{2}$/.test(item.date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .reduce<Array<{ date: string; income: number; expense: number; balance: number }>>((rows, item) => {
      const last = rows.at(-1);
      if (last?.date === item.date) {
        if (item.type === "Gelir") last.income += item.amount;
        else last.expense += item.amount;
        last.balance = last.income - last.expense + (rows.at(-2)?.balance || 0);
        return rows;
      }
      const income = item.type === "Gelir" ? item.amount : 0;
      const expense = item.type === "Gider" ? item.amount : 0;
      return [...rows, { date: item.date, income, expense, balance: (last?.balance || 0) + income - expense }];
    }, []);
  const chartRows = cashFlow.slice(-12);
  const chartValues = chartRows.flatMap((row) => [row.balance, row.income, -row.expense, 0]);
  const chartMin = Math.min(...chartValues, 0);
  const chartMax = Math.max(...chartValues, 1);
  const chartY = (value: number) => 195 - ((value - chartMin) / Math.max(1, chartMax - chartMin)) * 170;
  const chartX = (index: number) => chartRows.length === 1 ? 350 : (index / (chartRows.length - 1)) * 700;
  const chartPoints = (value: (row: (typeof chartRows)[number]) => number) => chartRows
    .map((row, index) => `${chartX(index)},${chartY(value(row))}`)
    .join(" ");
  const saveTransaction = (item: FinanceTransaction) => setTransactions((items) =>
    items.some((existing) => existing.id === item.id)
      ? items.map((existing) => existing.id === item.id ? item : existing)
      : [item, ...items],
  );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Gelir / Gider</h1>
          <p>Nakit akışınızı, tahsilatları ve yaklaşan ödemeleri izleyin.</p>
        </div>
        <button
          className="primary"
          onClick={() => setModal("new")}
        >
          <Plus size={18} /> Yeni İşlem
        </button>
      </div>
      <div className="kpi-grid finance-kpi-grid">
        <Kpi
          label="Banka + Kasa"
          value={tl(balance)}
          note="Güncel bakiye"
          icon={<CircleDollarSign />}
        />
        <Kpi
          label="Toplam Gelir"
          value={tl(paidIncome)}
          note={`${transactions.filter((item) => item.type === "Gelir" && item.status === "Ödendi").length} ödenmiş gelir`}
          tone="green"
          icon={<TrendingUp />}
        />
        <Kpi
          label="Toplam Gider"
          value={tl(paidExpense)}
          note={`${transactions.filter((item) => item.type === "Gider" && item.status === "Ödendi").length} ödenmiş gider`}
          tone="red"
          icon={<Wallet />}
        />
        <Kpi
          label="Net Kâr"
          value={tl(balance)}
          note={balance >= 0 ? "Gelir - gider sonucu" : "Net zarar"}
          tone={balance >= 0 ? "green" : "red"}
          icon={<BadgeDollarSign />}
        />
        <Kpi
          label="Beklenen Tahsilat"
          value={tl(expectedIncome)}
          note={`${transactions.filter((item) => item.type === "Gelir" && item.status === "Bekliyor").length} bekleyen tahsilat`}
          tone="green"
          icon={<TrendingUp />}
        />
        <Kpi
          label="Yaklaşan Ödemeler"
          value={tl(upcomingExpense)}
          note={`${transactions.filter((item) => item.type === "Gider" && item.status === "Bekliyor").length} bekleyen ödeme`}
          tone="amber"
          icon={<Clock3 />}
        />
        <Kpi
          label="Tahmini Bakiye"
          value={tl(projected)}
          note="Gelecek 30 gün"
          icon={<Wallet />}
        />
      </div>
      <div className="finance-grid">
        <Panel title="Nakit Akış Grafiği">
          <div className="line-chart cash-flow-chart">
            {chartRows.length === 0 ? <div className="empty-state"><p>Grafik için ödenmiş ve tarihli işlem ekleyin.</p></div> : <>
            <div className="cash-flow-scale"><span>{tl(chartMax)}</span><span>{tl(chartMin)}</span></div>
            <svg className="cash-flow-svg" viewBox="0 0 700 220" preserveAspectRatio="none" role="img" aria-label="Tarihe göre bakiye, gelir ve gider grafiği">
              <line x1="0" y1={chartY(0)} x2="700" y2={chartY(0)} stroke="#aab5c5" strokeDasharray="8 7" />
              <polyline points={chartPoints((row) => row.balance)} fill="none" stroke="#1d6ff2" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
              <polyline points={chartPoints((row) => row.income)} fill="none" stroke="#1fa85b" strokeWidth="3" strokeLinejoin="round" />
              <polyline points={chartPoints((row) => -row.expense)} fill="none" stroke="#ef4444" strokeWidth="3" strokeLinejoin="round" />
              {chartRows.map((row, index) => <g key={row.date}>
                <circle cx={chartX(index)} cy={chartY(row.balance)} r="7" fill="#1d6ff2" />
                <circle cx={chartX(index)} cy={chartY(row.income)} r="5" fill="#1fa85b" />
                <circle cx={chartX(index)} cy={chartY(-row.expense)} r="5" fill="#ef4444" />
              </g>)}
            </svg>
            <div className="chart-labels">{chartRows.map((row) => <small key={row.date}>{new Date(`${row.date}T12:00:00`).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" })}</small>)}</div>
            <div className="chart-legend"><span className="balance">Bakiye</span><span className="income">Gelir</span><span className="expense">Gider</span></div>
            <div className="cash-flow-summary"><span><small>Son bakiye</small><b>{tl(chartRows.at(-1)?.balance || 0)}</b></span><span><small>Grafikteki gelir</small><b>{tl(chartRows.reduce((sum, row) => sum + row.income, 0))}</b></span><span><small>Grafikteki gider</small><b>{tl(chartRows.reduce((sum, row) => sum + row.expense, 0))}</b></span></div>
            </>}
          </div>
        </Panel>
        <Panel title="Son İşlemler">
          <div className="transactions">
            {transactions.length === 0 ? <div className="empty-state"><p>Henüz gelir veya gider kaydı yok.</p></div> : transactions.map((x) => (
              <div key={x.id}>
                <span>{x.title}<small>{new Date(`${x.date}T12:00:00`).toLocaleDateString("tr-TR")} · {x.status}</small></span>
                <Pill tone={x.type === "Gelir" ? "green" : "red"}>{x.type}</Pill>
                <b>{x.type === "Gider" ? "-" : "+"}{tl(x.amount)} <span className="transaction-actions"><button aria-label={`${x.title} işlemini düzenle`} onClick={() => setModal(x)}><Edit3 size={14} /></button><button aria-label={`${x.title} işlemini sil`} onClick={() => confirm(`${x.title} işlemi silinsin mi?`) && setTransactions((items) => items.filter((item) => item.id !== x.id))}><Trash2 size={14} /></button></span></b>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      {modal && <FinanceTransactionModal item={modal === "new" ? undefined : modal} onClose={() => setModal(null)} onSave={saveTransaction} />}
    </>
  );
}

function ReportsPage({ tasks, clients, team, transactions }: { tasks: Task[]; clients: ClientCompany[]; team: TeamMember[]; transactions: FinanceTransaction[] }) {
  const [scope, setScope] = useState<"general" | "company" | "employee">("general");
  const [companyId, setCompanyId] = useState<number | null>(clients[0]?.id || null);
  const [employeeName, setEmployeeName] = useState(team[0]?.name || "");
  const selectedCompany = clients.find((client) => client.id === companyId);
  const scopedTasks = tasks.filter((task) => scope === "company" && selectedCompany
    ? taskBelongsToClient(task, selectedCompany)
    : scope === "employee" ? task.owner === employeeName : true);
  const completed = scopedTasks.filter((task) => task.status === "Tamamlandı").length;
  const overdue = scopedTasks.filter((task) => task.status !== "Tamamlandı" && /^\d{4}-\d{2}-\d{2}/.test(task.due) && task.due.slice(0, 10) < localDateKey()).length;
  const completionRate = scopedTasks.length ? Math.round((completed / scopedTasks.length) * 100) : 0;
  const overdueRate = scopedTasks.length ? Math.round((overdue / scopedTasks.length) * 100) : 0;
  const averageProgress = scopedTasks.length ? Math.round(scopedTasks.reduce((sum, task) => sum + task.progress, 0) / scopedTasks.length) : 0;
  const paidIncome = transactions.filter((item) => item.type === "Gelir" && item.status === "Ödendi").reduce((sum, item) => sum + item.amount, 0);
  const paidExpense = transactions.filter((item) => item.type === "Gider" && item.status === "Ödendi").reduce((sum, item) => sum + item.amount, 0);
  const reportFinancialValue = scope === "company" ? selectedCompany?.monthlyFee || 0 : paidIncome - paidExpense;
  const categoryRows = Object.entries(scopedTasks.reduce<Record<string, number>>((rows, task) => ({ ...rows, [task.category]: (rows[task.category] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const chartColors = ["#0b6cf2", "#1caf68", "#f3ae32", "#7c5ce0", "#ef5b67", "#32a6a1"];
  let donutOffset = 0;
  const donutBackground = scopedTasks.length ? `conic-gradient(${categoryRows.map(([, count], index) => {
    const start = donutOffset;
    donutOffset += (count / scopedTasks.length) * 100;
    return `${chartColors[index % chartColors.length]} ${start}% ${donutOffset}%`;
  }).join(",")})` : "#e8edf4";
  const performanceRows = Array.from(new Set([employeeName, ...team.map((member) => member.name), ...scopedTasks.map((task) => task.owner)]))
    .filter(Boolean)
    .map((name) => {
      const personTasks = scopedTasks.filter((task) => task.owner === name);
      const personCompleted = personTasks.filter((task) => task.status === "Tamamlandı").length;
      return { name, total: personTasks.length, rate: personTasks.length ? Math.round((personCompleted / personTasks.length) * 100) : 0 };
    })
    .filter((row) => row.total > 0 || (scope === "employee" && row.name === employeeName));
  const weekdayRows = ["Pzt", "Sal", "Çar", "Per", "Cum"].map((shortDay, index) => {
    const longDay = days[index];
    const dayTasks = scopedTasks.filter((task) => task.repeatDays?.includes(shortDay) || task.due === longDay || task.due.startsWith(`${longDay} `));
    return { label: shortDay, completed: dayTasks.filter((task) => task.status === "Tamamlandı" || Boolean(task.completedDates?.length)).length, pending: dayTasks.filter((task) => task.status !== "Tamamlandı").length };
  });
  const weeklyMax = Math.max(1, ...weekdayRows.flatMap((row) => [row.completed, row.pending]));
  const scopeTitle = scope === "company" ? selectedCompany?.name || "Firma" : scope === "employee" ? employeeName || "Çalışan" : "Şirket Geneli";
  const exportReport = () => downloadCsvFile(`rapor-${normalizeSearchText(scopeTitle) || "genel"}.csv`, [
    ["Rapor", scopeTitle], ["Görev Sayısı", String(scopedTasks.length)], ["Tamamlama Oranı", `%${completionRate}`],
    ["Gecikme Oranı", `%${overdueRate}`], ["Ortalama İlerleme", `%${averageProgress}`],
    [scope === "company" ? "Aylık Sözleşme" : "Net Gelir / Gider", String(reportFinancialValue)], [],
    ["Görev", "Kategori", "Sorumlu", "Plan", "Durum", "Öncelik", "İlerleme"],
    ...scopedTasks.map((task) => [task.title, task.category, task.owner, task.due, task.status, task.priority, `%${task.progress}`]),
  ]);
  return <>
    <div className="page-title"><div><h1>Raporlar ve Bildirimler</h1><p>Şirket, firma ve çalışan performansını gerçek iş verileriyle analiz edin.</p></div><button className="secondary" onClick={exportReport}><FileSpreadsheet size={17} /> Raporu İndir</button></div>
    <div className="report-toolbar">
      <div className="report-scope-tabs"><button className={scope === "general" ? "active" : ""} onClick={() => setScope("general")}>Genel Rapor</button><button className={scope === "company" ? "active" : ""} onClick={() => setScope("company")}>Firma Odaklı</button><button className={scope === "employee" ? "active" : ""} onClick={() => setScope("employee")}>Çalışan Odaklı</button></div>
      {scope === "company" && <label>Firma<select value={companyId || ""} onChange={(event) => setCompanyId(Number(event.target.value))}>{clients.map((client) => <option value={client.id} key={client.id}>{client.name}</option>)}</select></label>}
      {scope === "employee" && <label>Çalışan<select value={employeeName} onChange={(event) => setEmployeeName(event.target.value)}>{team.map((member) => <option value={member.name} key={member.id}>{member.name}</option>)}</select></label>}
      <Pill tone="blue">{scopeTitle}</Pill>
    </div>
    <div className="kpi-grid">
      <Kpi label="Görev Tamamlama" value={`%${completionRate}`} note={`${completed}/${scopedTasks.length} görev tamamlandı`} icon={<CheckCircle2 />} />
      <Kpi label="Gecikme Oranı" value={`%${overdueRate}`} note={`${overdue} gecikmiş görev`} tone="red" icon={<Clock3 />} />
      <Kpi label="Ortalama İlerleme" value={`%${averageProgress}`} note={`${scopedTasks.length} görev üzerinden`} tone="amber" icon={<Activity />} />
      <Kpi label={scope === "company" ? "Aylık Sözleşme" : "Gelir / Gider"} value={tl(reportFinancialValue)} note={scope === "company" ? "Firma paket bedeli" : "Ödenmiş işlemler net sonucu"} tone="green" icon={<Wallet />} />
    </div>
    <div className="report-grid">
      <Panel title={scope === "employee" ? "Çalışan Performansı" : "Ekip Performansı"}><div className="channel-bars">{performanceRows.map((row) => <div key={row.name}><span>{row.name}</span><i><b style={{ width: `${row.rate}%` }} /></i><small>%{row.rate} · {row.total}</small></div>)}{!performanceRows.length && <div className="empty-state"><p>Bu kapsamda çalışan görevi yok.</p></div>}</div></Panel>
      <Panel title="Departman İş Yükü"><div className="donut" style={{ background: donutBackground }}><span>{scopedTasks.length}<small>Görev</small></span></div><div className="report-legend">{categoryRows.slice(0, 6).map(([category, count], index) => <span key={category}><i style={{ background: chartColors[index % chartColors.length] }} />{category}<b>{count}</b></span>)}</div></Panel>
      <Panel title="Haftalık Tamamlanan / Bekleyen"><div className="weekly-report-bars">{weekdayRows.map((row) => <div key={row.label}><section><i className="done" style={{ height: `${Math.max(4, (row.completed / weeklyMax) * 100)}%` }} title={`${row.completed} tamamlanan`} /><i className="pending" style={{ height: `${Math.max(4, (row.pending / weeklyMax) * 100)}%` }} title={`${row.pending} bekleyen`} /></section><b>{row.label}</b><small>{row.completed}/{row.pending}</small></div>)}</div><div className="chart-legend"><span className="income">Tamamlanan</span><span className="expense">Bekleyen</span></div></Panel>
    </div>
    <Panel title="Detaylı Aktivite Raporu"><div className="activity-table"><div className="activity-table-head"><b>Plan</b><b>Görev</b><b>Kategori</b><b>Sorumlu</b><b>Durum</b></div>{scopedTasks.slice().sort((a, b) => a.due.localeCompare(b.due, "tr")).map((task) => <div key={task.id}><span>{task.due}</span><b>{task.title}</b><span>{task.category}</span><span>{task.owner}</span><Pill tone={task.status === "Tamamlandı" ? "green" : task.status === "Kontrol" ? "amber" : "blue"}>{task.status}</Pill></div>)}{!scopedTasks.length && <div className="empty-state"><p>Seçilen rapor kapsamında görev bulunamadı.</p></div>}</div></Panel>
  </>;
}

function EmployeeHome({
  tasks,
  setTasks,
  person,
}: {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  person: string;
}) {
  const mine = tasks.filter((t) => t.owner === person);
  const completed = mine.filter((t) => t.status === "Tamamlandı").length;
  const inProgress = mine.filter((t) => t.status === "Devam Ediyor").length;
  const delayed = mine.filter(
    (t) => t.priority === "Yüksek" && t.status !== "Tamamlandı",
  ).length;
  const progress = mine.length ? Math.round((completed / mine.length) * 100) : 0;
  const firstName = person.trim().split(" ")[0] || "";
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Günaydın {firstName} 👋</h1>
          <p>Bugünkü iş planın ve ilerlemen burada.</p>
        </div>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Bugünkü Görevler"
          value={String(mine.length)}
          note="Toplam görev"
          icon={<FileText />}
        />
        <Kpi
          label="Tamamlanan"
          value={String(completed)}
          note="Bugün tamamlanan"
          tone="green"
          icon={<CheckCircle2 />}
        />
        <Kpi
          label="Devam Eden"
          value={String(inProgress)}
          note="Aktif görevler"
          tone="amber"
          icon={<Activity />}
        />
        <Kpi
          label="Geciken"
          value={String(delayed)}
          note="Kontrol et"
          tone="red"
          icon={<Clock3 />}
        />
      </div>
      <div className="employee-home-grid">
        <Panel title="Bugünkü Program">
          <div className="timeline">
            {mine
              .slice(0, 4)
              .map((t, i) => (
                <div key={i}>
                  <time>{["09:00", "11:00", "14:30", "16:00"][i]}</time>
                  <span />
                  <p>
                    <b>{t.title}</b>
                    <small>
                      {t.category} · {t.due}
                    </small>
                  </p>
                  <button
                    onClick={() =>
                      setTasks((xs) =>
                        xs.map((x) =>
                          x.id === t.id
                            ? {
                                ...x,
                                status:
                                  x.status === "Tamamlandı"
                                    ? x.status
                                    : "Devam Ediyor",
                              }
                            : x,
                        ),
                      )
                    }
                  >
                    {t.status}
                  </button>
                </div>
              ))}
            {mine.length === 0 && <div className="empty-state"><p>Bugün için atanmış görevin yok.</p></div>}
          </div>
        </Panel>
        <Panel title="Bu Haftaki İlerleme">
          <div className="progress-overview">
            <div className="ring">
              <strong>%{progress}</strong>
            </div>
            <div className="week-progress">
              {days.map((d) => (
                <div key={d}>
                  <span>{d.slice(0, 3)}</span>
                  <i>
                    <b style={{ width: `${progress}%` }} />
                  </i>
                  <small>%{progress}</small>
                </div>
              ))}
            </div>
          </div>
        </Panel>
        <Panel title="Onay Bekleyenler">
          <div className="approval-list">
            {mine.map((t) => (
              <div key={t.id}>
                <IconBox tone="violet">
                  <Film size={18} />
                </IconBox>
                <span>
                  <b>{t.title}</b>
                  <small>v2 · ön izleme</small>
                </span>
                <Pill tone="amber">Onay Bekliyor</Pill>
              </div>
            ))}
            {mine.length === 0 && <div className="empty-state"><p>Onay bekleyen iş yok.</p></div>}
          </div>
        </Panel>
        <Panel title="Son Yorumlar (İşveren)">
          <div className="comments"><div className="empty-state"><p>Henüz yorum yok.</p></div></div>
        </Panel>
      </div>
    </>
  );
}

const planDays = [
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
];
function DayPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (days: string[]) => void;
}) {
  return (
    <div className="click-days">
      {planDays.map((day) => (
        <button
          type="button"
          key={day}
          className={value.includes(day) ? "active" : ""}
          onClick={() =>
            onChange(
              value.includes(day)
                ? value.filter((x) => x !== day)
                : [...value, day],
            )
          }
        >
          {day.slice(0, 3)}
        </button>
      ))}
    </div>
  );
}
function YesNo({
  label,
  value,
  onChange,
  icon,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  icon: React.ReactNode;
}) {
  return (
    <div className="yes-no">
      <span>
        {icon}
        <b>{label}</b>
      </span>
      <div>
        <button
          type="button"
          className={value ? "active yes" : ""}
          onClick={() => onChange(true)}
        >
          Evet
        </button>
        <button
          type="button"
          className={!value ? "active no" : ""}
          onClick={() => onChange(false)}
        >
          Hayır
        </button>
      </div>
    </div>
  );
}

function TeamMemberModal({
  member,
  onClose,
  onSave,
  roles,
}: {
  member?: TeamMember;
  onClose: () => void;
  onSave: (member: TeamMember) => void | Promise<void>;
  roles: string[];
}) {
  const [selectedRoles, setSelectedRoles] = useState<string[]>(member ? memberRoles(member) : [roles[0] || "Video Editör"]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedRoles.length) { alert("En az bir rol seçmelisiniz."); return; }
    const f = new FormData(e.currentTarget);
    setSaving(true);
    setError("");
    try {
      await onSave({
        id: member?.id || Date.now(),
        name: String(f.get("name")).trim(),
        email: String(f.get("email")).trim().toLowerCase(),
        phone: String(f.get("phone") || "").trim(),
        role: selectedRoles[0],
        roles: selectedRoles,
        active: String(f.get("status")) === "Aktif",
        screenCaptureRequired: member?.screenCaptureRequired || false,
      });
      onClose();
    } catch (reason) {
      const code = String((reason as { code?: string })?.code || "");
      setError(code.includes("permission-denied")
        ? "Kaydetme yetkisi reddedildi. Firestore kurallarını yayınladığınızdan ve firma sahibi hesabıyla giriş yaptığınızdan emin olun."
        : `Çalışan kaydedilemedi: ${reason instanceof Error ? reason.message : "Bağlantınızı kontrol edip tekrar deneyin."}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="modal-backdrop">
      <form className="modal team-modal" onSubmit={submit}>
        <header>
          <div>
            <h2>{member ? "Çalışanı Düzenle" : "Yeni Çalışan Ekle"}</h2>
            <p>Uzmanlık rolü, otomatik iş dağıtımını belirler.</p>
          </div>
          <button type="button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="form-grid">
          <label>
            Ad Soyad
            <input name="name" required defaultValue={member?.name} />
          </label>
          <label>
            E-posta
            <input
              name="email"
              type="email"
              required
              defaultValue={member?.email}
            />
          </label>
          <label>
            Telefon
            <input name="phone" defaultValue={member?.phone} />
          </label>
          <fieldset className="role-multi-select full">
            <legend>Uzmanlık Rolleri <small>Birden fazla seçebilirsiniz</small></legend>
            <div>{roles.map((role) => (
              <label key={role} className={selectedRoles.includes(role) ? "selected" : ""}>
                <input type="checkbox" checked={selectedRoles.includes(role)} onChange={() => setSelectedRoles((items) => items.includes(role) ? items.filter((item) => item !== role) : [...items, role])} />
                <CheckCircle2 /> <span>{role}</span>
              </label>
            ))}</div>
          </fieldset>
          <label>
            Durum
            <select
              name="status"
              defaultValue={member?.active === false ? "Pasif" : "Aktif"}
            >
              <option>Aktif</option>
              <option>Pasif</option>
            </select>
          </label>
        </div>
        <div className="distribution-note">
          <Zap />
          <span>
            <b>Çoklu rol bazlı dağıtım</b>
            <small>
              Aynı rolde birden fazla aktif çalışan varsa işler sırayla
              paylaştırılır.
            </small>
          </span>
        </div>
        {error && <div className="auth-error">{error}</div>}
        <footer>
          <button type="button" className="secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button type="submit" className="primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Çalışanı Kaydet"}</button>
        </footer>
      </form>
    </div>
  );
}

function TeamManagementPage({
  team,
  tasks,
  onSaveMember,
  onToggleMember,
  onToggleCapture,
  roles,
  onRemove,
}: {
  team: TeamMember[];
  tasks: Task[];
  onSaveMember: (member: TeamMember, previous?: TeamMember) => Promise<void>;
  onToggleMember: (member: TeamMember) => Promise<void>;
  onToggleCapture: (member: TeamMember) => Promise<void>;
  roles: string[];
  onRemove: (member: TeamMember) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | undefined>();
  const save = async (member: TeamMember) => {
    await onSaveMember(member, editing);
  };
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Çalışanlar & Uzmanlık Rolleri</h1>
          <p>
            Ekibi role göre yönetin; müşteri işleri doğru uzmana otomatik
            dağıtılsın.
          </p>
        </div>
        <button
          className="primary"
          onClick={() => {
            setEditing(undefined);
            setOpen(true);
          }}
        >
          <Plus /> Çalışan Ekle
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Toplam Çalışan"
          value={String(team.length)}
          note={`${team.filter((x) => x.active).length} aktif`}
          icon={<Users />}
        />
        <Kpi
          label="Uzmanlık Rolü"
          value={String(new Set(team.flatMap(memberRoles)).size)}
          note="Aktif departmanlar"
          tone="violet"
          icon={<ShieldCheck />}
        />
        <Kpi
          label="Açık Görev"
          value={String(tasks.filter((x) => x.status !== "Tamamlandı").length)}
          note="Ekip genelinde"
          tone="amber"
          icon={<ClipboardList />}
        />
        <Kpi
          label="Satış Ekibi"
          value={String(
            team.filter((x) => memberRoles(x).includes("Satış Uzmanı") && x.active).length,
          )}
          note="Otomatik havuz dağıtımı"
          tone="green"
          icon={<Handshake />}
        />
      </div>
      <div className="team-role-grid">
        {roles.map((role) => (
          <article key={role}>
            <IconBox
              tone={
                role.includes("Satış")
                  ? "green"
                  : role.includes("Video")
                    ? "violet"
                    : "blue"
              }
            >
              {role.includes("Yazılım") ? (
                <Code2 />
              ) : role.includes("Video") ? (
                <Film />
              ) : role.includes("Satış") ? (
                <Phone />
              ) : role.includes("Ads") ? (
                <Megaphone />
              ) : (
                <FileText />
              )}
            </IconBox>
            <span>
              <b>{role}</b>
              <small>
                {team.filter((x) => memberRoles(x).includes(role) && x.active).length} aktif
                çalışan
              </small>
            </span>
          </article>
        ))}
      </div>
      <Panel title="Ekip Listesi">
        <div className="team-member-grid">
          {team.map((member) => {
            const openTasks = tasks.filter(
              (x) => x.owner === member.name && x.status !== "Tamamlandı",
            ).length;
            return (
              <article className="team-member-card" key={member.id}>
                <header>
                  <span className="company-avatar">
                    {member.name
                      .split(" ")
                      .map((x) => x[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <div>
                    <h3>{member.name}</h3>
                    <small>{memberRoles(member).join(" · ")}</small>
                  </div>
                  <Pill tone={member.active ? "green" : "gray"}>
                    {member.active ? "Aktif" : "Pasif"}
                  </Pill>
                </header>
                <div className="member-contact">
                  <span>
                    <Mail /> {member.email}
                  </span>
                  <span>
                    <Phone /> {member.phone || "Telefon yok"}
                  </span>
                </div>
                <div className="member-work">
                  <b>{openTasks}</b>
                  <span>açık görev</span>
                </div>
                <footer>
                  <button
                    className="secondary"
                    onClick={() => {
                      setEditing(member);
                      setOpen(true);
                    }}
                  >
                    <Edit3 /> Düzenle
                  </button>
                  <button
                    onClick={async () => {
                      const updated = { ...member, active: !member.active };
                      try {
                        await onToggleMember(updated);
                      } catch (error) {
                        window.alert(`Çalışan durumu kaydedilemedi: ${error instanceof Error ? error.message : "Firestore erişimini kontrol edin."}`);
                      }
                    }}
                  >
                    {member.active ? "Pasife Al" : "Aktifleştir"}
                  </button>
                  <button
                    className={member.screenCaptureRequired ? "capture-required" : "secondary"}
                    onClick={async () => {
                      try {
                        await onToggleCapture({ ...member, screenCaptureRequired: !member.screenCaptureRequired });
                      } catch (error) {
                        window.alert(`Ekran izni kaydedilemedi: ${error instanceof Error ? error.message : "Firestore erişimini kontrol edin."}`);
                      }
                    }}
                    title="Bu çalışan mesai başlatırken ekran paylaşımı açsın mı?"
                  >
                    <Monitor size={15} /> {member.screenCaptureRequired ? "Ekran Zorunlu" : "Ekran İsteğe Bağlı"}
                  </button>
                  <button
                    className="danger-icon"
                    onClick={async () => {
                      if (!confirm(`${member.name} ekipten silinsin mi?`)) return;
                      try {
                        await onRemove(member);
                      } catch (error) {
                        window.alert(`Çalışan silinemedi: ${error instanceof Error ? error.message : "Firestore erişimini kontrol edin."}`);
                      }
                    }}
                  >
                    <Trash2 />
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      </Panel>
      {open && (
        <TeamMemberModal
          member={editing}
          onClose={() => setOpen(false)}
          onSave={save}
          roles={roles}
        />
      )}
    </>
  );
}

function ClientModal({
  client,
  onClose,
  onSave,
}: {
  client?: ClientCompany;
  onClose: () => void;
  onSave: (client: ClientCompany) => void | Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [storyTimes, setStoryTimes] = useState(
    client?.storyTimes?.join(", ") || "10:00, 14:00, 19:00",
  );
  const [storyDays, setStoryDays] = useState(
    client?.storyDays || ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"],
  );
  const [videoStoryTimes, setVideoStoryTimes] = useState(
    client?.videoStoryTimes?.join(", ") || "12:00",
  );
  const [videoStoryDays, setVideoStoryDays] = useState(
    client?.videoStoryDays || [],
  );
  const [postDays, setPostDays] = useState(
    client?.postDays || ["Pazartesi", "Perşembe"],
  );
  const [reelDays, setReelDays] = useState(
    client?.reelDays || ["Salı", "Cuma"],
  );
  const [blogDays, setBlogDays] = useState(client?.blogDays || ["Çarşamba"]);
  const [gmbDays, setGmbDays] = useState(client?.gmbDays || ["Pazartesi"]);
  const [adVideoDays, setAdVideoDays] = useState(
    client?.adVideoDays || ["Cuma"],
  );
  const [metaAds, setMetaAds] = useState(client?.metaAds ?? true);
  const [googleAds, setGoogleAds] = useState(client?.googleAds ?? false);
  const [videoShooting, setVideoShooting] = useState(
    client?.videoShooting ?? true,
  );
  const [website, setWebsite] = useState(client?.website ?? false);
  const [myBusinessEnabled, setMyBusinessEnabled] = useState(
    client?.myBusinessEnabled ?? (client?.monthlyGmbPosts || 0) > 0,
  );
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSaving(true);
    setSaveError("");
    try {
      await onSave({
        id: client?.id || Date.now(),
        name: String(f.get("name")).trim(),
        sector: String(f.get("sector")).trim(),
        contact: String(f.get("contact")).trim(),
        phone: String(f.get("phone")).trim(),
        status: String(f.get("status")) as ClientCompany["status"],
        metaAds,
        googleAds,
        videoShooting,
        website,
        myBusinessEnabled,
        monthlyFee: Number(f.get("monthlyFee")),
        dailyStories: Number(f.get("dailyStories")),
        storyTimes: storyTimes.split(",").map((x) => x.trim()).filter(Boolean),
        storyDays,
        dailyVideoStories: Number(f.get("dailyVideoStories")),
        videoStoryTimes: videoStoryTimes.split(",").map((x) => x.trim()).filter(Boolean),
        videoStoryDays,
        weeklyPosts: Number(f.get("weeklyPosts")),
        postDays,
        weeklyReels: Number(f.get("weeklyReels")),
        reelDays,
        weeklyBlogs: Number(f.get("weeklyBlogs")),
        blogDays,
        monthlyPostDesigns: Number(f.get("monthlyPostDesigns")),
        monthlyStoryDesigns: Number(f.get("monthlyStoryDesigns")),
        monthlyGmbPosts: myBusinessEnabled ? Number(f.get("monthlyGmbPosts")) : 0,
        gmbDays,
        adVideos: Number(f.get("adVideos")),
        adVideoDays,
        monthlyShoots: Number(f.get("monthlyShoots")),
        usedShoots: client?.usedShoots || 0,
        shootDate: String(f.get("shootDate") || ""),
        notes: String(f.get("notes") || "").trim(),
        appointments: client?.appointments || [],
      });
      onClose();
    } catch (error) {
      setSaveError(`Firma kaydedilemedi: ${error instanceof Error ? error.message : "Firestore bağlantısını kontrol edin."}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="modal-backdrop">
      <form className="modal client-form-modal" onSubmit={submit}>
        <header>
          <div>
            <h2>
              {client ? "Müşteri Paketini Düzenle" : "Yeni Müşteri Firma"}
            </h2>
            <p>
              Hizmetleri, aylık ücreti ve yayın planını tek ekrandan belirleyin.
            </p>
          </div>
          <button type="button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="form-section">
          <h3>Firma Bilgileri</h3>
          <div className="form-grid">
            <label>
              Firma Adı
              <input name="name" required defaultValue={client?.name} />
            </label>
            <label>
              Sektör
              <input name="sector" required defaultValue={client?.sector} />
            </label>
            <label>
              Yetkili Kişi
              <input name="contact" required defaultValue={client?.contact} />
            </label>
            <label>
              Telefon
              <input name="phone" defaultValue={client?.phone} />
            </label>
            <label>
              Durum
              <select name="status" defaultValue={client?.status || "Aktif"}>
                <option>Aktif</option>
                <option>Beklemede</option>
              </select>
            </label>
            <label>
              Aylık Alınacak Ödeme (₺)
              <input
                name="monthlyFee"
                type="number"
                min="0"
                required
                defaultValue={client?.monthlyFee || 0}
              />
            </label>
          </div>
        </div>
        <div className="form-section">
          <h3>Verilecek Hizmetler</h3>
          <div className="service-switches">
            <YesNo
              label="Meta Ads Yönetimi"
              value={metaAds}
              onChange={setMetaAds}
              icon={<Megaphone />}
            />
            <YesNo
              label="Google Ads Yönetimi"
              value={googleAds}
              onChange={setGoogleAds}
              icon={<Target />}
            />
            <YesNo
              label="Video Çekimi"
              value={videoShooting}
              onChange={setVideoShooting}
              icon={<Camera />}
            />
            <YesNo
              label="Web Sitesi (Tek Seferlik)"
              value={website}
              onChange={setWebsite}
              icon={<Globe2 />}
            />
            <YesNo
              label="Google My Business Yayını"
              value={myBusinessEnabled}
              onChange={setMyBusinessEnabled}
              icon={<MapPin />}
            />
          </div>
        </div>
        <div className="form-section">
          <h3>İçerik ve Paylaşım Planı</h3>
          <div className="content-plan-row">
            <label>
              Günlük Görsel Story
              <input
                name="dailyStories"
                type="number"
                min="0"
                max="20"
                defaultValue={client?.dailyStories || 0}
              />
            </label>
            <div>
              <b>Hangi günler?</b>
              <DayPicker value={storyDays} onChange={setStoryDays} />
            </div>
            <label>
              Görsel Story Saatleri
              <input
                value={storyTimes}
                onChange={(e) => setStoryTimes(e.target.value)}
                placeholder="10:00, 14:00, 19:00"
              />
            </label>
          </div>
          <div className="content-plan-row video-story-row">
            <label>
              Günlük Video Story
              <input
                name="dailyVideoStories"
                type="number"
                min="0"
                max="20"
                defaultValue={client?.dailyVideoStories || 0}
              />
            </label>
            <div>
              <b>Hangi günler?</b>
              <DayPicker value={videoStoryDays} onChange={setVideoStoryDays} />
            </div>
            <label>
              Video Story Saatleri
              <input
                value={videoStoryTimes}
                onChange={(e) => setVideoStoryTimes(e.target.value)}
                placeholder="12:00, 18:00"
              />
            </label>
          </div>
          <div className="content-plan-row">
            <label>
              Haftalık Post
              <input
                name="weeklyPosts"
                type="number"
                min="0"
                max="30"
                defaultValue={client?.weeklyPosts || 0}
              />
            </label>
            <div>
              <b>Hangi günler?</b>
              <DayPicker value={postDays} onChange={setPostDays} />
            </div>
          </div>
          <div className="content-plan-row">
            <label>
              Haftalık Reels
              <input
                name="weeklyReels"
                type="number"
                min="0"
                max="30"
                defaultValue={client?.weeklyReels || 0}
              />
            </label>
            <div>
              <b>Hangi günler?</b>
              <DayPicker value={reelDays} onChange={setReelDays} />
            </div>
          </div>
          <div className="content-plan-row">
            <label>
              Haftalık Blog
              <input
                name="weeklyBlogs"
                type="number"
                min="0"
                max="30"
                defaultValue={client?.weeklyBlogs || 0}
              />
            </label>
            <div>
              <b>Hangi günler?</b>
              <DayPicker value={blogDays} onChange={setBlogDays} />
            </div>
          </div>
          <div className="content-plan-row">
            <label>
              Aylık Post Tasarımı
              <input
                name="monthlyPostDesigns"
                type="number"
                min="0"
                max="300"
                defaultValue={client?.monthlyPostDesigns || 0}
              />
            </label>
            <div>
              <b>Tasarım teslim günü</b>
              <p>Her ayın 1. günü · 09:00</p>
            </div>
          </div>
          <div className="content-plan-row">
            <label>
              Aylık Story Tasarımı
              <input
                name="monthlyStoryDesigns"
                type="number"
                min="0"
                max="300"
                defaultValue={client?.monthlyStoryDesigns || 0}
              />
            </label>
            <div>
              <b>Tasarım teslim günü</b>
              <p>Her ayın 1. günü · 09:00</p>
            </div>
          </div>
          <div className="content-plan-row">
            <label>
              Google My Business / Ay
              <input
                name="monthlyGmbPosts"
                type="number"
                min="0"
                max="31"
                disabled={!myBusinessEnabled}
                defaultValue={client?.monthlyGmbPosts || 0}
              />
            </label>
            <div>
              <b>Hangi günler?</b>
              <DayPicker value={gmbDays} onChange={setGmbDays} />
            </div>
          </div>
          <div className="content-plan-row">
            <label>
              Reklam Videosu / Ay
              <input
                name="adVideos"
                type="number"
                min="0"
                max="30"
                defaultValue={client?.adVideos || 0}
              />
            </label>
            <div>
              <b>Planlanan günler</b>
              <DayPicker value={adVideoDays} onChange={setAdVideoDays} />
            </div>
          </div>
        </div>
        <div className="form-section">
          <h3>Çekim Planı</h3>
          <div className="form-grid">
            <label>
              Ayda Kaç Defa Çekime Gidilecek?
              <input
                name="monthlyShoots"
                type="number"
                min="0"
                max="30"
                defaultValue={client?.monthlyShoots || 0}
              />
            </label>
            <label>
              İlk / Sonraki Çekim Tarihi
              <input
                name="shootDate"
                type="date"
                defaultValue={client?.shootDate}
              />
            </label>
            <label className="full">
              Firma ve Paket Notları
              <textarea name="notes" defaultValue={client?.notes} />
            </label>
          </div>
        </div>
        <footer>
          <button type="button" className="secondary" onClick={onClose}>
            Vazgeç
          </button>
          {saveError && <div className="auth-error">{saveError}</div>}
          <button type="submit" className="primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Paketi Kaydet"}</button>
        </footer>
      </form>
    </div>
  );
}

function AppointmentModal({
  client,
  onClose,
  onSave,
}: {
  client: ClientCompany;
  onClose: () => void;
  onSave: (a: Appointment) => void;
}) {
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSave({
      id: Date.now(),
      date: String(f.get("date")),
      time: String(f.get("time")),
      type: String(f.get("type")),
      note: String(f.get("note") || ""),
      status: "Planlandı",
    });
    onClose();
  };
  return (
    <div className="modal-backdrop">
      <form className="modal appointment-modal" onSubmit={submit}>
        <header>
          <div>
            <h2>Randevu Oluştur</h2>
            <p>{client.name} için çekim veya toplantı planlayın.</p>
          </div>
          <button type="button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="form-grid">
          <label>
            Tarih
            <input name="date" type="date" required />
          </label>
          <label>
            Saat
            <input name="time" type="time" required />
          </label>
          <label>
            Randevu Türü
            <select name="type">
              <option>Fotoğraf Çekimi</option>
              <option>Video / Reels Çekimi</option>
              <option>İçerik Toplantısı</option>
              <option>Rapor Toplantısı</option>
              <option>Diğer</option>
            </select>
          </label>
          <label>
            Not
            <input name="note" placeholder="Çekilecek ürünler, adres vb." />
          </label>
        </div>
        <footer>
          <button type="button" className="secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button type="submit" className="primary">
            <CalendarPlus size={16} /> Randevuyu Kaydet
          </button>
        </footer>
      </form>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function ClientCompaniesPage({
  clients,
  setClients,
  onCreateTasks,
}: {
  clients: ClientCompany[];
  setClients: React.Dispatch<React.SetStateAction<ClientCompany[]>>;
  onCreateTasks: (client: ClientCompany) => void;
}) {
  const [modal, setModal] = useState<"new" | "edit" | "appointment" | null>(
    null,
  );
  const [selectedId, setSelectedId] = useState<number | null>(
    clients[0]?.id || null,
  );
  const [query, setQuery] = useState("");
  const selected = clients.find((c) => c.id === selectedId);
  const visible = clients.filter((c) =>
    `${c.name} ${c.sector} ${c.contact}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const active = clients.filter((c) => c.status === "Aktif").length;
  const shoots = clients.reduce((s, c) => s + c.monthlyShoots, 0);
  const used = clients.reduce((s, c) => s + c.usedShoots, 0);
  const appointments = clients
    .flatMap((c) => c.appointments.map((a) => ({ ...a, client: c.name })))
    .filter((a) => a.status === "Planlandı")
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const save = (row: ClientCompany) =>
    setClients((xs) =>
      xs.some((x) => x.id === row.id)
        ? xs.map((x) => (x.id === row.id ? row : x))
        : [row, ...xs],
    );
  const changeShootQuota = (client: ClientCompany, change: number) =>
    setClients((xs) =>
      xs.map((x) =>
        x.id === client.id
          ? {
              ...x,
              usedShoots: Math.max(
                0,
                Math.min(x.monthlyShoots, x.usedShoots + change),
              ),
            }
          : x,
      ),
    );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Müşteri Firmalar</h1>
          <p>
            Her firmanın içerik planını, paket haklarını ve randevularını tek
            yerden yönetin.
          </p>
        </div>
        <button className="primary" onClick={() => setModal("new")}>
          <Plus size={18} /> Firma Ekle
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Toplam Firma"
          value={String(clients.length)}
          note={`${active} aktif müşteri`}
          icon={<Building2 />}
        />
        <Kpi
          label="Haftalık Reels"
          value={String(clients.reduce((s, c) => s + c.weeklyReels, 0))}
          note="Toplam üretim planı"
          tone="violet"
          icon={<Film />}
        />
        <Kpi
          label="Günlük Story"
          value={String(clients.reduce((s, c) => s + c.dailyStories + (c.dailyVideoStories || 0), 0))}
          note="Görsel + video"
          tone="blue"
          icon={<Instagram />}
        />
        <Kpi
          label="Kalan Çekim"
          value={String(Math.max(0, shoots - used))}
          note={`${used}/${shoots} hak kullanıldı`}
          tone="green"
          icon={<Camera />}
        />
      </div>
      <div className="client-toolbar">
        <label>
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Firma, sektör veya yetkili ara…"
          />
        </label>
        <Pill tone="blue">{visible.length} firma</Pill>
      </div>
      {clients.length === 0 ? (
        <Panel title="Müşteri Firmalar">
          <div className="empty-state">
            <IconBox>
              <Building2 />
            </IconBox>
            <h3>İlk müşteri firmanızı ekleyin</h3>
            <p>
              Story, Reels, çekim ve randevu haklarını buradan yöneteceksiniz.
            </p>
            <button className="primary" onClick={() => setModal("new")}>
              <Plus /> Firma Ekle
            </button>
          </div>
        </Panel>
      ) : (
        <div className="client-layout">
          <div className="client-card-grid">
            {visible.map((c) => {
              const remaining = Math.max(0, c.monthlyShoots - c.usedShoots);
              const next = c.appointments
                .filter((a) => a.status === "Planlandı")
                .sort((a, b) =>
                  `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`),
                )[0];
              return (
                <article
                  key={c.id}
                  className={`client-card ${selectedId === c.id ? "selected" : ""}`}
                  onClick={() => setSelectedId(c.id)}
                >
                  <header>
                    <span className="company-avatar">
                      {c.name
                        .split(" ")
                        .map((x) => x[0])
                        .join("")
                        .slice(0, 2)}
                    </span>
                    <div>
                      <h3>{c.name}</h3>
                      <small>
                        {c.sector} · {c.contact}
                      </small>
                    </div>
                    <Pill tone={c.status === "Aktif" ? "green" : "amber"}>
                      {c.status}
                    </Pill>
                  </header>
                  <div className="client-deliverables">
                    <div>
                      <Instagram />
                      <span>
                        <b>{c.dailyStories} Görsel Story / gün</b>
                        <small>{c.storyTimes.join(" · ") || "Saat yok"}</small>
                      </span>
                    </div>
                    <div>
                      <Film />
                      <span>
                        <b>{c.weeklyReels} Reels / hafta</b>
                        <small>{c.reelDays.join(" · ") || "Gün yok"}</small>
                      </span>
                    </div>
                    <div>
                      <Camera />
                      <span>
                        <b>{remaining} çekim hakkı kaldı</b>
                        <small>
                          {c.usedShoots}/{c.monthlyShoots} kullanıldı
                        </small>
                      </span>
                    </div>
                  </div>
                  <div className="quota">
                    <i>
                      <b
                        style={{
                          width: `${c.monthlyShoots ? Math.min(100, (c.usedShoots / c.monthlyShoots) * 100) : 0}%`,
                        }}
                      />
                    </i>
                    <span>
                      %
                      {c.monthlyShoots
                        ? Math.round((c.usedShoots / c.monthlyShoots) * 100)
                        : 0}
                    </span>
                  </div>
                  {next ? (
                    <div className="next-appointment">
                      <CalendarDays />
                      <span>
                        <b>Sonraki randevu</b>
                        <small>
                          {next.date} · {next.time} · {next.type}
                        </small>
                      </span>
                    </div>
                  ) : (
                    <div className="next-appointment muted">
                      <CalendarDays />
                      <span>
                        <b>Randevu yok</b>
                        <small>Yeni bir çekim planlayabilirsiniz.</small>
                      </span>
                    </div>
                  )}
                  <footer>
                    <button
                      className="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(c.id);
                        setModal("appointment");
                      }}
                    >
                      <CalendarPlus /> Randevu
                    </button>
                    <button
                      className="primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCreateTasks(c);
                      }}
                    >
                      Haftayı Oluştur
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
          {selected && (
            <aside className="client-detail">
              <div className="detail-head">
                <span className="company-avatar large">
                  {selected.name
                    .split(" ")
                    .map((x) => x[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <div>
                  <h2>{selected.name}</h2>
                  <p>
                    {selected.contact} · {selected.phone}
                  </p>
                </div>
                <button title="Düzenle" onClick={() => setModal("edit")}>
                  <Edit3 />
                </button>
                <button
                  className="danger-icon"
                  title="Sil"
                  onClick={() => {
                    if (confirm(`${selected.name} silinsin mi?`)) {
                      setClients((x) => x.filter((y) => y.id !== selected.id));
                      setSelectedId(null);
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              <section>
                <h3>Çekim Hakları</h3>
                <div className="shoot-counter">
                  <button onClick={() => changeShootQuota(selected, -1)}>−</button>
                  <strong>
                    {selected.usedShoots}
                    <small> / {selected.monthlyShoots} kullanıldı</small>
                  </strong>
                  <button
                    disabled={selected.usedShoots >= selected.monthlyShoots}
                    onClick={() => changeShootQuota(selected, 1)}
                  >
                    +
                  </button>
                </div>
                <small className="helper">
                  Çekim yapıldığında + tuşuna basın.
                </small>
              </section>
              <section>
                <h3>Firma Notu</h3>
                <p>{selected.notes || "Not eklenmemiş."}</p>
              </section>
              <section>
                <h3>Randevular</h3>
                <div className="appointment-list">
                  {selected.appointments.length === 0 && (
                    <small>Henüz randevu yok.</small>
                  )}
                  {selected.appointments.map((a) => (
                    <div key={a.id}>
                      <CalendarDays />
                      <span>
                        <b>{a.type}</b>
                        <small>
                          {a.date} · {a.time}
                          <br />
                          {a.note}
                        </small>
                      </span>
                      <button
                        onClick={() =>
                          setClients((xs) =>
                            xs.map((x) =>
                              x.id === selected.id
                                ? {
                                    ...x,
                                    appointments: x.appointments.map((y) =>
                                      y.id === a.id
                                        ? {
                                            ...y,
                                            status:
                                              y.status === "Planlandı"
                                                ? "Tamamlandı"
                                                : "Planlandı",
                                          }
                                        : y,
                                    ),
                                  }
                                : x,
                            ),
                          )
                        }
                      >
                        <Pill
                          tone={a.status === "Planlandı" ? "blue" : "green"}
                        >
                          {a.status}
                        </Pill>
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="secondary wide"
                  onClick={() => setModal("appointment")}
                >
                  <CalendarPlus /> Randevu Oluştur
                </button>
              </section>
            </aside>
          )}
        </div>
      )}{" "}
      {appointments.length > 0 && (
        <Panel title="Yaklaşan Tüm Randevular">
          <div className="upcoming-list">
            {appointments.slice(0, 6).map((a) => (
              <div key={`${a.client}-${a.id}`}>
                <CalendarDays />
                <b>{a.client}</b>
                <span>{a.type}</span>
                <time>
                  {a.date} · {a.time}
                </time>
              </div>
            ))}
          </div>
        </Panel>
      )}
      {modal === "new" && (
        <ClientModal onClose={() => setModal(null)} onSave={save} />
      )}{" "}
      {modal === "edit" && selected && (
        <ClientModal
          client={selected}
          onClose={() => setModal(null)}
          onSave={save}
        />
      )}{" "}
      {modal === "appointment" && selected && (
        <AppointmentModal
          client={selected}
          onClose={() => setModal(null)}
          onSave={(a) =>
            setClients((xs) =>
              xs.map((x) =>
                x.id === selected.id
                  ? { ...x, appointments: [...x.appointments, a] }
                  : x,
              ),
            )
          }
        />
      )}
    </>
  );
}

const tl = (n: number) =>
  new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(n || 0);
function ServiceBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <span className={`service-badge ${active ? "on" : "off"}`}>
      <i>{active ? "✓" : "×"}</i>
      {label}
    </span>
  );
}

function ClientCompaniesPageV2({
  clients,
  setClients,
  onSaveClient,
  onDeleteClient,
  onCreateTasks,
}: {
  clients: ClientCompany[];
  setClients: React.Dispatch<React.SetStateAction<ClientCompany[]>>;
  onSaveClient: (client: ClientCompany) => Promise<void>;
  onDeleteClient: (client: ClientCompany) => Promise<void>;
  onCreateTasks: (client: ClientCompany) => void;
}) {
  const [modal, setModal] = useState<"new" | "edit" | "appointment" | null>(
    null,
  );
  const [selectedId, setSelectedId] = useState<number | null>(
    clients[0]?.id || null,
  );
  const [query, setQuery] = useState("");
  const selected = clients.find((c) => c.id === selectedId);
  const visible = clients.filter((c) =>
    `${c.name} ${c.sector} ${c.contact}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const monthly = clients.reduce((s, c) => s + Number(c.monthlyFee || 0), 0);
  const remaining = clients.reduce(
    (s, c) => s + Math.max(0, (c.monthlyShoots || 0) - (c.usedShoots || 0)),
    0,
  );
  const save = (row: ClientCompany) => onSaveClient(row);
  const changeShootQuota = (c: ClientCompany, n: number) =>
    setClients((xs) =>
      xs.map((x) =>
        x.id === c.id
          ? {
              ...x,
              usedShoots: Math.max(
                0,
                Math.min(x.monthlyShoots || 0, (x.usedShoots || 0) + n),
              ),
            }
          : x,
      ),
    );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Müşteri Firmalar & Paketler</h1>
          <p>
            Aylık hizmetleri, içerik adetlerini, yayın günlerini ve çekim
            haklarını yönetin.
          </p>
        </div>
        <button className="primary" onClick={() => setModal("new")}>
          <Plus /> Firma Ekle
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Aylık Sözleşme"
          value={tl(monthly)}
          note={`${clients.filter((x) => x.status === "Aktif").length} aktif firma`}
          icon={<BadgeDollarSign />}
        />
        <Kpi
          label="Meta Ads"
          value={String(clients.filter((x) => x.metaAds).length)}
          note="Yönetilecek hesap"
          tone="violet"
          icon={<Megaphone />}
        />
        <Kpi
          label="Haftalık İçerik"
          value={String(
            clients.reduce(
              (s, c) =>
                s +
                (c.weeklyPosts || 0) +
                (c.weeklyReels || 0) +
                (c.weeklyBlogs || 0),
              0,
            ),
          )}
          note="Post + Reels + Blog"
          icon={<ClipboardList />}
        />
        <Kpi
          label="Kalan Çekim"
          value={String(remaining)}
          note="Bu ay kullanılabilir"
          tone="green"
          icon={<Camera />}
        />
      </div>
      <div className="client-toolbar">
        <label>
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Firma, sektör veya yetkili ara…"
          />
        </label>
        <Pill tone="blue">{visible.length} firma</Pill>
      </div>
      <div className="client-layout">
        <div className="client-card-grid">
          {visible.map((c) => {
            const next = c.appointments
              ?.filter((a) => a.status === "Planlandı")
              .sort((a, b) =>
                `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`),
              )[0];
            return (
              <article
                className={`client-card package-card ${selectedId === c.id ? "selected" : ""}`}
                key={c.id}
                onClick={() => setSelectedId(c.id)}
              >
                <header>
                  <span className="company-avatar">
                    {c.name
                      .split(" ")
                      .map((x) => x[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <div>
                    <h3>{c.name}</h3>
                    <small>
                      {c.sector} · {c.contact}
                    </small>
                  </div>
                  <Pill tone={c.status === "Aktif" ? "green" : "amber"}>
                    {c.status}
                  </Pill>
                </header>
                <div className="monthly-price">
                  <small>Aylık ödeme</small>
                  <strong>{tl(c.monthlyFee || 0)}</strong>
                </div>
                <div className="service-badges">
                  <ServiceBadge active={!!c.metaAds} label="Meta Ads" />
                  <ServiceBadge active={!!c.googleAds} label="Google Ads" />
                  <ServiceBadge
                    active={!!c.videoShooting}
                    label="Video Çekimi"
                  />
                  <ServiceBadge active={!!c.website} label="Web Sitesi" />
                  <ServiceBadge active={c.myBusinessEnabled ?? (c.monthlyGmbPosts || 0) > 0} label="My Business" />
                </div>
                <div className="content-summary">
                  <span>
                    <b>{c.dailyStories || 0}</b>
                    <small>Görsel Story / gün</small>
                  </span>
                  <span>
                    <b>{c.dailyVideoStories || 0}</b>
                    <small>Video Story / gün</small>
                  </span>
                  <span>
                    <b>{c.weeklyPosts || 0}</b>
                    <small>Post / hafta</small>
                  </span>
                  <span>
                    <b>{c.weeklyReels || 0}</b>
                    <small>Reels / hafta</small>
                  </span>
                  <span>
                    <b>{c.weeklyBlogs || 0}</b>
                    <small>Blog / hafta</small>
                  </span>
                  <span>
                    <b>{c.monthlyGmbPosts || 0}</b>
                    <small>Google İşletme / ay</small>
                  </span>
                  <span>
                    <b>{c.monthlyPostDesigns || 0}</b>
                    <small>Post tasarımı / ay</small>
                  </span>
                  <span>
                    <b>{c.monthlyStoryDesigns || 0}</b>
                    <small>Story tasarımı / ay</small>
                  </span>
                </div>
                <div className="shoot-summary">
                  <Camera />
                  <span>
                    <b>
                      {Math.max(
                        0,
                        (c.monthlyShoots || 0) - (c.usedShoots || 0),
                      )}{" "}
                      çekim kaldı
                    </b>
                    <small>
                      {c.usedShoots || 0}/{c.monthlyShoots || 0} kullanıldı ·{" "}
                      {c.shootDate || "Tarih yok"}
                    </small>
                  </span>
                </div>
                {next && (
                  <div className="next-appointment">
                    <CalendarDays />
                    <span>
                      <b>Sonraki randevu</b>
                      <small>
                        {next.date} · {next.time} · {next.type}
                      </small>
                    </span>
                  </div>
                )}
                <footer>
                  <button
                    className="secondary"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(c.id);
                      setModal("appointment");
                    }}
                  >
                    <CalendarPlus /> Randevu
                  </button>
                  <button
                    className="primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreateTasks(c);
                    }}
                  >
                    Planı Aktar
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
        {selected && (
          <aside className="client-detail package-detail">
            <div className="detail-head">
              <span className="company-avatar large">
                {selected.name
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <div>
                <h2>{selected.name}</h2>
                <p>
                  {selected.contact} · {selected.phone}
                </p>
              </div>
              <button onClick={() => setModal("edit")}>
                <Edit3 />
              </button>
              <button
                className="danger-icon"
                onClick={async () => {
                  if (confirm(`${selected.name} silinsin mi?`)) {
                    try {
                      await onDeleteClient(selected);
                      setSelectedId(null);
                    } catch {
                      window.alert("Firma silinemedi. Bağlantınızı ve Firestore erişimini kontrol edin.");
                    }
                  }
                }}
              >
                <Trash2 />
              </button>
            </div>
            <section>
              <h3>Hizmet Paketi</h3>
              <div className="detail-services">
                <ServiceBadge active={!!selected.metaAds} label="Meta Ads" />
                <ServiceBadge
                  active={!!selected.googleAds}
                  label="Google Ads"
                />
                <ServiceBadge
                  active={!!selected.videoShooting}
                  label="Video Çekimi"
                />
                <ServiceBadge
                  active={!!selected.website}
                  label="Web Sitesi (1 defa)"
                />
                <ServiceBadge
                  active={selected.myBusinessEnabled ?? (selected.monthlyGmbPosts || 0) > 0}
                  label="My Business Yayını"
                />
              </div>
              <div className="detail-fee">
                <span>Aylık alınacak</span>
                <strong>{tl(selected.monthlyFee || 0)}</strong>
              </div>
            </section>
            <section>
              <h3>Yayın Günleri</h3>
              {[
                ["Görsel Story", selected.dailyStories, selected.storyDays],
                ["Video Story", selected.dailyVideoStories || 0, selected.videoStoryDays || []],
                ["Post", selected.weeklyPosts, selected.postDays],
                ["Reels", selected.weeklyReels, selected.reelDays],
                ["Blog", selected.weeklyBlogs, selected.blogDays],
                ["Post Tasarımı / ay", selected.monthlyPostDesigns || 0, ["Her ayın 1. günü · 09:00"]],
                ["Story Tasarımı / ay", selected.monthlyStoryDesigns || 0, ["Her ayın 1. günü · 09:00"]],
                [
                  "Google My Business",
                  selected.monthlyGmbPosts,
                  selected.gmbDays,
                ],
                ["Reklam Videosu", selected.adVideos, selected.adVideoDays],
              ].map(([name, count, days]) => (
                <div className="detail-plan" key={String(name)}>
                  <b>
                    {String(name)} · {Number(count || 0)} adet
                  </b>
                  <small>
                    {Array.isArray(days) && days.length
                      ? days.join(" · ")
                      : "Gün seçilmedi"}
                  </small>
                </div>
              ))}
            </section>
            <section>
              <h3>Çekim Hakları</h3>
              <div className="shoot-counter">
                <button onClick={() => changeShootQuota(selected, -1)}>−</button>
                <strong>
                  {selected.usedShoots || 0}
                  <small> / {selected.monthlyShoots || 0}</small>
                </strong>
                <button
                  disabled={
                    (selected.usedShoots || 0) >= (selected.monthlyShoots || 0)
                  }
                  onClick={() => changeShootQuota(selected, 1)}
                >
                  +
                </button>
              </div>
              <small className="helper">
                Planlanan tarih: {selected.shootDate || "Belirlenmedi"}
              </small>
            </section>
            <section>
              <h3>Randevular</h3>
              <div className="appointment-list">
                {(!selected.appointments ||
                  selected.appointments.length === 0) && (
                  <small>Henüz randevu yok.</small>
                )}
                {selected.appointments?.map((a) => (
                  <div key={a.id}>
                    <CalendarDays />
                    <span>
                      <b>{a.type}</b>
                      <small>
                        {a.date} · {a.time}
                        <br />
                        {a.note}
                      </small>
                    </span>
                    <button
                      onClick={() =>
                        setClients((xs) =>
                          xs.map((x) =>
                            x.id === selected.id
                              ? {
                                  ...x,
                                  appointments: x.appointments.map((y) =>
                                    y.id === a.id
                                      ? {
                                          ...y,
                                          status:
                                            y.status === "Planlandı"
                                              ? "Tamamlandı"
                                              : "Planlandı",
                                        }
                                      : y,
                                  ),
                                }
                              : x,
                          ),
                        )
                      }
                    >
                      <Pill tone={a.status === "Planlandı" ? "blue" : "green"}>
                        {a.status}
                      </Pill>
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="secondary wide"
                onClick={() => setModal("appointment")}
              >
                <CalendarPlus /> Randevu Oluştur
              </button>
            </section>
          </aside>
        )}
      </div>
      {modal === "new" && (
        <ClientModal onClose={() => setModal(null)} onSave={save} />
      )}{" "}
      {modal === "edit" && selected && (
        <ClientModal
          client={selected}
          onClose={() => setModal(null)}
          onSave={save}
        />
      )}{" "}
      {modal === "appointment" && selected && (
        <AppointmentModal
          client={selected}
          onClose={() => setModal(null)}
          onSave={(a) =>
            setClients((xs) =>
              xs.map((x) =>
                x.id === selected.id
                  ? { ...x, appointments: [...(x.appointments || []), a] }
                  : x,
              ),
            )
          }
        />
      )}
    </>
  );
}

function LeadModal({
  lead,
  onClose,
  onSave,
  salesPeople = [],
}: {
  lead?: SalesLead;
  onClose: () => void;
  onSave: (x: SalesLead) => void;
  salesPeople?: string[];
}) {
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSave({
      id: lead?.id || Date.now(),
      company: String(f.get("company")),
      sector: String(f.get("sector")),
      contact: String(f.get("contact")),
      phone: String(f.get("phone")),
      website: String(f.get("website")) as SalesLead["website"],
      source: String(f.get("source")),
      assignedTo: String(f.get("assignedTo")),
      status: String(f.get("status")) as LeadStatus,
      note: String(f.get("note") || ""),
      nextCall: String(f.get("nextCall") || ""),
    });
    onClose();
  };
  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={submit}>
        <header>
          <div>
            <h2>{lead ? "Aranacak Firmayı Düzenle" : "Aranacak Firma Ekle"}</h2>
            <p>Satış personelinin arayacağı firma ve fırsat bilgileri.</p>
          </div>
          <button type="button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="form-grid">
          <label>
            Firma Adı
            <input name="company" required defaultValue={lead?.company} />
          </label>
          <label>
            Sektör
            <input name="sector" required defaultValue={lead?.sector} />
          </label>
          <label>
            Yetkili Kişi
            <input name="contact" defaultValue={lead?.contact} />
          </label>
          <label>
            Telefon
            <input name="phone" required defaultValue={lead?.phone} />
          </label>
          <label>
            Web Sitesi
            <select name="website" defaultValue={lead?.website || "Bilinmiyor"}>
              <option>Yok</option>
              <option>Var</option>
              <option>Bilinmiyor</option>
            </select>
          </label>
          <label>
            Firma Kaynağı
            <input name="source" defaultValue={lead?.source || "Google Maps"} />
          </label>
          <label>
            Satış Personeli
            <select
              name="assignedTo"
              defaultValue={lead?.assignedTo || salesPeople[0] || ""}
              required
            >
              {salesPeople.length === 0 && <option value="">Önce satış çalışanı ekleyin</option>}
              {salesPeople.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Durum
            <select name="status" defaultValue={lead?.status || "Aranmadı"}>
              {[
                "Aranmadı",
                "Arandı",
                "Görüşüldü",
                "Teklif Verildi",
                "Satış Kapandı",
                "Olumsuz",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Sonraki Arama
            <input name="nextCall" type="date" defaultValue={lead?.nextCall} />
          </label>
          <label className="full">
            Görüşme Notu
            <textarea name="note" defaultValue={lead?.note} />
          </label>
        </div>
        <footer>
          <button type="button" className="secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button type="submit" className="primary">Kaydet</button>
        </footer>
      </form>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function SalesLeadsPage({
  leads,
  setLeads,
  employeeOnly = false,
}: {
  leads: SalesLead[];
  setLeads: React.Dispatch<React.SetStateAction<SalesLead[]>>;
  employeeOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<SalesLead | undefined>();
  const [query, setQuery] = useState("");
  const visible = leads.filter(
    (x) =>
      (!employeeOnly || x.assignedTo === "Caner Aksoy") &&
      `${x.company} ${x.sector} ${x.contact}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const save = (row: SalesLead) =>
    setLeads((xs) =>
      xs.some((x) => x.id === row.id)
        ? xs.map((x) => (x.id === row.id ? row : x))
        : [row, ...xs],
    );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{employeeOnly ? "Satış Aramalarım" : "Satış Havuzu"}</h1>
          <p>
            Aranacak firmaları satış personeline atayın ve görüşme sonucunu
            takip edin.
          </p>
        </div>
        <button
          className="primary"
          onClick={() => {
            setEdit(undefined);
            setOpen(true);
          }}
        >
          <Plus /> Firma Ekle
        </button>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Aranacak"
          value={String(visible.filter((x) => x.status === "Aranmadı").length)}
          note="İlk temas bekliyor"
          icon={<Phone />}
        />
        <Kpi
          label="Görüşülen"
          value={String(
            visible.filter((x) =>
              ["Arandı", "Görüşüldü", "Teklif Verildi"].includes(x.status),
            ).length,
          )}
          note="Takipte"
          tone="amber"
          icon={<Users />}
        />
        <Kpi
          label="Web Sitesi Yok"
          value={String(visible.filter((x) => x.website === "Yok").length)}
          note="Satış fırsatı"
          tone="violet"
          icon={<Globe2 />}
        />
        <Kpi
          label="Satış Kapandı"
          value={String(
            visible.filter((x) => x.status === "Satış Kapandı").length,
          )}
          note="Kazanılan firma"
          tone="green"
          icon={<Handshake />}
        />
      </div>
      <div className="client-toolbar">
        <label>
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Firma veya yetkili ara…"
          />
        </label>
        <Pill tone="blue">{visible.length} fırsat</Pill>
      </div>
      <Panel title="Aranacak Firmalar">
        <div className="lead-table">
          <div className="lead-head">
            <span>Firma</span>
            <span>Telefon / Yetkili</span>
            <span>Web Sitesi</span>
            <span>Satış Personeli</span>
            <span>Durum</span>
            <span>Sonraki Arama</span>
            <span>İşlem</span>
          </div>
          {visible.map((l) => (
            <div key={l.id}>
              <span>
                <b>{l.company}</b>
                <small>
                  {l.sector} · {l.source}
                </small>
              </span>
              <span>
                <b>{l.phone}</b>
                <small>{l.contact || "Yetkili bilinmiyor"}</small>
              </span>
              <Pill
                tone={
                  l.website === "Yok"
                    ? "red"
                    : l.website === "Var"
                      ? "green"
                      : "gray"
                }
              >
                {l.website}
              </Pill>
              <span>{l.assignedTo}</span>
              <select
                className={`lead-status status-${l.status.replaceAll(" ", "").toLowerCase()}`}
                value={l.status}
                onChange={(e) =>
                  setLeads((xs) =>
                    xs.map((x) =>
                      x.id === l.id
                        ? { ...x, status: e.target.value as LeadStatus }
                        : x,
                    ),
                  )
                }
              >
                {[
                  "Aranmadı",
                  "Arandı",
                  "Görüşüldü",
                  "Teklif Verildi",
                  "Satış Kapandı",
                  "Olumsuz",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <span>
                <b>{l.nextCall || "Tarih yok"}</b>
                <small>{l.note || "Not yok"}</small>
              </span>
              <span className="row-actions">
                <button
                  onClick={() => {
                    setEdit(l);
                    setOpen(true);
                  }}
                >
                  <Edit3 />
                </button>
                <button
                  className="danger-icon"
                  onClick={() =>
                    confirm("Firma satış havuzundan silinsin mi?") &&
                    setLeads((x) => x.filter((y) => y.id !== l.id))
                  }
                >
                  <Trash2 />
                </button>
              </span>
            </div>
          ))}
        </div>
      </Panel>
      {open && (
        <LeadModal lead={edit} onClose={() => setOpen(false)} onSave={save} salesPeople={[]} />
      )}
    </>
  );
}

function BulkLeadModal({
  onClose,
  onImport,
  salesPeople,
}: {
  onClose: () => void;
  onImport: (rows: SalesLead[]) => void;
  salesPeople: string[];
}) {
  const [raw, setRaw] = useState(
    "Firma Adı\tTelefon\tSektör\tKonum\tYetkili\tE-posta\tWeb Sitesi\n",
  );
  const [preview, setPreview] = useState<SalesLead[]>([]);
  const assignees = salesPeople.length
    ? salesPeople
    : ["Satış Uzmanı atanmadı"];
  const parse = (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!lines.length) return [];
    const delimiter = lines[0].includes("\t")
      ? "\t"
      : lines[0].includes(";")
        ? ";"
        : lines[0].includes("|")
          ? "|"
          : ",";
    const cells = lines.map((line) =>
      line.split(delimiter).map((x) => x.trim().replace(/^"|"$/g, "")),
    );
    const normalized = cells[0].map((x) => x.toLocaleLowerCase("tr-TR"));
    const hasHeader = normalized.some(
      (x) => x.includes("firma") || x.includes("telefon"),
    );
    const find = (terms: string[], fallback: number) => {
      const i = normalized.findIndex((x) => terms.some((t) => x.includes(t)));
      return i >= 0 ? i : fallback;
    };
    const idx = {
      company: find(["firma", "şirket", "sirket"], 0),
      phone: find(["telefon", "gsm"], 1),
      sector: find(["sektör", "sektor"], 2),
      location: find(["konum", "ilçe", "ilce", "şehir", "sehir"], 3),
      contact: find(["yetkili", "kişi", "kisi"], 4),
      email: find(["e-posta", "eposta", "mail"], 5),
      website: find(["web", "site"], 6),
    };
    return cells
      .slice(hasHeader ? 1 : 0)
      .map((r, i) => {
        const web = (r[idx.website] || "").toLocaleLowerCase("tr-TR");
        return {
          id: Date.now() + i,
          company: r[idx.company] || "",
          phone: r[idx.phone] || "",
          sector: r[idx.sector] || "Belirtilmedi",
          location: r[idx.location] || "",
          contact: r[idx.contact] || "",
          email: r[idx.email] || "",
          website: (web.includes("yok") || web === "hayır"
            ? "Yok"
            : web.includes("var") || web === "evet"
              ? "Var"
              : "Bilinmiyor") as SalesLead["website"],
          source: "Toplu Aktarım",
          assignedTo: assignees[i % assignees.length],
          status: "Aranmadı" as LeadStatus,
          note: "",
          nextCall: "",
        };
      })
      .filter((x) => x.company);
  };
  const prepare = () => setPreview(parse(raw));
  const file = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    setRaw(text);
    setPreview(parse(text));
  };
  return (
    <div className="modal-backdrop">
      <div className="modal bulk-modal">
        <header>
          <div>
            <h2>Toplu Firma Aktarımı</h2>
            <p>Excel’den kopyalayıp yapıştırın veya CSV dosyası yükleyin.</p>
          </div>
          <button onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="bulk-help">
          <FileSpreadsheet />
          <div>
            <b>Sütun sırası</b>
            <small>
              Firma Adı · Telefon · Sektör · Konum · Yetkili · E-posta · Web
              Sitesi
            </small>
          </div>
          <label className="secondary">
            <Upload /> CSV Seç
            <input type="file" accept=".csv,.txt" onChange={file} />
          </label>
        </div>
        <textarea
          className="bulk-textarea"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setPreview([]);
          }}
          placeholder="Excel satırlarını buraya yapıştırın…"
        />
        <div className="distribution-note">
          <Users />
          <span>
            <b>Otomatik dağıtım açık</b>
            <small>
              Firmalar satış personellerine sırayla ve eşit olarak atanır.
            </small>
          </span>
        </div>
        {preview.length > 0 && (
          <div className="bulk-preview">
            <header>
              <b>{preview.length} firma hazır</b>
              <span>
                {preview.filter((x) => x.website === "Yok").length} web sitesi
                olmayan
              </span>
            </header>
            {preview.slice(0, 6).map((x) => (
              <div key={x.id}>
                <b>{x.company}</b>
                <span>{x.phone}</span>
                <span>{x.sector}</span>
                <span>{x.location}</span>
                <Pill tone="blue">{x.assignedTo}</Pill>
              </div>
            ))}
            {preview.length > 6 && (
              <small>+{preview.length - 6} firma daha</small>
            )}
          </div>
        )}
        <footer>
          <button className="secondary" onClick={prepare}>
            Ön İzleme
          </button>
          <button
            className="primary"
            disabled={!preview.length}
            onClick={() => {
              onImport(preview);
              onClose();
            }}
          >
            <Upload /> {preview.length || 0} Firmayı Aktar
          </button>
        </footer>
      </div>
    </div>
  );
}

function SalesLeadsPageV2({
  leads,
  setLeads,
  salesPeople,
  employeeOnly = false,
  assignedPerson = "",
  onAdded,
}: {
  leads: SalesLead[];
  setLeads: React.Dispatch<React.SetStateAction<SalesLead[]>>;
  salesPeople: string[];
  employeeOnly?: boolean;
  assignedPerson?: string;
  onAdded: (rows: SalesLead[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [edit, setEdit] = useState<SalesLead | undefined>();
  const [query, setQuery] = useState("");
  const visible = leads.filter(
    (x) =>
      (!employeeOnly || x.assignedTo === assignedPerson) &&
      `${x.company} ${x.sector} ${x.contact} ${x.location || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const save = (row: SalesLead) => {
    const isNew = !leads.some((x) => x.id === row.id);
    setLeads((xs) =>
      isNew ? [row, ...xs] : xs.map((x) => (x.id === row.id ? row : x)),
    );
    if (isNew) onAdded([row]);
  };
  const importRows = (rows: SalesLead[]) => {
    setLeads((xs) => [...rows, ...xs]);
    onAdded(rows);
  };
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{employeeOnly ? "Satış Aramalarım" : "Satış Havuzu"}</h1>
          <p>
            {employeeOnly
              ? "Size atanan firmaları arayın ve görüşme sonucunu kaydedin."
              : "Firmaları toplu ekleyin, otomatik dağıtın ve satış sürecini izleyin."}
          </p>
        </div>
        <div className="page-actions">
          {!employeeOnly && (
            <button className="secondary" onClick={() => setBulk(true)}>
              <Upload /> Toplu Firma Ekle
            </button>
          )}
          <button
            className="primary"
            onClick={() => {
              setEdit(undefined);
              setOpen(true);
            }}
          >
            <Plus /> Firma Ekle
          </button>
        </div>
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Aranacak"
          value={String(visible.filter((x) => x.status === "Aranmadı").length)}
          note="İlk temas bekliyor"
          icon={<Phone />}
        />
        <Kpi
          label="Görüşülen"
          value={String(
            visible.filter((x) =>
              ["Arandı", "Görüşüldü", "Teklif Verildi"].includes(x.status),
            ).length,
          )}
          note="Takipte"
          tone="amber"
          icon={<Users />}
        />
        <Kpi
          label="Web Sitesi Yok"
          value={String(visible.filter((x) => x.website === "Yok").length)}
          note="Öncelikli fırsat"
          tone="violet"
          icon={<Globe2 />}
        />
        <Kpi
          label="Satış Kapandı"
          value={String(
            visible.filter((x) => x.status === "Satış Kapandı").length,
          )}
          note="Kazanılan firma"
          tone="green"
          icon={<Handshake />}
        />
      </div>
      <div className="client-toolbar">
        <label>
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Firma, sektör veya konum ara…"
          />
        </label>
        <Pill tone="blue">{visible.length} fırsat</Pill>
      </div>
      <Panel title="Aranacak Firmalar">
        <div className="lead-table lead-table-wide">
          <div className="lead-head">
            <span>Firma / Konum</span>
            <span>Telefon / Yetkili</span>
            <span>Web</span>
            <span>Satış Personeli</span>
            <span>Durum</span>
            <span>Takip / Not</span>
            <span>İşlem</span>
          </div>
          {visible.map((l) => (
            <div key={l.id}>
              <span>
                <b>{l.company}</b>
                <small>
                  <MapPin /> {l.location || "Konum yok"} · {l.sector}
                </small>
              </span>
              <span>
                <b>{l.phone}</b>
                <small>
                  {l.contact || "Yetkili yok"}
                  {l.email ? ` · ${l.email}` : ""}
                </small>
              </span>
              <Pill
                tone={
                  l.website === "Yok"
                    ? "red"
                    : l.website === "Var"
                      ? "green"
                      : "gray"
                }
              >
                {l.website}
              </Pill>
              <span>{l.assignedTo}</span>
              <select
                className={`lead-status status-${l.status.replaceAll(" ", "").toLowerCase()}`}
                value={l.status}
                onChange={(e) =>
                  setLeads((xs) =>
                    xs.map((x) =>
                      x.id === l.id
                        ? { ...x, status: e.target.value as LeadStatus }
                        : x,
                    ),
                  )
                }
              >
                {[
                  "Aranmadı",
                  "Arandı",
                  "Görüşüldü",
                  "Teklif Verildi",
                  "Satış Kapandı",
                  "Olumsuz",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <span>
                <b>{l.nextCall || "Tarih yok"}</b>
                <small>{l.note || "Henüz görüşme notu yok"}</small>
              </span>
              <span className="row-actions">
                <button
                  onClick={() => {
                    setEdit(l);
                    setOpen(true);
                  }}
                >
                  <Edit3 />
                </button>
                {!employeeOnly && (
                  <button
                    className="danger-icon"
                    onClick={() =>
                      confirm("Firma silinsin mi?") &&
                      setLeads((x) => x.filter((y) => y.id !== l.id))
                    }
                  >
                    <Trash2 />
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      </Panel>
      {open && (
        <LeadModal lead={edit} onClose={() => setOpen(false)} onSave={save} salesPeople={salesPeople} />
      )}{" "}
      {bulk && (
        <BulkLeadModal
          onClose={() => setBulk(false)}
          onImport={importRows}
          salesPeople={salesPeople}
        />
      )}
    </>
  );
}

const formatMinutes = (minutes: number) =>
  `${Math.floor(minutes / 60)} sa ${minutes % 60} dk`;
const formatWorkSeconds = (seconds: number) =>
  `${Math.floor(seconds / 3600)} sa ${Math.floor((seconds % 3600) / 60)} dk`;
const recentDateKeys = (days: number) => Array.from({ length: days }, (_, index) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - index);
  return date.toISOString().slice(0, 10);
});
const rangeWorkSeconds = (history: Record<string, WorkRecord>, current: WorkRecord | undefined, days: number) =>
  recentDateKeys(days).reduce((total, date) => {
    const record = history[date] || (current?.workDate === date ? current : undefined);
    return total + (record?.seconds || 0);
  }, 0);

function WorkTrackingAdminPage({
  captureRequest,
  onRequestCapture,
  workRecords,
  workHistory,
  screenCaptures,
}: {
  captureRequest: CaptureRequest | null;
  onRequestCapture: (member: string) => void;
  workRecords: Record<string, WorkRecord>;
  workHistory: WorkHistory;
  screenCaptures: ScreenCapture[];
}) {
  const [selected, setSelected] = useState("");
  const [rangeDays, setRangeDays] = useState<1 | 3 | 7>(1);
  const activity = Object.entries(workRecords).map(([uid, record], index) => ({
    id: index + 1, uid, member: record.employeeName || record.employeeEmail || `Çalışan ${index + 1}`,
    role: record.staffRole || "Çalışan", status: record.status, todayMinutes: Math.floor((record.seconds || 0) / 60),
    weekMinutes: Math.floor(rangeWorkSeconds(workHistory[uid] || {}, record, rangeDays) / 60), activityRate: record.status === "Çalışıyor" ? 100 : 0,
    lastCapture: screenCaptures.find((capture) => capture.employeeId === uid)?.capturedAt || "", currentTask: "Aktif mesai", device: "Bilgisayar",
  }));
  const current = activity.find((x) => x.uid === selected) || activity[0];
  if (!current) {
    return (
      <>
        <div className="page-title">
          <div>
            <h1>Mesai & Ekran Takibi</h1>
            <p>Çalışanlar mesai başlattığında süre ve ekran kayıtları burada görünür.</p>
          </div>
          <div className="privacy-badge"><Lock /> Kişisel cihaz · Yalnızca aktif mesaide</div>
        </div>
        <div className="kpi-grid">
          <Kpi label="Şu An Çalışan" value="0" note="Canlı mesai açık" tone="green" icon={<Activity />} />
          <Kpi label="Bugünkü Toplam" value="0 sa 0 dk" note="Tüm ekip" icon={<Clock3 />} />
          <Kpi label="Ortalama Aktiflik" value="%0" note="Klavye ve fare özeti" tone="violet" icon={<Zap />} />
          <Kpi label="Son Kayıt" value="—" note="Henüz kayıt yok" tone="amber" icon={<Monitor />} />
        </div>
        <Panel title="Çalışan Mesaileri"><div className="empty-state"><p>Henüz mesai kaydı bulunmuyor.</p></div></Panel>
      </>
    );
  }
  const captures = screenCaptures.filter((capture) => capture.employeeId === current.uid);
  const totalToday = activity.reduce(
    (sum, x) => sum + x.todayMinutes,
    0,
  );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Mesai & Ekran Takibi</h1>
          <p>
            Uzaktan ekibin mesai sürelerini ve 15 dakikalık çalışma kayıtlarını
            yönetin.
          </p>
        </div>
        <div className="privacy-badge">
          <Lock /> Kişisel cihaz · Yalnızca aktif mesaide
        </div>
      </div>
      <div className="range-tabs" aria-label="Mesai tarih aralığı">
        {([1, 3, 7] as const).map((days) => <button key={days} className={rangeDays === days ? "active" : ""} onClick={() => setRangeDays(days)}>{days === 1 ? "Son 1 gün" : days === 3 ? "Son 3 gün" : "Son 1 hafta"}</button>)}
      </div>
      <div className="kpi-grid">
        <Kpi
          label="Şu An Çalışan"
          value={String(
            activity.filter((x) => x.status === "Çalışıyor").length,
          )}
          note="Canlı mesai açık"
          tone="green"
          icon={<Activity />}
        />
        <Kpi
          label="Bugünkü Toplam"
          value={formatMinutes(totalToday)}
          note="Tüm ekip"
          icon={<Clock3 />}
        />
        <Kpi
          label="Ortalama Aktiflik"
          value={`%${activity.length ? Math.round(activity.reduce((s, x) => s + x.activityRate, 0) / activity.length) : 0}`}
          note="Klavye ve fare özeti"
          tone="violet"
          icon={<Zap />}
        />
        <Kpi
          label="Son Kayıt"
          value={screenCaptures[0] ? new Date(screenCaptures[0].capturedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "—"}
          note="15 dakikalık aralık"
          tone="amber"
          icon={<Monitor />}
        />
      </div>
      <div className="tracking-layout">
        <Panel title="Çalışan Mesaileri">
          <div className="work-list">
            {activity.map((item) => (
              <button
                key={item.id}
                className={current.uid === item.uid ? "selected" : ""}
                onClick={() => setSelected(item.uid)}
              >
                <span className="company-avatar">
                  {item.member
                    .split(" ")
                    .map((x) => x[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <span>
                  <b>{item.member}</b>
                  <small>
                    {item.role} · {item.device}
                  </small>
                </span>
                <span>
                  <Pill
                    tone={
                      item.status === "Çalışıyor"
                        ? "green"
                        : item.status === "Molada"
                          ? "amber"
                          : "gray"
                    }
                  >
                    {item.status}
                  </Pill>
                  <small>{formatMinutes(item.todayMinutes)}</small>
                </span>
              </button>
            ))}
          </div>
        </Panel>
        <div className="tracking-main">
          <Panel
            title={`${current.member} · Bugünkü Özet`}
            action={
              <Pill tone={current.status === "Çalışıyor" ? "green" : "amber"}>
                {current.status}
              </Pill>
            }
          >
            <div className="work-summary">
              <div>
                <small>Bugünkü mesai</small>
                <b>{formatMinutes(current.todayMinutes)}</b>
              </div>
              <div>
                <small>{rangeDays === 1 ? "Son 1 gün" : rangeDays === 3 ? "Son 3 gün" : "Son 1 hafta"}</small>
                <b>{formatMinutes(current.weekMinutes)}</b>
              </div>
              <div>
                <small>Aktiflik</small>
                <b>%{current.activityRate}</b>
              </div>
              <div>
                <small>Son görüntü</small>
                <b>{current.lastCapture}</b>
              </div>
            </div>
            <div className="current-work">
              <Activity />
              <span>
                <small>Üzerinde çalışıyor</small>
                <b>{current.currentTask}</b>
              </span>
            </div>
            <div className="instant-capture">
              <span>
                <b>İsteğe bağlı ekran görüntüsü</b>
                <small>
                  Çalışana görünür bildirim gider ve işlem denetim kaydına
                  yazılır.
                </small>
              </span>
              <button
                className="primary"
                disabled={current.status === "Çevrimdışı"}
                onClick={() => onRequestCapture(current.member)}
              >
                <Camera /> Şimdi İste
              </button>
            </div>
            {captureRequest?.member === current.member && (
              <div className="request-result">
                <Bell />
                <span>
                  <b>Talep: {captureRequest.status}</b>
                  <small>
                    {captureRequest.requestedAt} · {captureRequest.requestedBy}
                  </small>
                </span>
                <Pill
                  tone={captureRequest.status === "Alındı" ? "green" : "amber"}
                >
                  {captureRequest.status}
                </Pill>
              </div>
            )}
          </Panel>
          <Panel title={`${current.member} · Günlük Mesai Geçmişi`}>
            <div className="work-history-list">
              {recentDateKeys(rangeDays).map((date) => {
                const record = workHistory[current.uid]?.[date] || (workRecords[current.uid]?.workDate === date ? workRecords[current.uid] : undefined);
                return <div key={date}><span><b>{new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</b><small>{record?.status || "Kayıt yok"}</small></span><strong>{formatWorkSeconds(record?.seconds || 0)}</strong></div>;
              })}
            </div>
          </Panel>
          <Panel
            title="Ekran Görüntüsü Zaman Çizelgesi"
            action={
              <span className="capture-note">
                <Eye /> Yönetici erişimi
              </span>
            }
          >
            <div className="capture-grid">
              {captures.map((capture) => (
                <article key={capture.id}>
                  <div className="capture-preview capture-blue">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={capture.url} alt={`${capture.employeeName} ekran kaydı`} />
                  </div>
                  <footer>
                    <span>
                      <b>{new Date(capture.capturedAt).toLocaleString("tr-TR")}</b>
                      <small>{capture.employeeName} · Otomatik 15 dakikalık kayıt</small>
                    </span>
                    <Pill tone="green">Şifreli</Pill>
                  </footer>
                </article>
              ))}
              {captures.length === 0 && <div className="empty-state"><p>Bu çalışan için henüz ekran görüntüsü gelmedi.</p></div>}
            </div>
          </Panel>
        </div>
      </div>
      <Panel title="Takip ve Gizlilik Ayarları">
        <div className="tracking-settings">
          <div>
            <Monitor />
            <span>
              <b>15 dakikada bir ekran görüntüsü</b>
              <small>
                Yalnızca çalışan mesaiyi başlattığında; uygulamada görünür uyarı
                bulunur.
              </small>
            </span>
            <Pill tone="green">Aktif</Pill>
          </div>
          <div>
            <Lock />
            <span>
              <b>7 gün otomatik saklama</b>
              <small>Süre dolunca görüntüler kalıcı olarak silinir.</small>
            </span>
            <Pill tone="blue">7 gün</Pill>
          </div>
          <div>
            <ShieldCheck />
            <span>
              <b>Kişisel alan koruması</b>
              <small>
                Banka, parola yöneticisi ve gizli pencere gibi uygulamalar
                yakalanmaz.
              </small>
            </span>
            <Pill tone="green">Aktif</Pill>
          </div>
          <div>
            <Activity />
            <span>
              <b>4 dakika hareketsizlik uyarısı</b>
              <small>
                Mouse ve klavye birlikte hareketsizse 30 saniyelik doğrulama
                gösterilir.
              </small>
            </span>
            <Pill tone="amber">4 dk + 30 sn</Pill>
          </div>
        </div>
      </Panel>
      <Panel title="Hareketsizlik & Denetim Kayıtları">
        <div className="idle-log">
          <div>
            <AlertCircle />
            <span>
              <b>Zeynep Kaya · Hareketsizlik uyarısı</b>
              <small>
                Bugün 13:22 · 4 dakika giriş algılanmadı · Çalışan “Buradayım”
                dedi
              </small>
            </span>
            <Pill tone="green">Devam etti</Pill>
          </div>
          <div>
            <Pause />
            <span>
              <b>Mert Güneş · Mesai otomatik duraklatıldı</b>
              <small>
                Bugün 12:08 · Uyarıya 30 saniye içinde cevap verilmedi · Firma
                sahibine bildirildi
              </small>
            </span>
            <Pill tone="amber">Duraklatıldı</Pill>
          </div>
          {captureRequest && (
            <div>
              <Camera />
              <span>
                <b>{captureRequest.member} · Anlık ekran talebi</b>
                <small>
                  {captureRequest.requestedAt} · Talep eden:{" "}
                  {captureRequest.requestedBy} · Çalışana bildirildi
                </small>
              </span>
              <Pill
                tone={captureRequest.status === "Alındı" ? "green" : "blue"}
              >
                {captureRequest.status}
              </Pill>
            </div>
          )}
        </div>
      </Panel>
    </>
  );
}

function EmployeeTimeTracker({
  status,
  seconds,
  totalSeconds,
  workHistory,
  onChangeStatus,
  person,
  lastCaptureAt,
  nextCaptureAt,
  captureError,
  captureActive,
  captureRequired,
  captureRequesting,
  onEnableCapture,
  captureRequest,
  onCaptureResponse,
}: {
  status: WorkStatus;
  seconds: number;
  totalSeconds: number;
  workHistory: Record<string, WorkRecord>;
  onChangeStatus: (status: WorkStatus) => void;
  person: string;
  lastCaptureAt: string;
  nextCaptureAt: string;
  captureError: string;
  captureActive: boolean;
  captureRequired: boolean;
  captureRequesting: boolean;
  onEnableCapture: () => void;
  captureRequest: CaptureRequest | null;
  onCaptureResponse: (status: CaptureRequest["status"]) => void;
}) {
  const [rangeDays, setRangeDays] = useState<1 | 3 | 7>(1);
  const clock = [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
  const totalClock = [
    Math.floor(totalSeconds / 3600),
    Math.floor((totalSeconds % 3600) / 60),
    totalSeconds % 60,
  ].map((x) => String(x).padStart(2, "0")).join(":");
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Mesai Takibim</h1>
          <p>
            Mesainizi yalnızca çalışırken başlatın; mola ve bitişleri buradan
            yönetin.
          </p>
        </div>
        <div className={`live-indicator ${captureActive ? "on" : ""}`}>
          <i /> {captureActive ? "Ekran takibi açık" : status === "Çalışıyor" ? captureRequired ? "Mesai açık · paylaşım bekleniyor" : "Mesai açık · ekran isteğe bağlı" : status}
        </div>
      </div>
      {captureRequest?.member === person &&
        captureRequest.status === "Bekliyor" && (
          <div className="capture-request-banner">
            <Camera />
            <span>
              <b>Firma sahibi anlık ekran görüntüsü istedi</b>
              <small>
                Talep görünür ve kayıtlıdır. Korunan bir ekran açıksa paylaşımı
                engelleyebilirsin.
              </small>
            </span>
            <button
              className="primary"
              onClick={() => onCaptureResponse("Alındı")}
            >
              Şimdi Paylaş
            </button>
            <button
              className="secondary"
              onClick={() => onCaptureResponse("Korunan ekran")}
            >
              Korunan Ekran Açık
            </button>
          </div>
        )}
      {status === "Çalışıyor" && (
        <div className="idle-policy-note">
          <Activity />
          <span>
            <b>Aktivite denetimi açık</b>
            <small>
              Mouse ve klavye 4 dakika boyunca birlikte kullanılmazsa
              “Buradayım” uyarısı gösterilir. 30 saniye cevap verilmezse mesai
              duraklatılır ve firma sahibine bildirilir.
            </small>
          </span>
        </div>
      )}
      <div className="employee-tracker">
        <section className="timer-card">
          <IconBox tone={status === "Çalışıyor" ? "green" : "gray"}>
            <Clock3 />
          </IconBox>
          <small>Bugünkü çalışma süren</small>
          <strong>{clock}</strong>
          <small>Toplam kayıtlı mesain: <b>{totalClock}</b></small>
          <Pill
            tone={
              status === "Çalışıyor"
                ? "green"
                : status === "Molada"
                  ? "amber"
                  : "gray"
            }
          >
            {status}
          </Pill>
          <div className="timer-actions">
            {status !== "Çalışıyor" && (
              <button
                className="primary"
                onClick={() => onChangeStatus("Çalışıyor")}
              >
                <Play />{" "}
                {status === "Molada" ? "Mesaiye Devam Et" : "Mesaiyi Başlat"}
              </button>
            )}
            {status === "Çalışıyor" && (
              <button className="secondary" onClick={() => onChangeStatus("Molada")}>
                <Pause /> Mola Ver
              </button>
            )}
            <button
              className="end-work"
              disabled={status === "Çevrimdışı"}
              onClick={() => onChangeStatus("Çevrimdışı")}
            >
              <Square /> Mesaiyi Bitir
            </button>
          </div>
        </section>
        <section className="capture-status">
          <div className="monitor-visual">
            <Monitor />
            <span>
              <i /> Takip durumu görünür
            </span>
          </div>
          <h2>Kişisel bilgisayarın korunuyor</h2>
          <p>{captureRequired
            ? "Firma sahibi bu hesap için ekran paylaşımını etkinleştirdi. Görüntü yalnızca aktif mesai sırasında yaklaşık 15 dakikada bir alınır."
            : "Bu hesap için düzenli ekran paylaşımı zorunlu değil. Firma sahibi anlık görüntü isterse uygulamada açık bir talep görürsün."}</p>
          <div className="next-capture">
            <span>
              <small>Son ekran kaydı</small>
              <b>{lastCaptureAt || "—"}</b>
            </span>
            <span>
              <small>Sonraki kayıt</small>
              <b>{status === "Çalışıyor" ? nextCaptureAt || "15 dk içinde" : "—"}</b>
            </span>
            <span>
              <small>Saklama süresi</small>
              <b>7 gün</b>
            </span>
          </div>
        </section>
      </div>
      <Panel title="Bugünkü Hareketlerin">
        <div className="my-work-timeline">
          {([] as string[][]).map(([time, title, note]) => (
            <div key={time}>
              <time>{time}</time>
              <i />
              <span>
                <b>{title}</b>
                <small>{note}</small>
              </span>
            </div>
          ))}
          <div className="empty-state"><p>Bugün için hareket kaydı yok.</p></div>
        </div>
      </Panel>
      {captureRequired && captureError && <div className="idle-policy-note"><AlertCircle /><span><b>Ekran paylaşımı gerekli</b><small>{captureError}</small></span>{status === "Çalışıyor" && <button className="primary" disabled={captureRequesting} onClick={onEnableCapture}><Monitor /> {captureRequesting ? "İzin bekleniyor…" : "Paylaşımı Aç"}</button>}</div>}
      <Panel title="Mesai Geçmişim">
        <div className="range-tabs" aria-label="Mesai tarih aralığı">
          {([1, 3, 7] as const).map((days) => <button key={days} className={rangeDays === days ? "active" : ""} onClick={() => setRangeDays(days)}>{days === 1 ? "Son 1 gün" : days === 3 ? "Son 3 gün" : "Son 1 hafta"}</button>)}
        </div>
        <div className="history-total"><small>Seçili dönem toplamı</small><strong>{formatWorkSeconds(rangeWorkSeconds(workHistory, undefined, rangeDays))}</strong></div>
        <div className="work-history-list">
          {recentDateKeys(rangeDays).map((date) => { const record = workHistory[date]; return <div key={date}><span><b>{new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</b><small>{record?.status || "Kayıt yok"}</small></span><strong>{formatWorkSeconds(record?.seconds || 0)}</strong></div>; })}
        </div>
      </Panel>
    </>
  );
}

function NotificationsPage({
  items,
  role,
  person,
  onRead,
  onDelete,
}: {
  items: TeamNotification[];
  role: Role;
  person: string;
  onRead: (id: number) => void;
  onDelete: (ids: number[]) => void;
}) {
  const visible =
    role === "owner" ? items : items.filter((x) => x.recipient === person);
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{role === "owner" ? "Bildirim Merkezi" : "Bildirimler"}</h1>
          <p>Yeni firma, görev ataması ve satış dağıtımı bildirimleri.</p>
        </div>
        <div className="page-actions">
          <Pill tone="blue">{visible.filter((x) => !x.read).length} yeni</Pill>
          {visible.length > 0 && (
            <button className="danger-button" onClick={() => {
              if (confirm(`${visible.length} bildirim silinsin mi?`)) onDelete(visible.map((item) => item.id));
            }}><Trash2 size={16} /> Görünenleri Toplu Sil</button>
          )}
        </div>
      </div>
      <Panel title="Ekip Bildirimleri">
        <div className="team-notifications">
          {visible.length === 0 && (
            <div className="empty-state">
              <IconBox>
                <Bell />
              </IconBox>
              <h3>Yeni bildirim yok</h3>
            </div>
          )}
          {visible.map((n) => (
            <article className={n.read ? "" : "unread"} key={n.id}>
              <IconBox tone={n.read ? "gray" : "blue"}>
                <Bell />
              </IconBox>
              <div>
                <b>{n.title}</b>
                <p>{n.message}</p>
                <small>
                  {n.recipient} · {n.createdAt}
                </small>
              </div>
              <div>
                <button className="secondary" onClick={() => onRead(n.id)}>
                  {n.read ? "Okundu" : "Okundu İşaretle"}
                </button>
                <button className="danger-icon" aria-label={`${n.title} bildirimini sil`} onClick={() => onDelete([n.id])}>
                  <Trash2 />
                </button>
                <a
                  className="mail-button"
                  href={`mailto:${n.email}?subject=${encodeURIComponent(n.title)}&body=${encodeURIComponent(n.message)}`}
                >
                  <Mail /> E-posta Hazırla
                </a>
              </div>
            </article>
          ))}
        </div>
      </Panel>
    </>
  );
}

function SimplePage({ title, session }: { title: string; session: AppSession }) {
  const [saved, setSaved] = useState(false);
  const [emailNotices, setEmailNotices] = useState(true);
  const [profileName, setProfileName] = useState(session.name);
  const [profilePhone, setProfilePhone] = useState("");
  const [profileNote, setProfileNote] = useState("");
  if (title === "Profilim")
    return (
      <>
        <div className="page-title">
          <div>
            <h1>Profilim</h1>
            <p>Kişisel bilgilerini ve uygulama tercihlerini yönet.</p>
          </div>
        </div>
        <Panel title="Profil Bilgileri">
          <div className="form-grid profile-form">
            <label>
              Ad Soyad
              <input value={profileName} onChange={(event) => setProfileName(event.target.value)} />
            </label>
            <label>
              E-posta
              <input type="email" value={session.email} readOnly />
            </label>
            <label>
              Telefon
              <input value={profilePhone} onChange={(event) => setProfilePhone(event.target.value)} placeholder="Telefon numarası" />
            </label>
            <label>
              Uzmanlık
              <input value={session.staffRole} readOnly />
            </label>
            <label className="full">
              Kısa Not
              <textarea value={profileNote} onChange={(event) => setProfileNote(event.target.value)} placeholder="Kısa profil notu" />
            </label>
          </div>
          <button
            className="primary"
            onClick={async () => {
              try {
                await setDoc(doc(db, "users", session.uid), { name: profileName.trim() || session.name, phone: profilePhone, note: profileNote, updatedAt: serverTimestamp() }, { merge: true });
                setSaved(true);
                window.setTimeout(() => setSaved(false), 2000);
              } catch (error) {
                window.alert(`Profil kaydedilemedi: ${error instanceof Error ? error.message : "Firestore erişimini kontrol edin."}`);
              }
            }}
          >
            {saved ? "Kaydedildi ✓" : "Profili Kaydet"}
          </button>
        </Panel>
      </>
    );
  if (title === "Ayarlar")
    return (
      <>
        <div className="page-title">
          <div>
            <h1>Sistem Ayarları</h1>
            <p>Bildirim, güvenlik ve çalışma tercihlerini yönetin.</p>
          </div>
        </div>
        <div className="settings-grid">
          <Panel title="Bildirimler">
            <div className="tracking-settings">
              <div>
                <Bell />
                <span>
                  <b>E-posta bildirimleri</b>
                  <small>
                    Yeni görev ve firma dağıtımlarında e-posta hazırla.
                  </small>
                </span>
                <button
                  className={`toggle ${emailNotices ? "on" : ""}`}
                  onClick={() => setEmailNotices(!emailNotices)}
                >
                  <i />
                </button>
              </div>
              <div>
                <Monitor />
                <span>
                  <b>Masaüstü bildirimleri</b>
                  <small>Mesai ve anlık ekran taleplerini göster.</small>
                </span>
                <Pill tone="green">Aktif</Pill>
              </div>
            </div>
          </Panel>
          <Panel title="Güvenlik">
            <div className="tracking-settings">
              <div>
                <Lock />
                <span>
                  <b>Oturum güvenliği</b>
                  <small>
                    30 dakika hareketsizlikte yönetici oturumunu kilitle.
                  </small>
                </span>
                <Pill tone="blue">30 dk</Pill>
              </div>
              <div>
                <ShieldCheck />
                <span>
                  <b>Denetim kayıtları</b>
                  <small>
                    Yetki, silme ve ekran talebi işlemlerini kaydet.
                  </small>
                </span>
                <Pill tone="green">Aktif</Pill>
              </div>
            </div>
          </Panel>
        </div>
        <button
          className="primary"
          onClick={async () => {
            try {
              await setDoc(doc(db, "users", session.uid), { preferences: { emailNotices }, updatedAt: serverTimestamp() }, { merge: true });
              setSaved(true);
              window.setTimeout(() => setSaved(false), 2000);
            } catch (error) {
              window.alert(`Ayarlar kaydedilemedi: ${error instanceof Error ? error.message : "Firestore erişimini kontrol edin."}`);
            }
          }}
        >
          {saved ? "Ayarlar Kaydedildi ✓" : "Ayarları Kaydet"}
        </button>
      </>
    );
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{title}</h1>
          <p>Bu bölüm rolünüze göre kişiselleştirilmiştir.</p>
        </div>
      </div>
      <Panel title={title}>
        <div className="empty-state">
          <IconBox>
            <FolderOpen />
          </IconBox>
          <h3>{title} merkezi</h3>
          <p>
            Dosyalarınız, bildirimleriniz ve ayarlarınız burada görüntülenir.
          </p>
        </div>
      </Panel>
    </>
  );
}

function NewTaskModal({
  onClose,
  onAdd,
  team,
  defaultCategory = "Genel",
  defaultDueDate = "",
}: {
  onClose: () => void;
  onAdd: (t: Task) => void;
  team: TeamMember[];
  defaultCategory?: string;
  defaultDueDate?: string;
}) {
  const [title, setTitle] = useState("");
  const activeTeam = team.filter((member) => member.active);
  const roleOptions = Array.from(new Set(activeTeam.flatMap((member) => memberRoles(member))));
  const initialRole = defaultCategory === "Video Edit" && roleOptions.includes("Video Editör")
    ? "Video Editör"
    : defaultCategory === "Yazılım" && roleOptions.includes("Yazılımcı")
      ? "Yazılımcı"
      : roleOptions[0] || "";
  const [targetRole, setTargetRole] = useState(initialRole);
  const eligibleTeam = activeTeam.filter((member) => !targetRole || memberRoles(member).includes(targetRole));
  const [owner, setOwner] = useState(eligibleTeam[0]?.name || "");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [dueTime, setDueTime] = useState("17:00");
  const [repeat, setRepeat] = useState(false);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <header>
          <div>
            <h2>Yeni Görev Oluştur</h2>
            <p>Görevi planlayın ve ekibinizle paylaşın.</p>
          </div>
          <button onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="form-grid">
          <label>
            Görev Başlığı
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Görev başlığını girin"
            />
          </label>
          <label>
            Görev Rolü
            <select value={targetRole} onChange={(event) => {
              const role = event.target.value;
              setTargetRole(role);
              setOwner(activeTeam.find((member) => memberRoles(member).includes(role))?.name || "");
            }}>
              {roleOptions.length === 0 && <option value="">Rol bulunamadı</option>}
              {roleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
          </label>
          <label>
            Sorumlu Çalışan
            <select value={owner} onChange={(e) => setOwner(e.target.value)}>
              {eligibleTeam.length === 0 && <option value="">Bu rolde aktif çalışan yok</option>}
              {eligibleTeam.map((member) => (
                <option key={member.id} value={member.name}>{member.name} · {memberRoles(member).join(" + ")}</option>
              ))}
            </select>
          </label>
          <label className="full">
            Açıklama
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Örn. Bu videoyu editle; 9:16 format, altyazı ve müzik ekle." />
          </label>
          <label>
            Başlangıç Tarihi
            <input type="date" defaultValue="2026-08-10" />
          </label>
          <label>
            Son Tarih
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required />
          </label>
          <label>
            Başlangıç Saati
            <input type="time" defaultValue="09:00" />
          </label>
          <label>
            Bitiş Saati
            <input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} />
          </label>
        </div>
        <div className="repeat-box">
          <div>
            <b>Her hafta tekrarla</b>
            <small>Siz değiştirene kadar plan her hafta tekrarlanır.</small>
          </div>
          <button
            className={`toggle ${repeat ? "on" : ""}`}
            onClick={() => setRepeat(!repeat)}
          >
            <i />
          </button>
        </div>
        {repeat && <div className="day-chips">
          {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((d) => (
            <button
              className={selectedDays.includes(d) ? "active" : ""}
              onClick={() =>
                setSelectedDays((days) =>
                  days.includes(d) ? days.filter((x) => x !== d) : [...days, d],
                )
              }
              key={d}
            >
              {d}
            </button>
          ))}
        </div>}
        <footer>
          <button className="secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button
            className="primary"
            disabled={!title.trim() || !owner || !dueDate}
            onClick={() => {
              if (title.trim() && owner && dueDate) {
                onAdd({
                  id: Date.now(),
                  title,
                  category: targetRole === "Video Editör" ? "Video Edit" : targetRole === "Yazılımcı" ? "Yazılım" : defaultCategory,
                  owner,
                  due: `${dueDate} ${dueTime}`,
                  status: "Bekliyor",
                  priority: "Orta",
                  progress: 0,
                  description: description.trim(),
                  repeat,
                  repeatDays: repeat ? selectedDays : [],
                });
                onClose();
              }
            }}
          >
            Görevi Yayınla
          </button>
        </footer>
      </div>
    </div>
  );
}

export default function DashboardApp({
  session,
  onLogout,
}: {
  session: AppSession;
  onLogout: () => void;
}) {
  const role: Role = session.role;
  const [page, setPage] = useState(
    session.role === "owner"
      ? "Genel Bakış"
      : session.role === "sales"
        ? "Satış Paneli"
        : "Ana Sayfam",
  );
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [suppressedPlanItemKeys, setSuppressedPlanItemKeys] = useState<string[]>([]);
  const [clients, setClients] = useState<ClientCompany[]>(initialClients);
  const [leads, setLeads] = useState<SalesLead[]>(initialLeads);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [team, setTeam] = useState<TeamMember[]>(initialTeam);
  const [roleDefinitions, setRoleDefinitions] = useState<RoleDefinition[]>(defaultRoleDefinitions);
  const [workStatus, setWorkStatus] = useState<WorkStatus>("Çevrimdışı");
  const [workRecords, setWorkRecords] = useState<Record<string, WorkRecord>>({});
  const [workHistory, setWorkHistory] = useState<WorkHistory>({});
  const [screenCaptures, setScreenCaptures] = useState<ScreenCapture[]>([]);
  const [workSeconds, setWorkSeconds] = useState(0);
  const workSecondsRef = useRef(0);
  const lastWorkTickRef = useRef(0);
  const workTotalBaseRef = useRef(0);
  const [workTotalBase, setWorkTotalBase] = useState(0);
  const [idleCountdown, setIdleCountdown] = useState<number | null>(null);
  const lastActivityRef = useRef(0);
  const warningStartedRef = useRef(0);
  const warningOpenRef = useRef(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const [captureStreamReady, setCaptureStreamReady] = useState(false);
  const [lastCaptureAt, setLastCaptureAt] = useState("");
  const [nextCaptureAt, setNextCaptureAt] = useState("");
  const [captureError, setCaptureError] = useState("");
  const [captureRequesting, setCaptureRequesting] = useState(false);
  const [captureRequest, setCaptureRequest] = useState<CaptureRequest | null>(
    null,
  );
  const [notifications, setNotifications] = useState<TeamNotification[]>([]);
  const [cloudReady, setCloudReady] = useState(false);
  const [financeReady, setFinanceReady] = useState(session.role !== "owner");
  const [syncError, setSyncError] = useState("");
  const [syncSaving, setSyncSaving] = useState(false);
  const [syncRetry, setSyncRetry] = useState(0);
  const lastCloudPayload = useRef("");
  const lastFinancePayload = useRef("");
  const latestWorkWriteRef = useRef("");
  const manualWorkStatusRef = useRef<WorkStatus | null>(null);
  const clientFees = useRef<Record<number, number>>({});
  const knownClientIds = useRef(new Set(initialClients.map((x) => x.id)));
  const [modal, setModal] = useState(false);
  const [newTaskCategory, setNewTaskCategory] = useState("Genel");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const openTaskModal = (category = "Genel", dueDate = "") => {
    setNewTaskCategory(category);
    setNewTaskDueDate(dueDate);
    setModal(true);
  };
  useEffect(() => {
    if (!mobileNavOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileNavOpen]);
  const reportFirestoreError = useCallback((action: string, reason: unknown) => {
    const code = String((reason as { code?: string })?.code || "");
    const detail = reason instanceof Error ? reason.message : "Bilinmeyen bağlantı hatası";
    const message = code.includes("permission-denied")
      ? `${action} kaydedilemedi: Firestore erişim izni reddedildi. Güncel firestore.rules kurallarını yayınlayın.`
      : code.includes("resource-exhausted") || detail.toLowerCase().includes("maximum size")
        ? `${action} kaydedilemedi: Firestore belge boyutu sınırı aşıldı.`
        : `${action} kaydedilemedi: ${detail}`;
    console.error(message, reason);
    setSyncError(message);
  }, []);
  useEffect(() => {
    const stateRef = doc(db, "companies", session.companyId, "state", "dashboard");
    const stopState = onSnapshot(stateRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (session.role === "owner" && data.schemaVersion !== 2) {
          void setDoc(stateRef, {
            tasks: [], suppressedPlanItemKeys: [], clients: [], leads: [], calls: [], team: [], notifications: [], workRecords: {},
            schemaVersion: 2, updatedAt: serverTimestamp(), updatedBy: session.uid,
          }).catch((error) => reportFirestoreError("Dashboard başlangıcı", error));
          void setDoc(
            doc(db, "companies", session.companyId, "private", "finance"),
            { clientFees: {}, transactions: [], schemaVersion: 2, updatedAt: serverTimestamp() },
          ).catch((error) => reportFirestoreError("Finans başlangıcı", error));
          return;
        }
        if (session.role === "owner" && data.multiRoleVersion !== 1) {
          const existingRoles = (data.roleDefinitions || []) as RoleDefinition[];
          const missingRoles = defaultRoleDefinitions.filter((item) => !existingRoles.some((existing) => existing.name === item.name));
          const migratedTeam = ((data.team || []) as TeamMember[]).map((member) => ({ ...member, roles: member.roles?.length ? member.roles : [member.role] }));
          void setDoc(stateRef, {
            team: migratedTeam,
            roleDefinitions: [...existingRoles, ...missingRoles],
            multiRoleVersion: 1,
            updatedAt: serverTimestamp(),
            updatedBy: session.uid,
          }, { merge: true }).catch((error) => reportFirestoreError("Rol geçişi", error));
          return;
        }
        if (session.role === "owner" && data.storyTaskMigrationVersion !== 1) {
          const contentOwner = ((data.team || []) as TeamMember[]).find(
            (member) => member.active && (memberRoles(member).includes("İçerik Paylaşım Uzmanı") || memberRoles(member).includes("İçerik & Blog Uzmanı")),
          )?.name || "İçerik & Blog Uzmanı atanmadı";
          const migratedTasks = ((data.tasks || []) as Task[]).map((task) =>
            task.category === "Video Edit" && / · Story \d+/.test(task.title)
              ? { ...task, category: "İçerik", owner: contentOwner, title: task.title.replace(" · Story ", " · Görsel Story ") }
              : task,
          );
          void setDoc(stateRef, { tasks: migratedTasks, storyTaskMigrationVersion: 1, updatedAt: serverTimestamp(), updatedBy: session.uid }, { merge: true })
            .catch((error) => reportFirestoreError("Görev geçişi", error));
          return;
        }
        if (session.role === "owner" && data.taskCloneCleanupVersion !== 3) {
          const uniqueTasks = dedupeGeneratedTasks((data.tasks || []) as Task[]);
          void setDoc(stateRef, {
            tasks: uniqueTasks,
            taskCloneCleanupVersion: 3,
            updatedAt: serverTimestamp(),
            updatedBy: session.uid,
          }, { merge: true }).catch((error) => reportFirestoreError("Görev temizliği", error));
          return;
        }
        const sharedClients = (data.clients || []) as ClientCompany[];
        const sharedTeam = (data.team || []) as TeamMember[];
        const remoteSuppressedPlanItemKeys = (data.suppressedPlanItemKeys || []) as string[];
        const payload = {
          tasks: syncClientPlanTasks(dedupeGeneratedTasks((data.tasks || []) as Task[]), sharedClients, sharedTeam, remoteSuppressedPlanItemKeys),
          suppressedPlanItemKeys: remoteSuppressedPlanItemKeys,
          clients: sharedClients,
          leads: data.leads || [],
          calls: data.calls || [],
          team: sharedTeam,
          notifications: data.notifications || [],
          workRecords: data.workRecords || {},
          workHistory: data.workHistory || {},
          captureRequest: data.captureRequest || null,
          roleDefinitions: data.roleDefinitions || defaultRoleDefinitions,
          schemaVersion: 2,
        };
        lastCloudPayload.current = JSON.stringify({
          tasks: payload.tasks,
          suppressedPlanItemKeys: payload.suppressedPlanItemKeys,
          clients: payload.clients,
          leads: payload.leads,
          calls: payload.calls,
          team: payload.team,
          notifications: payload.notifications,
          roleDefinitions: payload.roleDefinitions,
          captureRequest: payload.captureRequest,
          schemaVersion: payload.schemaVersion,
        });
        setTasks(payload.tasks);
        setSuppressedPlanItemKeys(payload.suppressedPlanItemKeys);
        setClients(sharedClients.map((client) => ({
          ...client,
          monthlyFee: session.role === "owner" ? clientFees.current[client.id] || 0 : 0,
        })));
        setLeads(payload.leads);
        setCalls(payload.calls);
        setTeam(payload.team);
        setNotifications(payload.notifications);
        setCaptureRequest(payload.captureRequest);
        setWorkHistory((current) => {
          const merged: WorkHistory = { ...payload.workHistory };
          Object.entries(current).forEach(([uid, dates]) => {
            Object.entries(dates).forEach(([date, localRecord]) => {
              const remoteRecord = merged[uid]?.[date];
              if (!remoteRecord || (localRecord.updatedAt || "") > (remoteRecord.updatedAt || "")) {
                merged[uid] = { ...(merged[uid] || {}), [date]: localRecord };
              }
            });
          });
          return merged;
        });
        setWorkRecords((current) => {
          const remoteRecord = payload.workRecords[session.uid] as WorkRecord | undefined;
          const localRecord = current[session.uid];
          if (localRecord && remoteRecord && (localRecord.updatedAt || "") > (remoteRecord.updatedAt || "")) {
            return { ...payload.workRecords, [session.uid]: localRecord };
          }
          return payload.workRecords;
        });
        if (session.role !== "owner") {
          const today = localDateKey();
          const record = payload.workRecords[session.uid] as WorkRecord | undefined;
          const remoteStatus = record?.workDate === today ? record.status : "Çevrimdışı";
          const mayHydrateStatus = manualWorkStatusRef.current === null;
          const confirmsManualStatus = Boolean(
            manualWorkStatusRef.current &&
            remoteStatus === manualWorkStatusRef.current &&
            (record?.updatedAt || "") >= latestWorkWriteRef.current,
          );
          if (mayHydrateStatus || confirmsManualStatus) {
            setWorkStatus(remoteStatus);
            const restoredSeconds = record?.workDate === today ? record.seconds || 0 : 0;
            workTotalBaseRef.current = record?.workDate === today
              ? Math.max(0, (record.totalSeconds || restoredSeconds) - restoredSeconds)
              : record?.totalSeconds || record?.seconds || 0;
            setWorkTotalBase(workTotalBaseRef.current);
            workSecondsRef.current = restoredSeconds;
            setWorkSeconds(restoredSeconds);
          }
        }
        setRoleDefinitions(payload.roleDefinitions);
      }
      setCloudReady(true);
    }, (error) => {
      setCloudReady(true);
      reportFirestoreError("Dashboard verileri", error);
    });
    const stopPrivate = session.role === "owner" ? onSnapshot(
      doc(db, "companies", session.companyId, "private", "finance"),
      (snapshot) => {
        const finance = snapshot.data();
        clientFees.current = (finance?.clientFees || {}) as Record<number, number>;
        const remoteTransactions = (finance?.transactions || []) as FinanceTransaction[];
        lastFinancePayload.current = JSON.stringify({
          clientFees: clientFees.current,
          transactions: remoteTransactions,
        });
        setTransactions(remoteTransactions);
        setFinanceReady(true);
        setClients((items) => items.map((client) => ({
          ...client,
          monthlyFee: clientFees.current[client.id] || client.monthlyFee || 0,
        })));
      },
      (error) => {
        setFinanceReady(true);
        reportFirestoreError("Finans verileri", error);
      },
    ) : () => {};
    return () => { stopState(); stopPrivate(); };
  }, [reportFirestoreError, session.companyId, session.role, session.uid]);
  useEffect(() => {
    if (!cloudReady) return;
    const sharedClients = clients.map((client) => ({ ...client, monthlyFee: 0 }));
    const payload = { tasks, suppressedPlanItemKeys, clients: sharedClients, leads, calls, team, notifications, roleDefinitions, captureRequest, schemaVersion: 2 };
    const serialized = JSON.stringify(payload);
    if (serialized === lastCloudPayload.current) return;
    const timer = window.setTimeout(async () => {
      setSyncSaving(true);
      try {
        await setDoc(
          doc(db, "companies", session.companyId, "state", "dashboard"),
          { ...payload, updatedAt: serverTimestamp(), updatedBy: session.uid },
          { merge: true },
        );
        lastCloudPayload.current = serialized;
        setSyncError("");
      } catch (error) {
        lastCloudPayload.current = "";
        reportFirestoreError("Dashboard değişiklikleri", error);
      } finally {
        setSyncSaving(false);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [calls, captureRequest, clients, cloudReady, leads, notifications, reportFirestoreError, roleDefinitions, session.companyId, session.uid, suppressedPlanItemKeys, syncRetry, tasks, team]);
  useEffect(() => {
    if (!financeReady || session.role !== "owner") return;
    const payload = {
      clientFees: Object.fromEntries(clients.map((client) => [client.id, Number(client.monthlyFee || 0)])),
      transactions,
    };
    const serialized = JSON.stringify(payload);
    if (serialized === lastFinancePayload.current) return;
    const timer = window.setTimeout(async () => {
      setSyncSaving(true);
      try {
        await setDoc(
          doc(db, "companies", session.companyId, "private", "finance"),
          { ...payload, updatedAt: serverTimestamp(), updatedBy: session.uid },
          { merge: true },
        );
        lastFinancePayload.current = serialized;
        clientFees.current = payload.clientFees;
        setSyncError("");
      } catch (error) {
        lastFinancePayload.current = "";
        reportFirestoreError("Finans değişiklikleri", error);
      } finally {
        setSyncSaving(false);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [clients, financeReady, reportFirestoreError, session.companyId, session.role, session.uid, syncRetry, transactions]);
  useEffect(() => {
    if (session.role !== "owner") return;
    return onSnapshot(collection(db, "companies", session.companyId, "captures"), (snapshot) => {
      const now = new Date().toISOString();
      snapshot.docs.forEach((item) => {
        if (item.data().expiresAt && item.data().expiresAt <= now) {
          void deleteDoc(item.ref).catch((error) => reportFirestoreError("Süresi dolan ekran kaydı", error));
        }
      });
      const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as ScreenCapture));
      rows.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
      setScreenCaptures(rows.filter((item) => !item.expiresAt || item.expiresAt > now));
    }, (error) => reportFirestoreError("Ekran kayıtları", error));
  }, [reportFirestoreError, session.companyId, session.role]);
  const sessionRoles = session.staffRoles?.length ? session.staffRoles : [session.staffRole];
  const assignedRoles = roleDefinitions.filter((item) => sessionRoles.includes(item.name));
  const canView = (module: string) => role === "owner" || assignedRoles.some((item) => Boolean(item.permissions[module + "Görüntüle"]));
  const employeeModule: Record<string, string | null> = {
    "Ana Sayfam": "Dashboard", "Mesai Takibi": null,
    "Haftalık Planım": "Görevler", "Video Edit": "Video Edit", Dosyalar: "Video Edit",
    Bildirimler: null, Profilim: null,
  };
  const salesModule: Record<string, string | null> = {
    "Satış Paneli": "Dashboard", "Mesai Takibi": null, "Satış Aramaları": "Satış Havuzu",
    "Haftalık Planım": "Görevler", Bildirimler: null, Profilim: null,
  };
  const combinedStaffNav = (role === "sales" ? [...salesNav, ...employeeNav] : [...employeeNav])
    .filter((item, index, all) => all.findIndex((candidate) => candidate[0] === item[0]) === index)
    .filter(([label]) => {
      const permissionModule = Object.prototype.hasOwnProperty.call(employeeModule, label) ? employeeModule[label] : salesModule[label];
      return !permissionModule || canView(permissionModule);
    });
  const nav = role === "owner" ? ownerNav : combinedStaffNav;
  const currentTeamMember = team.find((member) => member.email.trim().toLowerCase() === session.email.trim().toLowerCase());
  const screenCaptureRequired = Boolean(currentTeamMember?.screenCaptureRequired);
  const pushTaskNotices = (created: Task[], company: string) => {
    const grouped = created.reduce<Record<string, number>>(
      (a, t) => ({ ...a, [t.owner]: (a[t.owner] || 0) + 1 }),
      {},
    );
    const allStaff = team.filter((member) => member.active);
    setNotifications((xs) => [
      ...allStaff.map((member, i) => ({
        id: Date.now() + i,
        recipient: member.name,
        email: member.email,
        title: grouped[member.name]
          ? "Yeni iş atandı"
          : "Yeni müşteri firma eklendi",
        message: grouped[member.name]
          ? `${company} için ${grouped[member.name]} yeni görev size atandı. Haftalık Planım sayfasından kontrol edin.`
          : `${company} sisteme eklendi ve iş dağılımı oluşturuldu. Fiyat bilgileri yalnızca firma sahibine açıktır.`,
        createdAt: new Date().toLocaleString("tr-TR"),
        read: false,
      })),
      ...xs,
    ]);
  };
  const createClientWeek = (client: ClientCompany) => {
    if (
      !confirm(
        `${client.name} paketindeki işler yeniden görev listesine aktarılsın mı?`,
      )
    )
      return;
    const created = buildClientTasks(client, team);
    setTasks((items) => {
      const generatedIdentities = new Set(created.map(generatedTaskIdentity));
      const remaining = items.filter((task) =>
        task.sourceClientId !== client.id &&
        !(task.title.startsWith(`${client.name} · `) && generatedIdentities.has(generatedTaskIdentity(task))),
      );
      return dedupeGeneratedTasks([...created, ...remaining]);
    });
    pushTaskNotices(created, client.name);
    setPage("Haftalık Takvim");
  };
  const saveClientCompany = async (client: ClientCompany) => {
    const nextClients = clients.some((item) => item.id === client.id)
      ? clients.map((item) => item.id === client.id ? client : item)
      : [client, ...clients];
    const sharedClients = nextClients.map((item) => ({ ...item, monthlyFee: 0 }));
    const fees = Object.fromEntries(nextClients.map((item) => [item.id, Number(item.monthlyFee || 0)]));
    const batch = writeBatch(db);
    batch.set(
      doc(db, "companies", session.companyId, "state", "dashboard"),
      { clients: sharedClients, updatedAt: serverTimestamp(), updatedBy: session.uid },
      { merge: true },
    );
    batch.set(
      doc(db, "companies", session.companyId, "private", "finance"),
      { clientFees: fees, updatedAt: serverTimestamp(), updatedBy: session.uid },
      { merge: true },
    );
    try {
      await batch.commit();
      clientFees.current = fees;
      setClients(nextClients);
      setSyncError("");
    } catch (error) {
      reportFirestoreError("Firma bilgileri", error);
      throw error;
    }
  };
  const removeClientCompany = async (client: ClientCompany) => {
    const stateRef = doc(db, "companies", session.companyId, "state", "dashboard");
    const financeRef = doc(db, "companies", session.companyId, "private", "finance");
    try {
      const result = await runTransaction(db, async (transaction) => {
        const [stateSnapshot, financeSnapshot] = await Promise.all([
          transaction.get(stateRef),
          transaction.get(financeRef),
        ]);
        if (!stateSnapshot.exists()) throw new Error("Dashboard verisi bulunamadı");
        const state = stateSnapshot.data();
        const remoteClients = (state.clients || []) as ClientCompany[];
        const remoteTasks = (state.tasks || []) as Task[];
        const remoteSuppressed = (state.suppressedPlanItemKeys || []) as string[];
        const nextClients = remoteClients.filter((item) => item.id !== client.id);
        const nextTasks = remoteTasks.filter((task) => !taskBelongsToClient(task, client));
        const nextSuppressed = remoteSuppressed.filter((key) => !key.startsWith(`${client.id}:`));
        const finance = financeSnapshot.data() || {};
        const nextFees = { ...((finance.clientFees || {}) as Record<string, number>) };
        delete nextFees[String(client.id)];
        transaction.set(stateRef, {
          clients: nextClients.map((item) => ({ ...item, monthlyFee: 0 })),
          tasks: nextTasks,
          suppressedPlanItemKeys: nextSuppressed,
          updatedAt: serverTimestamp(),
          updatedBy: session.uid,
        }, { merge: true });
        transaction.set(financeRef, {
          clientFees: nextFees,
          updatedAt: serverTimestamp(),
          updatedBy: session.uid,
        }, { merge: true });
        return { nextClients, nextTasks, nextSuppressed, nextFees };
      });
      clientFees.current = result.nextFees;
      setClients(result.nextClients.map((item) => ({ ...item, monthlyFee: result.nextFees[String(item.id)] || 0 })));
      setTasks(result.nextTasks);
      setSuppressedPlanItemKeys(result.nextSuppressed);
      setSyncError("");
    } catch (error) {
      reportFirestoreError("Firma ve bağlı işler", error);
      throw error;
    }
  };
  useEffect(() => {
    const fresh = clients.filter(
      (c) => !knownClientIds.current.has(c.id) && Date.now() - c.id < 15000,
    );
    knownClientIds.current = new Set(clients.map((c) => c.id));
    fresh.forEach((client) => {
      const created = buildClientTasks(client, team);
      setTasks((items) => {
        return dedupeGeneratedTasks([...created, ...items]);
      });
      pushTaskNotices(created, client.name);
    });
    // New-client creation is the only trigger; team is read from this render snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients]);
  useEffect(() => {
    if (!cloudReady || session.role !== "owner") return;
    const timer = window.setTimeout(() => setTasks((items) => {
        const synced = syncClientPlanTasks(items, clients, team, suppressedPlanItemKeys);
        const changed = JSON.stringify(synced) !== JSON.stringify(items);
        return changed ? synced : items;
      }), 0);
    return () => window.clearTimeout(timer);
  }, [clients, cloudReady, session.role, suppressedPlanItemKeys, team]);
  useEffect(() => {
    if (!cloudReady || session.role !== "owner") return;
    const today = localDateKey();
    const overdue = tasks.filter((task) =>
      task.status !== "Tamamlandı" && /^\d{4}-\d{2}-\d{2}/.test(task.due) && task.due.slice(0, 10) < today,
    );
    const existingKeys = new Set(notifications.map((item) => item.dedupeKey).filter(Boolean));
    const notices = overdue.flatMap((task, index) => {
      const dedupeKey = `overdue:${task.id}:${today}`;
      if (existingKeys.has(dedupeKey)) return [];
      const dueDate = new Date(`${task.due.slice(0, 10)}T12:00:00`);
      const todayDate = new Date(`${today}T12:00:00`);
      const overdueDays = Math.max(1, Math.round((todayDate.getTime() - dueDate.getTime()) / 86_400_000));
      return [{
        id: Date.now() + index,
        recipient: session.name,
        email: session.email,
        title: `Gecikmiş görev · ${overdueDays}. gün`,
        message: `${task.title} görevi ${task.owner} tarafından henüz tamamlanmadı. Son tarih: ${task.due}. Görev tamamlanana kadar günlük hatırlatma gönderilir.`,
        createdAt: new Date().toLocaleString("tr-TR"),
        read: false,
        dedupeKey,
      } satisfies TeamNotification];
    });
    if (!notices.length) return;
    const timer = window.setTimeout(() => setNotifications((items) => [...notices, ...items]), 0);
    return () => window.clearTimeout(timer);
  }, [cloudReady, notifications, session.email, session.name, session.role, tasks]);
  const notifyLeadAssignments = (rows: SalesLead[]) => {
    const grouped = Object.entries(
      rows.reduce<Record<string, number>>(
        (a, l) => ({ ...a, [l.assignedTo]: (a[l.assignedTo] || 0) + 1 }),
        {},
      ),
    );
    setNotifications((xs) => [
      ...grouped.map(([recipient, count], i) => ({
        id: Date.now() + 100 + i,
        recipient,
        email:
          team.find((member) => member.name === recipient)?.email ||
          staffEmails[recipient] ||
          "",
        title: "Yeni satış firmaları atandı",
        message: `Satış Havuzu'nda size ${count} yeni firma atandı. Arama durumlarını ve görüşme notlarını güncelleyin.`,
        createdAt: new Date().toLocaleString("tr-TR"),
        read: false,
      })),
      ...xs,
    ]);
  };
  const deleteNotifications = (ids: number[]) => {
    const selectedIds = new Set(ids);
    setNotifications((items) => items.filter((item) => !selectedIds.has(item.id)));
  };
  const saveCalendarCompletion = useCallback((selected: Task, date: string) => {
    const completed = selected.repeat ? !selected.completedDates?.includes(date) : selected.status !== "Tamamlandı";
    setTasks((items) => items.map((task) => sameTask(task, selected) ? setTaskCompletion(task, date, completed) : task));
    const stateRef = doc(db, "companies", session.companyId, "state", "dashboard");
    void runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(stateRef);
      if (!snapshot.exists()) throw new Error("Dashboard verisi bulunamadı");
      const remoteTasks = (snapshot.data().tasks || []) as Task[];
      let found = false;
      const nextTasks = remoteTasks.map((task) => {
        if (!sameTask(task, selected)) return task;
        found = true;
        return setTaskCompletion(task, date, completed);
      });
      if (!found) throw new Error("Tamamlanacak görev bulunamadı");
      transaction.set(stateRef, {
        tasks: nextTasks,
        updatedAt: serverTimestamp(),
        updatedBy: session.uid,
      }, { merge: true });
    }).catch((error) => {
      setTasks((items) => items.map((task) => sameTask(task, selected) ? selected : task));
      reportFirestoreError("Görev durumu", error);
    });
  }, [reportFirestoreError, session.companyId, session.uid]);
  const saveCalendarDescription = useCallback(async (selected: Task, description: string) => {
    const previousDescription = selected.description || "";
    setTasks((items) => items.map((task) => sameTask(task, selected) ? { ...task, description } : task));
    const stateRef = doc(db, "companies", session.companyId, "state", "dashboard");
    try {
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(stateRef);
        if (!snapshot.exists()) throw new Error("Dashboard verisi bulunamadı");
        const remoteTasks = (snapshot.data().tasks || []) as Task[];
        let found = false;
        const nextTasks = remoteTasks.map((task) => {
          if (!sameTask(task, selected)) return task;
          found = true;
          return { ...task, description };
        });
        if (!found) throw new Error("Açıklaması güncellenecek görev bulunamadı");
        transaction.set(stateRef, {
          tasks: nextTasks,
          updatedAt: serverTimestamp(),
          updatedBy: session.uid,
        }, { merge: true });
      });
      setSyncError("");
    } catch (error) {
      setTasks((items) => items.map((task) => sameTask(task, selected) ? { ...task, description: previousDescription } : task));
      reportFirestoreError("Görev açıklaması", error);
      throw error;
    }
  }, [reportFirestoreError, session.companyId, session.uid]);
  const saveCalendarTask = useCallback(async (selected: Task, updated: Task) => {
    const stateRef = doc(db, "companies", session.companyId, "state", "dashboard");
    try {
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(stateRef);
        if (!snapshot.exists()) throw new Error("Dashboard verisi bulunamadı");
        const remoteTasks = (snapshot.data().tasks || []) as Task[];
        let found = false;
        const nextTasks = remoteTasks.map((task) => {
          if (!sameTask(task, selected)) return task;
          found = true;
          return { ...updated, id: task.id, planItemKey: task.planItemKey, sourceClientId: task.sourceClientId };
        });
        if (!found) throw new Error("Düzenlenecek görev bulunamadı");
        transaction.set(stateRef, { tasks: nextTasks, updatedAt: serverTimestamp(), updatedBy: session.uid }, { merge: true });
      });
      setTasks((items) => items.map((task) => sameTask(task, selected) ? updated : task));
      setSyncError("");
    } catch (error) {
      reportFirestoreError("Takvim görevi", error);
      throw error;
    }
  }, [reportFirestoreError, session.companyId, session.uid]);
  const deleteCalendarTask = useCallback(async (selected: Task) => {
    const stateRef = doc(db, "companies", session.companyId, "state", "dashboard");
    try {
      const nextSuppressed = await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(stateRef);
        if (!snapshot.exists()) throw new Error("Dashboard verisi bulunamadı");
        const state = snapshot.data();
        const remoteTasks = (state.tasks || []) as Task[];
        const remoteSuppressed = new Set((state.suppressedPlanItemKeys || []) as string[]);
        if (selected.planItemKey) remoteSuppressed.add(selected.planItemKey);
        const nextTasks = remoteTasks.filter((task) => !sameTask(task, selected));
        if (nextTasks.length === remoteTasks.length) throw new Error("Silinecek görev bulunamadı");
        const suppressed = [...remoteSuppressed];
        transaction.set(stateRef, {
          tasks: nextTasks,
          suppressedPlanItemKeys: suppressed,
          updatedAt: serverTimestamp(),
          updatedBy: session.uid,
        }, { merge: true });
        return suppressed;
      });
      setTasks((items) => items.filter((task) => !sameTask(task, selected)));
      setSuppressedPlanItemKeys(nextSuppressed);
      setSyncError("");
    } catch (error) {
      reportFirestoreError("Takvim görevi silme", error);
      throw error;
    }
  }, [reportFirestoreError, session.companyId, session.uid]);
  const salesPeople = team
    .filter((member) => member.active && memberRoles(member).includes("Satış Uzmanı"))
    .map((member) => member.name);
  const teamAssignableRoles = Array.from(new Set([
    ...assignableRoles,
    ...roleDefinitions.filter((item) => item.name !== "Firma Sahibi").map((item) => item.name),
  ]));
  useEffect(() => {
    if (!cloudReady || session.role !== "owner") return;
    team.forEach((member) => {
      const roles = memberRoles(member);
      const hasSalesAccess = roles.some((role) => role === "Satış Uzmanı" || roleDefinitions.find((item) => item.name === role)?.permissions?.["Satış HavuzuGörüntüle"]);
      void setDoc(doc(db, "invitations", member.email.trim().toLowerCase()), {
        name: member.name,
        staffRole: roles[0],
        staffRoles: roles,
        role: hasSalesAccess ? "sales" : "employee",
        companyId: session.companyId,
        active: member.active,
        updatedAt: serverTimestamp(),
      }, { merge: true }).catch((error) => reportFirestoreError("Çalışan daveti", error));
    });
  }, [cloudReady, reportFirestoreError, roleDefinitions, team, session.companyId, session.role]);
  const invitationForMember = (member: TeamMember) => {
    const email = member.email.trim().toLowerCase();
    const roles = memberRoles(member);
    const hasSalesAccess = roles.some((role) => role === "Satış Uzmanı" || roleDefinitions.find((item) => item.name === role)?.permissions?.["Satış HavuzuGörüntüle"]);
    return {
      email,
      name: member.name,
      phone: member.phone,
      staffRole: roles[0],
      staffRoles: roles,
      role: hasSalesAccess ? "sales" : "employee",
      companyId: session.companyId,
      active: member.active,
      invitedBy: session.uid,
      updatedAt: serverTimestamp(),
    };
  };
  const saveTeamMember = async (member: TeamMember, previous?: TeamMember) => {
    const normalized = {
      ...member,
      name: member.name.trim(),
      email: member.email.trim().toLowerCase(),
      phone: member.phone.trim(),
    };
    const nextTeam = team.some((item) => item.id === normalized.id)
      ? team.map((item) => item.id === normalized.id ? normalized : item)
      : [normalized, ...team];
    const nextTasks = previous && previous.name !== normalized.name
      ? tasks.map((task) => task.owner === previous.name ? { ...task, owner: normalized.name } : task)
      : tasks;
    const batch = writeBatch(db);
    batch.set(
      doc(db, "companies", session.companyId, "state", "dashboard"),
      { team: nextTeam, tasks: nextTasks, updatedAt: serverTimestamp(), updatedBy: session.uid },
      { merge: true },
    );
    batch.set(doc(db, "invitations", normalized.email), invitationForMember(normalized), { merge: true });
    const previousEmail = previous?.email.trim().toLowerCase();
    if (previousEmail && previousEmail !== normalized.email) {
      batch.set(doc(db, "invitations", previousEmail), {
        active: false,
        updatedAt: serverTimestamp(),
        updatedBy: session.uid,
      }, { merge: true });
    }
    await batch.commit();
    setTeam(nextTeam);
    setTasks(nextTasks);
    setNotifications((items) => [{
      id: Date.now(),
      recipient: normalized.name,
      email: normalized.email,
      title: "Çalışan daveti hazır",
      message: `${normalized.name}, sisteme ${normalized.email} adresiyle kayıt olabilir.`,
      createdAt: new Date().toLocaleString("tr-TR"),
      read: false,
    }, ...items]);
  };
  const removeTeamMember = async (member: TeamMember) => {
    const nextTeam = team.filter((item) => item.id !== member.id);
    const batch = writeBatch(db);
    batch.set(
      doc(db, "companies", session.companyId, "state", "dashboard"),
      { team: nextTeam, updatedAt: serverTimestamp(), updatedBy: session.uid },
      { merge: true },
    );
    batch.set(doc(db, "invitations", member.email.trim().toLowerCase()), {
      active: false,
      updatedAt: serverTimestamp(),
      updatedBy: session.uid,
    }, { merge: true });
    await batch.commit();
    setTeam(nextTeam);
  };
  const saveRoleDefinitions = async (nextRoles: RoleDefinition[]) => {
    await setDoc(
      doc(db, "companies", session.companyId, "state", "dashboard"),
      { roleDefinitions: nextRoles, updatedAt: serverTimestamp(), updatedBy: session.uid },
      { merge: true },
    );
    setRoleDefinitions(nextRoles);
  };
  const requestInstantCapture = (member: string) => {
    const request: CaptureRequest = {
      member,
      requestedAt: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      requestedBy: session.name,
      status: "Bekliyor",
    };
    setCaptureRequest(request);
    setNotifications((items) => [
      {
        id: Date.now(),
        recipient: member,
        email: team.find((x) => x.name === member)?.email || "",
        title: "Anlık ekran görüntüsü talebi",
        message:
          "Firma sahibi aktif mesai sırasında anlık ekran görüntüsü istedi. Talep uygulamanızda görünür ve denetim kaydına işlendi.",
        createdAt: new Date().toLocaleString("tr-TR"),
        read: false,
      },
      ...items,
    ]);
  };
  const todayKey = localDateKey();
  const currentWorkRecord: WorkRecord = useMemo(() => {
    const previous = workRecords[session.uid];
    return previous?.workDate === todayKey
      ? previous
      : { seconds: 0, totalSeconds: previous?.totalSeconds || previous?.seconds || 0, status: "Çevrimdışı", workDate: todayKey, warnings: 0 };
  }, [session.uid, todayKey, workRecords]);
  const currentWorkRecordRef = useRef(currentWorkRecord);
  useEffect(() => { currentWorkRecordRef.current = currentWorkRecord; }, [currentWorkRecord]);
  const persistWorkRecord = useCallback((record: WorkRecord) => {
    const saved = { ...record, totalSeconds: workTotalBaseRef.current + record.seconds, updatedAt: new Date().toISOString() };
    saved.employeeName = session.name;
    saved.employeeEmail = session.email;
    saved.staffRole = (session.staffRoles?.length ? session.staffRoles : [session.staffRole]).join(" · ");
    latestWorkWriteRef.current = saved.updatedAt;
    setWorkRecords((records) => ({ ...records, [session.uid]: saved }));
    setWorkHistory((history) => ({
      ...history,
      [session.uid]: { ...(history[session.uid] || {}), [record.workDate]: saved },
    }));
    void setDoc(
      doc(db, "companies", session.companyId, "state", "dashboard"),
      {
        workRecords: { [session.uid]: saved },
        workHistory: { [session.uid]: { [record.workDate]: saved } },
        updatedAt: serverTimestamp(),
        updatedBy: session.uid,
      },
      { merge: true },
    ).catch((error) => reportFirestoreError("Mesai kaydı", error));
  }, [reportFirestoreError, session.companyId, session.email, session.name, session.staffRole, session.staffRoles, session.uid]);
  const notifyIdleTimeout = useCallback(() => {
    setNotifications((items) => [{
      id: Date.now(),
      recipient: "Altay Satılmış",
      email: "altay52gt@gmail.com",
      title: "Çalışan hareketsizlik nedeniyle mesaiden çıkarıldı",
      message: `${session.name}, 4 dakikalık hareketsizlik uyarısına 30 saniye içinde yanıt vermedi. Mesaisi otomatik kapatıldı.`,
      createdAt: new Date().toLocaleString("tr-TR"),
      read: false,
    }, ...items]);
  }, [session.name]);
  useEffect(() => {
    if (workStatus === "Çalışıyor") return;
    const restored = currentWorkRecord.seconds || 0;
    workTotalBaseRef.current = Math.max(0, (currentWorkRecord.totalSeconds || restored) - restored);
    setWorkTotalBase(workTotalBaseRef.current);
    const timer = window.setTimeout(() => {
      workSecondsRef.current = restored;
      setWorkSeconds(restored);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [currentWorkRecord.seconds, currentWorkRecord.totalSeconds, currentWorkRecord.updatedAt, workStatus]);
  useEffect(() => {
    if (workStatus !== "Çalışıyor") return;
    lastWorkTickRef.current = Date.now();
    const updateElapsedTime = () => {
      const now = Date.now();
      const elapsed = Math.floor((now - lastWorkTickRef.current) / 1000);
      if (elapsed < 1) return;
      lastWorkTickRef.current += elapsed * 1000;
      const next = workSecondsRef.current + elapsed;
      workSecondsRef.current = next;
      setWorkSeconds(next);
      if (elapsed >= 15 || Math.floor(next / 15) !== Math.floor((next - elapsed) / 15)) {
        persistWorkRecord({ ...currentWorkRecordRef.current, seconds: next, status: "Çalışıyor", workDate: todayKey });
      }
    };
    const timer = window.setInterval(updateElapsedTime, 1000);
    const visibilityChanged = () => {
      updateElapsedTime();
      if (document.hidden) {
        persistWorkRecord({ ...currentWorkRecordRef.current, seconds: workSecondsRef.current, status: "Çalışıyor", workDate: todayKey });
      }
    };
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      updateElapsedTime();
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.clearInterval(timer);
    };
  }, [persistWorkRecord, todayKey, workStatus]);
  useEffect(() => {
    if (workStatus !== "Çalışıyor") {
      warningOpenRef.current = false;
      const reset = window.setTimeout(() => setIdleCountdown(null), 0);
      return () => window.clearTimeout(reset);
    }
    lastActivityRef.current = Date.now();
    const activity = () => {
      lastActivityRef.current = Date.now();
      if (warningOpenRef.current) {
        warningOpenRef.current = false;
        setIdleCountdown(null);
      }
    };
    const visibilityChanged = () => {
      if (!document.hidden) activity();
    };
    const events = ["mousemove", "mousedown", "pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((event) => window.addEventListener(event, activity, { passive: true }));
    document.addEventListener("visibilitychange", visibilityChanged);
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      if (!warningOpenRef.current && now - lastActivityRef.current >= IDLE_LIMIT_MS) {
        warningOpenRef.current = true;
        warningStartedRef.current = now;
        setIdleCountdown(IDLE_GRACE_SECONDS);
        return;
      }
      if (!warningOpenRef.current) return;
      const remaining = Math.max(0, IDLE_GRACE_SECONDS - Math.floor((now - warningStartedRef.current) / 1000));
      setIdleCountdown(remaining);
      if (remaining === 0) {
        warningOpenRef.current = false;
        setIdleCountdown(null);
        manualWorkStatusRef.current = "Çevrimdışı";
        setWorkStatus("Çevrimdışı");
        persistWorkRecord({ ...currentWorkRecordRef.current, seconds: workSecondsRef.current, status: "Çevrimdışı", workDate: todayKey, warnings: (currentWorkRecordRef.current.warnings || 0) + 1 });
        screenStreamRef.current?.getTracks().forEach((track) => track.stop());
        screenStreamRef.current = null;
        setCaptureStreamReady(false);
        notifyIdleTimeout();
      }
    }, 1000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, activity));
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.clearInterval(timer);
    };
  }, [notifyIdleTimeout, persistWorkRecord, todayKey, workStatus]);
  const captureScreen = useCallback(async (): Promise<boolean> => {
    const stream = screenStreamRef.current;
    const track = stream?.getVideoTracks()[0];
    if (!stream || !track || track.readyState !== "live") {
      setCaptureError("Ekran paylaşımı kapandı. Mesaiyi durdurup yeniden başlatarak ekran izni verin.");
      setCaptureStreamReady(false);
      return false;
    }
    try {
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      await new Promise((resolve) => window.setTimeout(resolve, 400));
      if (!video.videoWidth || !video.videoHeight) throw new Error("Ekran görüntüsü hazır değil");
      const maxWidth = 1024;
      const scale = Math.min(1, maxWidth / Math.max(video.videoWidth, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Görüntü alanı oluşturulamadı");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      video.pause();
      video.srcObject = null;
      const encode = (quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      let blob = await encode(0.68);
      if (blob && blob.size > MAX_CAPTURE_BYTES) blob = await encode(0.4);
      if (!blob) throw new Error("Görüntü oluşturulamadı");
      if (blob.size > MAX_CAPTURE_BYTES) throw new Error("Görüntü boyutu sınırı aşıldı");
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      const capturedAt = new Date();
      await setDoc(doc(db, "companies", session.companyId, "captures", `${session.uid}_${capturedAt.getTime()}`), {
        userId: session.uid, employeeId: session.uid, employeeName: session.name, capturedAt: capturedAt.toISOString(), url, expiresAt: new Date(capturedAt.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });
      setLastCaptureAt(capturedAt.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
      setNextCaptureAt(new Date(capturedAt.getTime() + CAPTURE_INTERVAL_MS).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
      setCaptureError("");
      return true;
    } catch {
      setCaptureError("Ekran görüntüsü kaydedilemedi. Ekran paylaşımının açık ve bağlantının aktif olduğunu kontrol edin.");
      return false;
    }
  }, [session.companyId, session.name, session.uid]);
  useEffect(() => {
    if (workStatus !== "Çalışıyor" || !captureStreamReady || !screenStreamRef.current) return;
    const timer = window.setInterval(() => void captureScreen(), CAPTURE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [captureScreen, captureStreamReady, workStatus]);
  const enableScreenCapture = useCallback(async (interactive = false): Promise<boolean> => {
    const currentTrack = screenStreamRef.current?.getVideoTracks()[0];
    if (currentTrack?.readyState === "live") {
      setCaptureStreamReady(true);
      setCaptureError("");
      return true;
    }
    if (window.self !== window.top) {
      setCaptureError("Ekran paylaşımı gömülü pencerede engelleniyor. Aşağıdaki düğmeye tekrar basarak uygulamayı yeni sekmede açın.");
      if (interactive) window.open(window.location.href, "_blank", "noopener,noreferrer");
      return false;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCaptureError("Bu tarayıcı ekran paylaşımını desteklemiyor. Mesai açık; görüntü kaydı için uygulamayı güncel Chrome veya Edge'de doğrudan açın.");
      return false;
    }
    setCaptureRequesting(true);
    setCaptureError("Tarayıcıdan paylaşılacak ekranı seçin…");
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setCaptureStreamReady(true);
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        screenStreamRef.current = null;
        setCaptureStreamReady(false);
        setNextCaptureAt("");
        setCaptureError("Ekran paylaşımı kapatıldı. Mesai devam ediyor; görüntü kaydı için paylaşımı yeniden açın.");
      });
      setCaptureError("");
      setNextCaptureAt("hazırlanıyor");
      void captureScreen();
      return true;
    } catch {
      setCaptureError("Mesai başladı ancak ekran paylaşım izni verilmedi. Görüntü kaydı için aşağıdaki düğmeden tekrar deneyin.");
      return false;
    } finally {
      setCaptureRequesting(false);
    }
  }, [captureScreen]);
  const changeWorkStatus = useCallback(async (next: WorkStatus) => {
    manualWorkStatusRef.current = next;
    setWorkStatus(next);
    persistWorkRecord({ ...currentWorkRecordRef.current, seconds: workSecondsRef.current, status: next, workDate: todayKey });
    if (next === "Çalışıyor" && screenCaptureRequired && !screenStreamRef.current) void enableScreenCapture(false);
    if (next !== "Çalışıyor") {
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setCaptureStreamReady(false);
      setNextCaptureAt("");
    }
  }, [enableScreenCapture, persistWorkRecord, screenCaptureRequired, todayKey]);
  const answerCaptureRequest = useCallback(async (status: CaptureRequest["status"]) => {
    let finalStatus = status;
    if (status === "Alındı") {
      const hadLiveStream = screenStreamRef.current?.getVideoTracks()[0]?.readyState === "live";
      const ready = hadLiveStream || await enableScreenCapture(true);
      if (!ready || (hadLiveStream && !(await captureScreen()))) finalStatus = "Alınamadı";
    }
    setCaptureRequest((request) => request ? { ...request, status: finalStatus } : request);
    setNotifications((items) => [
      {
        id: Date.now(),
        recipient: captureRequest?.requestedBy || "Firma sahibi",
        email: "",
        title: finalStatus === "Alındı" ? "Anlık ekran görüntüsü alındı" : "Ekran görüntüsü alınamadı",
        message: `${captureRequest?.member || session.name} anlık ekran talebine yanıt verdi: ${finalStatus}.`,
        createdAt: new Date().toLocaleString("tr-TR"),
        read: false,
      },
      ...items,
    ]);
  }, [captureRequest, captureScreen, enableScreenCapture, session.name]);
  const content = useMemo(() => {
    if (role === "sales") {
      if (page === "Mesai Takibi")
        return (
          <EmployeeTimeTracker
            status={workStatus}
            seconds={workSeconds}
            totalSeconds={workTotalBase + workSeconds}
            workHistory={workHistory[session.uid] || {}}
            onChangeStatus={changeWorkStatus}
            person={session.name}
            lastCaptureAt={lastCaptureAt}
            nextCaptureAt={nextCaptureAt}
            captureError={captureError}
            captureActive={captureStreamReady}
            captureRequired={screenCaptureRequired}
            captureRequesting={captureRequesting}
            onEnableCapture={() => void enableScreenCapture(true)}
            captureRequest={captureRequest}
            onCaptureResponse={answerCaptureRequest}
          />
        );
      if (page === "Satış Paneli" || page === "Satış Aramaları")
        return (
          <SalesLeadsPageV2
            leads={leads}
            setLeads={setLeads}
            salesPeople={salesPeople}
            employeeOnly
            assignedPerson={session.name}
            onAdded={notifyLeadAssignments}
          />
        );
      if (page === "Haftalık Planım")
        return (
          <WeeklyCalendar
            employee
            tasks={tasks.filter((task) => task.owner === session.name)}
            setTasks={setTasks}
            onToggleDone={saveCalendarCompletion}
          />
        );
      if (page === "Bildirimler")
        return (
          <NotificationsPage
            items={notifications}
            role={role}
            person={session.name}
            onRead={(id) =>
              setNotifications((x) =>
                x.map((n) => (n.id === id ? { ...n, read: true } : n)),
              )
            }
            onDelete={deleteNotifications}
          />
        );
      if (page === "Ana Sayfam") return <EmployeeHome tasks={tasks} setTasks={setTasks} person={session.name} />;
      if (page === "Video Edit") return <WeeklyCalendar employee title="Video Edit Takvimim" tasks={tasks.filter((task) => task.owner === session.name && task.category === "Video Edit")} setTasks={setTasks} onToggleDone={saveCalendarCompletion} />;
      if (page === "Dosyalar") return <EmployeeFilesPage />;
      return <SimplePage title={page} session={session} />;
    }
    if (role === "employee") {
      if (page === "Ana Sayfam")
        return <EmployeeHome tasks={tasks} setTasks={setTasks} person={session.name} />;
      if (page === "Mesai Takibi")
        return (
          <EmployeeTimeTracker
            status={workStatus}
            seconds={workSeconds}
            totalSeconds={workTotalBase + workSeconds}
            workHistory={workHistory[session.uid] || {}}
            onChangeStatus={changeWorkStatus}
            person={session.name}
            lastCaptureAt={lastCaptureAt}
            nextCaptureAt={nextCaptureAt}
            captureError={captureError}
            captureActive={captureStreamReady}
            captureRequired={screenCaptureRequired}
            captureRequesting={captureRequesting}
            onEnableCapture={() => void enableScreenCapture(true)}
            captureRequest={captureRequest}
            onCaptureResponse={answerCaptureRequest}
          />
        );
      if (page === "Haftalık Planım")
        return (
          <WeeklyCalendar
            employee
            tasks={tasks.filter((task) => task.owner === session.name)}
            setTasks={setTasks}
            onToggleDone={saveCalendarCompletion}
          />
        );
      if (page === "Video Edit") return <WeeklyCalendar employee title="Video Edit Takvimim" tasks={tasks.filter((task) => task.owner === session.name && task.category === "Video Edit")} setTasks={setTasks} onToggleDone={saveCalendarCompletion} />;
      if (page === "Dosyalar") return <EmployeeFilesPage />;
      if (page === "Bildirimler")
        return (
          <NotificationsPage
            items={notifications}
            role={role}
            person={session.name}
            onRead={(id) =>
              setNotifications((x) =>
                x.map((n) => (n.id === id ? { ...n, read: true } : n)),
              )
            }
            onDelete={deleteNotifications}
          />
        );
      return <SimplePage title={page} session={session} />;
    }
    if (page === "Genel Bakış")
      return <OwnerDashboard tasks={tasks} transactions={transactions} onNavigate={setPage} />;
    if (page === "Müşteri Firmalar")
      return (
        <ClientCompaniesPageV2
          clients={clients}
          setClients={setClients}
          onSaveClient={saveClientCompany}
          onDeleteClient={removeClientCompany}
          onCreateTasks={createClientWeek}
        />
      );
    if (page === "Satış Havuzu")
      return (
        <SalesLeadsPageV2
          leads={leads}
          setLeads={setLeads}
          salesPeople={salesPeople}
          assignedPerson={session.name}
          onAdded={notifyLeadAssignments}
        />
      );
    if (page === "Haftalık Takvim") return <WeeklyCalendar tasks={tasks} team={team} setTasks={setTasks} onToggleDone={saveCalendarCompletion} onSaveDescription={saveCalendarDescription} onEditTask={saveCalendarTask} onDeleteTask={deleteCalendarTask} onCreate={(date) => openTaskModal("Genel", date)} />;
    if (page === "Çalışanlar")
      return <TeamManagementPage team={team} tasks={tasks} onSaveMember={saveTeamMember} onToggleMember={(member) => saveTeamMember(member, member)} onToggleCapture={(member) => saveTeamMember(member, member)} onRemove={removeTeamMember} roles={teamAssignableRoles} />;
    if (page === "Mesai & Ekran Takibi")
      return (
        <WorkTrackingAdminPage
          captureRequest={captureRequest}
          onRequestCapture={requestInstantCapture}
          workRecords={workRecords}
          workHistory={workHistory}
          screenCaptures={screenCaptures}
        />
      );
    if (page === "Roller ve Yetkiler") return <RolesPage roles={roleDefinitions} setRoles={setRoleDefinitions} onSave={saveRoleDefinitions} team={team} />;
    if (page === "Video Edit") return <WeeklyCalendar title="Video Edit Haftalık Takvimi" tasks={tasks.filter((task) => task.category === "Video Edit")} team={team} setTasks={setTasks} onToggleDone={saveCalendarCompletion} onSaveDescription={saveCalendarDescription} onEditTask={saveCalendarTask} onDeleteTask={deleteCalendarTask} onCreate={(date) => openTaskModal("Video Edit", date)} />;
    if (page === "Yazılım") return <DepartmentPage kind="software" tasks={tasks} setTasks={setTasks} onCreate={(category) => openTaskModal(category)} />;
    if (page === "Telefon Aramaları") return <CallsPage salesPeople={salesPeople} calls={calls} setCalls={setCalls} />;
    if (page === "SEO & Reklam") return <AdsPage />;
    if (page === "Gelir / Gider") return <FinancePage transactions={transactions} setTransactions={setTransactions} />;
    if (page === "Bildirim Merkezi")
      return (
        <NotificationsPage
          items={notifications}
          role={role}
          person={session.name}
          onRead={(id) =>
            setNotifications((x) =>
              x.map((n) => (n.id === id ? { ...n, read: true } : n)),
            )
          }
          onDelete={deleteNotifications}
        />
      );
    if (page === "Raporlar") return <ReportsPage tasks={tasks} clients={clients} team={team} transactions={transactions} />;
    return <SimplePage title={page} session={session} />;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    page,
    role,
    tasks,
    clients,
    leads,
    notifications,
    team,
    roleDefinitions,
    workStatus,
    captureRequest,
    workRecords,
    workHistory,
    workTotalBase,
    screenCaptures,
    workSeconds,
    changeWorkStatus,
    enableScreenCapture,
    lastCaptureAt,
    nextCaptureAt,
    captureError,
    captureStreamReady,
    captureRequesting,
    saveCalendarCompletion,
    saveCalendarDescription,
  ]);
  const displayName = session.name;
  const displayRole = session.role === "owner" ? "Firma Sahibi" : sessionRoles.join(" · ");
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toLocaleUpperCase("tr-TR");
  const unreadCount = notifications.filter(
    (item) => !item.read && (role === "owner" || item.recipient === session.name),
  ).length;
  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""} ${mobileNavOpen ? "mobile-nav-open" : ""}`}>
      <aside className="sidebar" aria-label="Ana menü">
        <div className="brand">
          <span className="brand-logo"><Image src="/alceix-logo.png" alt="Alceix" width={1900} height={559} priority /></span>
          <div>
            <b>Alceix</b>
            <small>İşletme Yönetimi</small>
          </div>
          <button type="button" className="mobile-nav-close" aria-label="Menüyü kapat" onClick={() => setMobileNavOpen(false)}>
            <X />
          </button>
        </div>
        <nav>
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              className={page === label ? "active" : ""}
              onClick={() => {
                setPage(label);
                setMobileNavOpen(false);
              }}
              title={label}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-profile">
          <span className="avatar">{initials}</span>
          <div>
            <b>{displayName}</b>
            <small>{displayRole}</small>
          </div>
        </div>
        <button className="collapse" onClick={() => setCollapsed(!collapsed)}>
          <Menu size={18} />
          <span>Menüyü Daralt</span>
        </button>
      </aside>
      {mobileNavOpen && (
        <button type="button" className="mobile-nav-backdrop" aria-label="Menüyü kapat" onClick={() => setMobileNavOpen(false)} />
      )}
      <main>
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-label="Menüyü aç"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu />
          </button>
          <label className="global-search">
            <Search size={17} />
            <input placeholder="İş, çalışan veya müşteri ara..." />
          </label>
          <div className="top-actions">
            <button
              className="bell"
              onClick={() =>
                setPage(role === "owner" ? "Bildirim Merkezi" : "Bildirimler")
              }
            >
              <Bell size={19} />
              {unreadCount > 0 && <i>{unreadCount}</i>}
            </button>
            <span className="avatar">{initials}</span>
            <div className="profile-name">
              <b>{displayName}</b>
              <small>{displayRole}</small>
            </div>
            <button className="logout-button" onClick={onLogout} title="Çıkış yap" aria-label="Çıkış yap"><LogOut /></button>
          </div>
        </header>
        <div className="content">
          {syncError && (
            <div className="auth-error" role="alert">
              <b>Bulut kaydı başarısız.</b> {syncError}{" "}
              <button type="button" className="auth-link" onClick={() => setSyncRetry((value) => value + 1)}>
                Tekrar dene
              </button>
            </div>
          )}
          {syncSaving && <div className="auth-notice sync-toast">Değişiklikler kaydediliyor…</div>}
          {content}
        </div>
      </main>
      {role === "owner" && ["Genel Bakış", "Haftalık Takvim", "Video Edit", "Yazılım"].includes(page) && (
        <button className="floating-add" onClick={() => openTaskModal("Genel")}>
          <Plus /> Yeni Görev
        </button>
      )}
      {modal && (
        <NewTaskModal
          onClose={() => setModal(false)}
          onAdd={(task) => {
            setTasks((items) => [task, ...items]);
            setNotifications((items) => [{
              id: Date.now(),
              recipient: task.owner,
              email: team.find((member) => member.name === task.owner)?.email || "",
              title: "Yeni görev atandı",
              message: `${task.title} · ${task.due}${task.description ? ` · ${task.description}` : ""}`,
              createdAt: new Date().toLocaleString("tr-TR"),
              read: false,
            }, ...items]);
          }}
          team={team}
          defaultCategory={newTaskCategory}
          defaultDueDate={newTaskDueDate}
        />
      )}
      {idleCountdown !== null && (
        <div className="modal-backdrop idle-warning">
          <div className="modal idle-warning-card" role="alertdialog" aria-modal="true" aria-labelledby="idle-warning-title">
            <header><div><h2 id="idle-warning-title">Hâlâ çalışıyor musun?</h2><p>4 dakikadır fare veya klavye hareketi algılanmadı.</p></div><AlertCircle /></header>
            <div className="idle-warning-countdown"><strong>{idleCountdown}</strong><span>saniye içinde yanıt verilmezse mesain otomatik kapatılacak.</span></div>
            <footer><button className="end-work" onClick={() => void changeWorkStatus("Çevrimdışı")}>Mesaiyi Bitir</button><button className="primary" onClick={() => { lastActivityRef.current = Date.now(); warningOpenRef.current = false; setIdleCountdown(null); }}>Buradayım, devam et</button></footer>
          </div>
        </div>
      )}
    </div>
  );
}
