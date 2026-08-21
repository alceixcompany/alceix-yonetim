import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../app/dashboard-app.tsx", import.meta.url), "utf8");

test("every rendered button has an action or submits a form", () => {
  const buttons = source.match(/<button\b[\s\S]*?<\/button>/g) || [];
  const inert = buttons.filter((button) => !button.includes("onClick=") && !button.includes('type="submit"'));
  assert.equal(inert.length, 0, `Found inert buttons: ${inert.map((button) => button.replace(/\s+/g, " ").slice(0, 90)).join(" | ")}`);
});

test("all role navigation destinations have implemented content", () => {
  const destinations = [
    "Genel Bakış", "Müşteri Firmalar", "Satış Havuzu", "Haftalık Takvim",
    "Çalışanlar", "Roller ve Yetkiler", "Video Edit", "Yazılım",
    "Telefon Aramaları", "SEO & Reklam", "Gelir / Gider", "Bildirim Merkezi", "Raporlar",
    "Ayarlar", "Ana Sayfam", "Mesai Takibi", "Haftalık Planım", "Dosyalar",
    "Bildirimler", "Profilim", "Satış Paneli", "Satış Aramaları",
  ];
  for (const destination of destinations) assert.ok(source.includes(`"${destination}"`), `${destination} is missing`);
});

test("mobile navigation can be dismissed without changing desktop collapse state", () => {
  assert.match(source, /const \[mobileNavOpen, setMobileNavOpen\] = useState\(false\)/);
  assert.match(source, /className="mobile-nav-close"/);
  assert.match(source, /className="mobile-nav-backdrop"/);
  assert.match(source, /setMobileNavOpen\(false\)/);
  assert.match(source, /aria-expanded=\{mobileNavOpen\}/);
});

test("role is locked to the authenticated session", () => {
  assert.doesNotMatch(source, /className="role-switch"/);
  assert.doesNotMatch(source, /setActiveRole/);
  assert.match(source, /const role: Role = session\.role/);
});

test("personal employee pages use the authenticated account", () => {
  assert.match(source, /person=\{session\.name\}/);
  assert.match(source, /assignedPerson=\{session\.name\}/);
  assert.doesNotMatch(source, /Günaydın Zeynep/);
});

