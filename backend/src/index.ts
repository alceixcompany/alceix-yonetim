import cors from "cors";
import express from "express";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { onRequest } from "firebase-functions/v2/https";

initializeApp();
const db = getFirestore();
const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

type RequestWithUser = express.Request & { user?: { uid: string; role: string; companyId: string } };

async function authenticate(req: RequestWithUser, res: express.Response, next: express.NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Oturum gerekli" });
  try {
    const decoded = await getAuth().verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      role: String(decoded.role ?? "employee"),
      companyId: String(decoded.companyId ?? ""),
    };
    if (!req.user.companyId) return res.status(403).json({ error: "Firma ataması bulunamadı" });
    next();
  } catch {
    return res.status(401).json({ error: "Geçersiz oturum" });
  }
}

function ownerOnly(req: RequestWithUser, res: express.Response, next: express.NextFunction) {
  if (req.user?.role !== "owner") return res.status(403).json({ error: "Firma sahibi yetkisi gerekli" });
  next();
}

app.use(authenticate);

app.get("/tasks", async (req: RequestWithUser, res) => {
  const query = db.collection("tasks").where("companyId", "==", req.user!.companyId);
  const snapshot = await query.get();
  const tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  res.json(req.user!.role === "owner" ? tasks : tasks.filter(task => "assigneeId" in task && task.assigneeId === req.user!.uid));
});

app.post("/tasks", ownerOnly, async (req: RequestWithUser, res) => {
  const task = {
    ...req.body,
    companyId: req.user!.companyId,
    createdBy: req.user!.uid,
    status: "Bekliyor",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  const created = await db.collection("tasks").add(task);
  res.status(201).json({ id: created.id, ...task });
});

app.patch("/tasks/:id/status", async (req: RequestWithUser, res) => {
  const ref = db.collection("tasks").doc(String(req.params.id));
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.companyId !== req.user!.companyId) return res.status(404).json({ error: "Görev bulunamadı" });
  if (req.user!.role !== "owner" && snap.data()?.assigneeId !== req.user!.uid) return res.status(403).json({ error: "Bu görevi değiştiremezsiniz" });
  await ref.update({ status: req.body.status, updatedAt: FieldValue.serverTimestamp() });
  res.json({ ok: true });
});

app.get("/employees", ownerOnly, async (req: RequestWithUser, res) => {
  const snapshot = await db.collection("users").where("companyId", "==", req.user!.companyId).get();
  res.json(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
});

app.get("/roles", ownerOnly, async (req: RequestWithUser, res) => {
  const snapshot = await db.collection("roles").where("companyId", "==", req.user!.companyId).get();
  res.json(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
});

app.put("/roles/:id", ownerOnly, async (req: RequestWithUser, res) => {
  await db.collection("roles").doc(String(req.params.id)).set({ ...req.body, companyId: req.user!.companyId, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  res.json({ ok: true });
});

export const api = onRequest({ region: "europe-west1" }, app);
