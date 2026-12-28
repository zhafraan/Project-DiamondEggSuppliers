import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, getFirestore, setDoc } from "firebase/firestore";

const ROOT = process.cwd();

function loadEnvFile(filename) {
  const fullPath = path.join(ROOT, filename);
  if (!fs.existsSync(fullPath)) {
    return;
  }
  const content = fs.readFileSync(fullPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env) || process.env[key] === "") {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

function parseArgs(argv) {
  const args = {
    mode: "auto",
    keyPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || "",
    withInitialData: false,
    resetPasswords: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--with-initial-data") {
      args.withInitialData = true;
    } else if (token === "--reset-passwords") {
      args.resetPasswords = true;
    } else if (token.startsWith("--mode=")) {
      args.mode = token.slice("--mode=".length);
    } else if (token === "--key" && argv[i + 1]) {
      args.keyPath = argv[i + 1];
      i += 1;
    } else if (token.startsWith("--key=")) {
      args.keyPath = token.slice("--key=".length);
    }
  }

  return args;
}

function findServiceAccountFile(explicitPath) {
  if (explicitPath) {
    const resolved = path.resolve(ROOT, explicitPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`File service account tidak ditemukan: ${resolved}`);
    }
    return resolved;
  }

  const entries = fs.readdirSync(ROOT);
  const match = entries.find(
    (name) =>
      name.endsWith(".json") &&
      (name.includes("firebase-adminsdk") ||
        name.startsWith("service-account") ||
        name === "serviceAccountKey.json"),
  );

  return match ? path.join(ROOT, match) : null;
}

function buildStaffAccounts() {
  const fallbackPassword = process.env.SEED_DEFAULT_PASSWORD || "";
  const accounts = [
    {
      role: "owner",
      name: process.env.SEED_OWNER_NAME || "Pemilik Diamond Egg",
      email: process.env.SEED_OWNER_EMAIL || "owner@diamondegg.id",
      phone: process.env.SEED_OWNER_PHONE || "6281234567890",
      password: process.env.SEED_OWNER_PASSWORD || fallbackPassword,
    },
    {
      role: "admin",
      name: process.env.SEED_ADMIN_NAME || "Admin Diamond Egg",
      email: process.env.SEED_ADMIN_EMAIL || "admin@diamondegg.id",
      phone: process.env.SEED_ADMIN_PHONE || "6281234567891",
      password: process.env.SEED_ADMIN_PASSWORD || fallbackPassword,
    },
    {
      role: "karyawan",
      name: process.env.SEED_KARYAWAN_NAME || "Karyawan Kios",
      email: process.env.SEED_KARYAWAN_EMAIL || "karyawan@diamondegg.id",
      phone: process.env.SEED_KARYAWAN_PHONE || "6281234567892",
      password: process.env.SEED_KARYAWAN_PASSWORD || fallbackPassword,
    },
  ];

  const missingPasswords = accounts
    .filter((item) => !item.password || item.password.length < 6)
    .map((item) => item.role.toUpperCase());

  if (missingPasswords.length > 0) {
    throw new Error(
      [
        `Password untuk peran ${missingPasswords.join(", ")} belum diisi atau kurang dari 6 karakter.`,
        "Set environment variable sebelum menjalankan skrip, contoh PowerShell:",
        '  $env:SEED_OWNER_PASSWORD="PasswordOwner123!"',
        '  $env:SEED_ADMIN_PASSWORD="PasswordAdmin123!"',
        '  $env:SEED_KARYAWAN_PASSWORD="PasswordKaryawan123!"',
        "  pnpm seed:staff --with-initial-data",
      ].join("\n"),
    );
  }

  return accounts;
}

function buildUserDoc(uid, account, nowIso) {
  return {
    id: uid,
    name: account.name,
    phone: account.phone,
    phoneCompleted: true,
    email: account.email,
    authProvider: "password",
    role: account.role,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function buildInitialProductDoc(nowIso) {
  return {
    id: "telur-ayam-negeri",
    name: "Telur Ayam Negeri",
    sku: "TELUR-NEGERI-01",
    stockInKg: 100,
    crateWeightKg: 10,
    pricePerKg: 28000,
    pricePerCrate: 270000,
    latestCostPerKg: 24500,
    minStockThresholdKg: 20,
    isAvailable: true,
    updatedAt: nowIso,
  };
}

function buildInitialSettingsDoc(nowIso) {
  return {
    id: "store_config",
    storeName: "Diamond Egg Suppliers",
    storeAddress:
      "Gg. III, Mulyoharjo, Kec. Pemalang, Kabupaten Pemalang, Jawa Tengah 52313",
    storeWhatsapp: "6281234567890",
    defaultDeliveryFee: 10000,
    freeDeliveryMinKg: 20,
    allowManualDeliveryFee: true,
    bankName: "BCA",
    bankAccountNumber: "",
    bankAccountHolder: "Diamond Egg Suppliers",
    qrisImageUrl: "",
    bootstrapped: true,
    updatedAt: nowIso,
  };
}

function base64UrlEncode(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
  return buffer
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function mintGoogleAccessToken(serviceAccount) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: [
        "https://www.googleapis.com/auth/identitytoolkit",
        "https://www.googleapis.com/auth/datastore",
      ].join(" "),
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(serviceAccount.private_key));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      `Gagal mendapatkan token OAuth2 Google: ${JSON.stringify(tokenJson)}`,
    );
  }
  return tokenJson.access_token;
}