test("role permissions and actions are durable data", () => {
  assert.doesNotMatch(source, /Math\.random\(\).*permissions/);
  assert.match(source, /roleDefinitions/);
  assert.match(source, /permissions: \{ \.\.\.item\.permissions/);
  assert.match(source, /roleDefinitions, captureRequest, schemaVersion/);
  assert.match(source, /workHistory: \{ \[session\.uid\]: \{ \[record\.workDate\]: saved \} \}/);
});

test("employees can have multiple specialist roles", () => {
  assert.match(source, /roles\?: string\[\]/);
  assert.match(source, /selectedRoles/);
  assert.match(source, /staffRoles: roles/);
  assert.match(source, /assignedRoles\.some/);
  assert.match(source, /memberRoles\(x\)\.includes\(role\)/);
  assert.match(source, /"İçerik Paylaşım Uzmanı"/);
  assert.match(source, /"Blog Yazarı"/);
  assert.match(source, /const assignableRoles: StaffRole\[\]/);
  assert.match(source, /const assignableRoles: StaffRole\[\] = \[\s*"Yazılımcı"/);
  assert.match(source, /"Google My Business Yayın Uzmanı"/);
  assert.match(source, /"Tasarım Uzmanı"/);
  assert.match(source, /roles=\{teamAssignableRoles\}/);
  assert.match(source, /redistributeGeneratedTasks/);
  assert.match(source, /taskRequiredRole/);
  assert.match(source, /\[\.\.\.salesNav, \.\.\.employeeNav\]/);
});

test("employee and role changes are explicitly persisted to Firestore", () => {
  assert.match(source, /const saveTeamMember = async/);
  assert.match(source, /const batch = writeBatch\(db\)/);
  assert.match(source, /await batch\.commit\(\)/);
  assert.match(source, /team: nextTeam, tasks: nextTasks/);
  assert.match(source, /const previousEmail = previous\?\.email/);
  assert.match(source, /const saveRoleDefinitions = async/);
  assert.match(source, /await onSave\(roles\)/);
  assert.match(source, /roles=\{teamAssignableRoles\}/);
});

test("all dashboard and finance writes report failures and only confirm successful saves", () => {
  assert.match(source, /const \[syncError, setSyncError\]/);
  assert.match(source, /const lastFinancePayload = useRef/);
  assert.match(source, /reportFirestoreError\("Dashboard değişiklikleri", error\)/);
  assert.match(source, /reportFirestoreError\("Finans değişiklikleri", error\)/);
  assert.match(source, /await setDoc\([\s\S]*?lastCloudPayload\.current = serialized/);
  assert.match(source, /await setDoc\([\s\S]*?lastFinancePayload\.current = serialized/);
  assert.match(source, /Bulut kaydı başarısız/);
  assert.match(source, /setSyncRetry\(\(value\) => value \+ 1\)/);
});

test("company edits wait for an atomic Firestore save before closing", () => {
  assert.match(source, /const saveClientCompany = async/);
  assert.match(source, /clientFees: fees/);
  assert.match(source, /await batch\.commit\(\);[\s\S]*?setClients\(nextClients\)/);
  assert.match(source, /await onSave\(\{/);
  assert.match(source, /Firma kaydedilemedi/);
  assert.match(source, /onSaveClient=\{saveClientCompany\}/);
});

test("task creation uses real team and schedule data", () => {
  assert.match(source, /activeTeam = team\.filter/);
  assert.match(source, /repeatDays: repeat \? selectedDays : \[\]/);
  assert.match(source, /tasks=\{tasks\}/);
});

test("client plans replace clones and manual tasks do not repeat by default", () => {
  assert.match(source, /const \[repeat, setRepeat\] = useState\(false\)/);
  assert.match(source, /sourceClientId: client\.id/);
  assert.match(source, /task\.sourceClientId !== client\.id/);
  assert.match(source, /taskCloneCleanupVersion/);
  assert.match(source, /taskCloneCleanupVersion !== 3/);
  assert.match(source, /syncClientPlanTasks/);
  assert.match(source, /buildClientTasks\(client, team\)/);
});

test("client package supports My Business and monthly design batches", () => {
  assert.match(source, /Google My Business Yayını/);
  assert.match(source, /monthlyPostDesigns/);
  assert.match(source, /monthlyStoryDesigns/);
  assert.match(source, /Her ayın 1\. günü · 09:00/);
  assert.match(source, /monthlyDesignDue/);
  assert.match(source, /İçerik Tasarım/);
  assert.match(source, /value\.includes\("story tasarımı"\).*return "Tasarım Uzmanı"/);
  assert.match(source, /monthlyDesignDue,\s*"Tasarım Uzmanı"/);
});

test("employee navigation no longer exposes the kanban task page", () => {
  const employeeNavigation = source.match(/const employeeNav = \[[\s\S]*?\] as const;/)?.[0] || "";
  assert.doesNotMatch(employeeNavigation, /Görevlerim/);
  assert.doesNotMatch(source, /if \(page === "Görevlerim"\)/);
});

test("work timer persists and enforces the idle policy", () => {
  assert.match(source, /workRecords/);
  assert.match(source, /const elapsed = Math\.floor\(\(now - lastWorkTickRef\.current\) \/ 1000\)/);
  assert.match(source, /if \(document\.hidden\) return/);
  assert.match(source, /visibilitychange/);
  assert.match(source, /const IDLE_LIMIT_MS = 4 \* 60 \* 1000/);
  assert.match(source, /now - lastActivityRef\.current >= IDLE_LIMIT_MS/);
  assert.match(source, /setIdleCountdown\(IDLE_GRACE_SECONDS\)/);
  assert.match(source, /setWorkStatus\("Çevrimdışı"\)/);
  assert.match(source, /Buradayım, devam et/);
  assert.match(source, /getDisplayMedia/);
  assert.match(source, /const CAPTURE_INTERVAL_MS = 15 \* 60 \* 1000/);
  assert.match(source, /captureStreamReady/);
  assert.match(source, /readAsDataURL\(blob\)/);
  assert.match(source, /collection\(db, "companies", session\.companyId, "captures"\)/);
});

test("employee can see durable total work time", () => {
  assert.match(source, /totalSeconds\?: number/);
  assert.match(source, /Toplam kayıtlı mesain/);
  assert.match(source, /workTotalBaseRef/);
  assert.match(source, /workHistory/);
  assert.match(source, /Son 1 gün/);
  assert.match(source, /Son 3 gün/);
  assert.match(source, /Son 1 hafta/);
  assert.match(source, /Günlük Mesai Geçmişi/);
  assert.match(source, /useState<1 \| 3 \| 7>\(1\)/);
});

test("weekly calendar shows tasks on their real day and completes them inline", () => {
  assert.match(source, /taskIsOnDay/);
  assert.match(source, /due === day \|\| due\.startsWith\(`\$\{day\} `\)/);
  assert.doesNotMatch(source, /if \(due\.startsWith\(day\)/);
  assert.match(source, /onClick=\{\(\) => toggleDone\(task, weekDates\[di\]\)\}/);
  assert.match(source, /runTransaction\(db, async \(transaction\)/);
  assert.match(source, /setTaskCompletion\(task, date, completed\)/);
  assert.match(source, /completedDates\?: string\[\]/);
  assert.match(source, /const taskCompany/);
  assert.match(source, /const companyGroupsForDay/);
  assert.match(source, /Yapılmayanlar/);
  assert.match(source, /Yapılanlar/);
  assert.match(source, /openCompanyByDate/);
  assert.match(source, /completed\.length === 0 \? "not-started" : pending\.length === 0 \? "all-done" : "in-progress"/);
  assert.match(source, /calendar-task-description/);
  assert.match(source, /!employee && onSaveDescription/);
  assert.match(source, /Açıklamayı düzenle/);
  assert.match(source, /Görev açıklaması/);
  assert.match(source, /description: previous\.description/);
  assert.doesNotMatch(source, /calendar-task-summary/);
  assert.match(source, /placeholder="Bu haftada firma veya görev ara…"/);
  assert.match(source, /const normalizeSearchText/);
  assert.match(source, /searchTerms\.every/);
  assert.match(source, /Takvim görevlerinde ara/);
  assert.match(source, /calendar-search-count/);
  assert.match(source, /const doneDifference/);
  assert.match(source, /<WeeklyCalendar\s+employee/);
  assert.match(source, /calendar-day-add/);
  assert.match(source, /onCreate\?\.\(weekDates\[di\]\)/);
  assert.match(source, /defaultDueDate/);
  assert.match(source, /currentMonday/);
  assert.match(source, /weekOffset \* 7/);
  assert.match(source, /setWeekOffset\(\(value\) => value \+ 1\)/);
  assert.doesNotMatch(source, /const weekStarts = \[/);
});

test("deleting a client also removes its calendar work and finance entry", () => {
  assert.match(source, /const removeClientCompany = async \(client: ClientCompany\)/);
  assert.match(source, /taskBelongsToClient\(task, client\)/);
  assert.match(source, /delete nextFees\[String\(client\.id\)\]/);
  assert.match(source, /onDeleteClient=\{removeClientCompany\}/);
  assert.match(source, /transaction\.set\(stateRef/);
  assert.match(source, /transaction\.set\(financeRef/);
});

test("owner can edit and permanently delete calendar tasks", () => {
  assert.match(source, /function CalendarTaskEditModal/);
  assert.match(source, /onEditTask=\{saveCalendarTask\}/);
  assert.match(source, /onDeleteTask=\{deleteCalendarTask\}/);
  assert.match(source, /calendar-task-edit/);
  assert.match(source, /calendar-task-delete/);
  assert.match(source, /calendarOverride: Boolean\(task\.planItemKey\)/);
  assert.match(source, /suppressedPlanItemKeys/);
  assert.match(source, /remoteSuppressed\.add\(selected\.planItemKey\)/);
});

test("reports use live company, employee, task and finance data", () => {
  assert.match(source, /function ReportsPage\(\{ tasks, clients, team, transactions \}/);
  assert.match(source, /"general" \| "company" \| "employee"/);
  assert.match(source, /Firma Odaklı/);
  assert.match(source, /Çalışan Odaklı/);
  assert.match(source, /taskBelongsToClient\(task, selectedCompany\)/);
  assert.match(source, /const completionRate = scopedTasks\.length/);
  assert.match(source, /const exportReport = \(\) => downloadCsvFile/);
  assert.match(source, /Detaylı Aktivite Raporu/);
});

test("finance chart uses saved transactions and transactions are editable", () => {
  assert.match(source, /function FinanceTransactionModal\(\{ item, onClose, onSave \}/);
  assert.match(source, /item \? "İşlemi Düzenle" : "Yeni Gelir \/ Gider"/);
  assert.match(source, /const cashFlow = \[\.\.\.transactions\]/);
  assert.match(source, /points=\{chartPoints\(\(row\) => row\.balance\)\}/);
  assert.match(source, /işlemini düzenle/);
  assert.match(source, /items\.map\(\(existing\) => existing\.id === item\.id \? item : existing\)/);
  assert.match(source, /label="Toplam Gelir"/);
  assert.match(source, /label="Toplam Gider"/);
  assert.match(source, /label="Net Kâr"/);
  assert.match(source, /<circle cx=\{chartX\(index\)\} cy=\{chartY\(row\.balance\)\}/);
  assert.match(source, /cash-flow-summary/);
  assert.match(source, /\["Genel Bakış", "Haftalık Takvim", "Video Edit", "Yazılım"\]\.includes\(page\)/);
});

test("owner overview uses live weekly task and monthly finance data", () => {
  assert.match(source, /function OwnerDashboard\(\{[\s\S]*?transactions,/);
  assert.match(source, /const weeklyProgress = dashboardWeekDates\.map/);
  assert.match(source, /taskOnDashboardDay/);
  assert.match(source, /const todayTasks = tasks/);
  assert.match(source, /const monthlyNet = transactions/);
  assert.match(source, /value=\{tl\(monthlyNet\)\}/);
  assert.match(source, /row\.completed\}\/\{row\.total/);
  assert.match(source, /transactions=\{transactions\}/);
});

test("overdue work alerts the owner every day until completion", () => {
  assert.match(source, /dedupeKey = `overdue:\$\{task\.id\}:\$\{today\}`/);
  assert.match(source, /Görev tamamlanana kadar günlük hatırlatma gönderilir/);
  assert.match(source, /task\.status !== "Tamamlandı"/);
  assert.match(source, /Gecikmiş görev/);
});

test("admin can assign dated work by role and video editors get a simple calendar", () => {
  assert.match(source, /Görev Rolü/);
  assert.match(source, /targetRole === "Video Editör" \? "Video Edit"/);
  assert.match(source, /Bu videoyu editle/);
  assert.match(source, /title="Video Edit Takvimim"/);
  assert.match(source, /task\.owner === session\.name && task\.category === "Video Edit"/);
  assert.match(source, /title="Video Edit Haftalık Takvimi"/);
  assert.match(source, /tasks\.filter\(\(task\) => task\.category === "Video Edit"\)/);
});

test("work can start independently and screen sharing can be retried", () => {
  assert.match(source, /setWorkStatus\(next\);[\s\S]*?if \(next === "Çalışıyor" && screenCaptureRequired && !screenStreamRef\.current\) void enableScreenCapture\(false\)/);
  assert.match(source, /navigator\.mediaDevices\?\.getDisplayMedia/);
  assert.match(source, /Paylaşımı Aç/);
  assert.match(source, /manualWorkStatusRef\.current = next/);
  assert.match(source, /manualWorkStatusRef\.current === null/);
  assert.match(source, /remoteStatus === manualWorkStatusRef\.current/);
  assert.match(source, /window\.self !== window\.top/);
  assert.match(source, /window\.open\(window\.location\.href/);
  assert.match(source, /setCaptureRequesting\(true\)/);
  assert.match(source, /void captureScreen\(\)/);
  assert.match(source, /screenCaptureRequired\?: boolean/);
  assert.match(source, /Ekran İsteğe Bağlı/);
});

test("notifications support individual and role-scoped bulk deletion", () => {
  assert.match(source, /onDelete: \(ids: number\[\]\) => void/);
  assert.match(source, /Görünenleri Toplu Sil/);
  assert.match(source, /onDelete\(visible\.map\(\(item\) => item\.id\)\)/);
  assert.match(source, /const deleteNotifications = \(ids: number\[\]\)/);
});

test("owner work tracking uses live employee records and real captures", () => {
  assert.match(source, /collection\(db, "companies", session\.companyId, "captures"\)/);
  assert.match(source, /workRecords: Record<string, WorkRecord>/);
  assert.match(source, /screenCaptures: ScreenCapture\[\]/);
  assert.match(source, /capture\.url/);
});

test("visual and video stories follow separate workflows", () => {
  assert.match(source, /Günlük Görsel Story/);
  assert.match(source, /Günlük Video Story/);
  assert.match(source, /`Görsel Story \$\{i \+ 1\}`,[\s\S]*?"İçerik & Blog Uzmanı"/);
  assert.match(source, /`Video Story \$\{i \+ 1\}`,[\s\S]*?"Video Editör"/);
  assert.match(source, /storyTaskMigrationVersion/);
});