function toFirestoreValue(value) {
  if (typeof value === "string") {
    return { stringValue: value };
  }
  if (typeof value === "boolean") {
    return { booleanValue: value };
  }
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  throw new Error(`Tipe field Firestore tidak didukung: ${typeof value}`);
}

function toFirestoreDocument(record) {
  const fields = {};
  for (const [key, val] of Object.entries(record)) {
    fields[key] = toFirestoreValue(val);
  }
  return { fields };
}

async function upsertFirestoreRestDoc(projectId, accessToken, docPath, data) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(toFirestoreDocument(data)),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(
      `Gagal menulis Firestore ${docPath}: ${JSON.stringify(json)}`,
    );
  }
  return json;
}

async function firestoreRestDocExists(projectId, accessToken, docPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.ok;
}

async function ensureAuthUserAdmin(
  projectId,
  accessToken,
  account,
  resetPasswords,
) {
  const lookupUrl = `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`;
  const lookupRes = await fetch(lookupUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: [account.email] }),
  });
  const lookupJson = await lookupRes.json();
  if (!lookupRes.ok) {
    throw new Error(
      `Gagal memeriksa akun ${account.email}: ${JSON.stringify(lookupJson)}`,
    );
  }

  const existing = lookupJson.users?.[0];
  if (existing?.localId) {
    if (resetPasswords) {
      const updateUrl = `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`;
      const updateRes = await fetch(updateUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          localId: existing.localId,
          displayName: account.name,
          password: account.password,
          emailVerified: true,
        }),
      });
      if (!updateRes.ok) {
        const errJson = await updateRes.json();
        throw new Error(
          `Gagal memperbarui password ${account.email}: ${JSON.stringify(errJson)}`,
        );
      }
    }
    return { uid: existing.localId, created: false };
  }

  const createUrl = `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts`;
  const createRes = await fetch(createUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: account.email,
      password: account.password,
      displayName: account.name,
      emailVerified: true,
    }),
  });
  const createJson = await createRes.json();
  if (!createRes.ok || !createJson.localId) {
    throw new Error(
      `Gagal membuat akun Auth ${account.email}: ${JSON.stringify(createJson)}`,
    );
  }
  return { uid: createJson.localId, created: true };
}

async function runServiceAccountMode(serviceAccountPath, accounts, options) {
  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
  const projectId = serviceAccount.project_id;
  if (!projectId || !serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error(
      `File service account tidak valid: ${serviceAccountPath}`,
    );
  }

  console.log(
    `[Service Account] Menghubungkan ke proyek Firebase "${projectId}"...`,
  );
  const accessToken = await mintGoogleAccessToken(serviceAccount);
  const nowIso = new Date().toISOString();

  const summary = [];
  for (const account of accounts) {
    const { uid, created } = await ensureAuthUserAdmin(
      projectId,
      accessToken,
      account,
      options.resetPasswords,
    );
    await upsertFirestoreRestDoc(
      projectId,
      accessToken,
      `users/${uid}`,
      buildUserDoc(uid, account, nowIso),
    );
    summary.push({
      role: account.role,
      email: account.email,
      uid,
      status: created ? "Auth baru + Firestore dibuat" : "Auth ada + Firestore diperbarui",
    });
  }

  if (options.withInitialData) {
    const productExists = await firestoreRestDocExists(
      projectId,
      accessToken,
      "products/telur-ayam-negeri",
    );
    if (!productExists) {
      await upsertFirestoreRestDoc(
        projectId,
        accessToken,
        "products/telur-ayam-negeri",
        buildInitialProductDoc(nowIso),
      );
      console.log("[Firestore] products/telur-ayam-negeri berhasil dibuat.");
    } else {
      console.log("[Firestore] products/telur-ayam-negeri sudah ada (dilewati).");
    }

    const settingsExists = await firestoreRestDocExists(
      projectId,
      accessToken,
      "settings/store_config",
    );
    if (!settingsExists) {
      await upsertFirestoreRestDoc(
        projectId,
        accessToken,
        "settings/store_config",
        buildInitialSettingsDoc(nowIso),
      );
      console.log("[Firestore] settings/store_config berhasil dibuat.");
    } else {
      console.log("[Firestore] settings/store_config sudah ada (dilewati).");
    }
  }

  console.log("\nBerhasil menginjeksi akun staff ke Firebase:");
  console.table(summary);
}

async function runClientMode(accounts, options) {
  const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error(
      "Konfigurasi NEXT_PUBLIC_FIREBASE_* di .env belum lengkap.",
    );
  }

  console.log(
    `[Client SDK] Menghubungkan ke proyek Firebase "${firebaseConfig.projectId}"...`,
  );
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const nowIso = new Date().toISOString();

  const resolvedAccounts = [];
  for (const account of accounts) {
    let uid = "";
    let authStatus = "";
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        account.email,
        account.password,
      );
      uid = cred.user.uid;
      authStatus = "Auth baru dibuat";
    } catch (error) {
      if (error?.code === "auth/email-already-in-use") {
        const cred = await signInWithEmailAndPassword(
          auth,
          account.email,
          account.password,
        );
        uid = cred.user.uid;
        authStatus = "Auth sudah terdaftar";
      } else {
        throw error;
      }
    }
    await signOut(auth);
    resolvedAccounts.push({ ...account, uid, authStatus });
  }

  const owner = resolvedAccounts.find((item) => item.role === "owner");
  await signInWithEmailAndPassword(auth, owner.email, owner.password);

  const ownerDocSnap = await getDoc(doc(db, "users", owner.uid));
  if (!ownerDocSnap.exists() || ownerDocSnap.data()?.role !== "owner") {
    await signOut(auth);
    console.log("\n3 akun Firebase Authentication sudah siap:");
    console.table(
      resolvedAccounts.map(({ role, email, uid, authStatus }) => ({
        role,
        email,
        uid,
        authStatus,
      })),
    );
    console.log(
      [
        "\n[Perhatian Firestore Rules]",
        "Demi keamanan, firestore.rules melarang client membuat dokumen role='owner' sendiri.",
        "Pilih salah satu cara untuk menyelesaikan injeksi dokumen Firestore:",
        "1) Paling otomatis: unduh Service Account JSON dari Firebase Console -> Project Settings -> Service accounts -> Generate new private key,",
        "   simpan sebagai 'serviceAccountKey.json' di root proyek (sudah di-.gitignore), lalu jalankan ulang:",
        "   pnpm seed:staff --with-initial-data",
        `2) Atau buat 1 dokumen users/${owner.uid} di Firebase Console dengan isi berikut, lalu jalankan ulang 'pnpm seed:staff --with-initial-data' agar Admin, Karyawan, Produk, dan Pengaturan otomatis terisi:`,
        JSON.stringify(buildUserDoc(owner.uid, owner, nowIso), null, 2),
      ].join("\n"),
    );
    return;
  }

  const summary = [
    {
      role: owner.role,
      email: owner.email,
      uid: owner.uid,
      status: `${owner.authStatus} + Firestore owner aktif`,
    },
  ];

  for (const account of resolvedAccounts.filter((item) => item.role !== "owner")) {
    await setDoc(
      doc(db, "users", account.uid),
      buildUserDoc(account.uid, account, nowIso),
      { merge: true },
    );
    summary.push({
      role: account.role,
      email: account.email,
      uid: account.uid,
      status: `${account.authStatus} + Firestore diperbarui`,
    });
  }

  if (options.withInitialData) {
    const productRef = doc(db, "products", "telur-ayam-negeri");
    if (!(await getDoc(productRef)).exists()) {
      await setDoc(productRef, buildInitialProductDoc(nowIso));
      console.log("[Firestore] products/telur-ayam-negeri berhasil dibuat.");
    }
    const settingsRef = doc(db, "settings", "store_config");
    if (!(await getDoc(settingsRef)).exists()) {
      await setDoc(settingsRef, buildInitialSettingsDoc(nowIso));
      console.log("[Firestore] settings/store_config berhasil dibuat.");
    }
  }

  await signOut(auth);
  console.log("\nBerhasil menginjeksi akun staff ke Firebase:");
  console.table(summary);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const accounts = buildStaffAccounts();
  const serviceAccountPath =
    options.mode === "client" ? null : findServiceAccountFile(options.keyPath);

  if (options.mode === "admin" && !serviceAccountPath) {
    throw new Error(
      "Mode admin membutuhkan file Service Account JSON (--key path/ke/serviceAccountKey.json).",
    );
  }

  if (serviceAccountPath) {
    await runServiceAccountMode(serviceAccountPath, accounts, options);
  } else {
    await runClientMode(accounts, options);
  }
}

main().catch((error) => {
  console.error("\nGagal menjalankan injeksi akun Firebase:");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
