import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type AuthError,
} from "firebase/auth";
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { normalizeIndonesianPhone } from "@/lib/domain/phone";
import { isStaffRole } from "@/lib/domain/roles";
import {
  demoCompleteCustomerProfile,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { completeCustomerProfileSchema, staffLoginSchema } from "@/types/api";
import type { UserProfile, UserRole } from "@/types/domain";
import {
  getFirebaseAuth,
  getFirebaseDb,
  getGoogleAuthProvider,
  toIsoDateString,
} from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";

function parseUserProfile(
  id: string,
  data: Record<string, unknown>,
): UserProfile {
  const rawRole = String(data.role ?? "customer");
  const role: UserRole =
    rawRole === "owner" ||
    rawRole === "admin" ||
    rawRole === "karyawan" ||
    rawRole === "customer"
      ? rawRole
      : "customer";

  const phone = typeof data.phone === "string" ? data.phone : "";
  const phoneCompleted =
    typeof data.phoneCompleted === "boolean"
      ? data.phoneCompleted
      : phone.trim().length > 0;

  return {
    id,
    name: typeof data.name === "string" ? data.name : "",
    phone,
    phoneCompleted,
    email: typeof data.email === "string" ? data.email : "",
    authProvider: data.authProvider === "password" ? "password" : "google",
    role,
    isActive: data.isActive !== false,
    createdAt: toIsoDateString(data.createdAt),
    updatedAt: toIsoDateString(data.updatedAt),
  };
}

export function mapFirebaseAuthError(error: unknown): string {
  if (error instanceof Error && !("code" in error)) {
    return error.message;
  }

  const code = (error as Partial<AuthError>)?.code ?? "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau kata sandi tidak sesuai. Periksa kembali data akun Anda.";
    case "auth/invalid-email":
      return "Format email tidak valid.";
    case "auth/user-disabled":
      return "Akun ini sedang nonaktif. Hubungi pengelola toko untuk bantuan.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.";
    case "auth/network-request-failed":
      return "Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.";
    case "auth/popup-closed-by-user":
      return "Jendela masuk Google ditutup sebelum selesai. Silakan coba lagi.";
    case "auth/popup-blocked":
      return "Jendela masuk Google diblokir oleh peramban. Izinkan jendela sembul untuk situs ini.";
    case "permission-denied":
      return "Akses ditolak. Pastikan profil dan peran akun Anda aktif.";
    default:
      return error instanceof Error
        ? error.message
        : "Gagal memproses autentikasi. Silakan coba lagi.";
  }
}

export async function signInCustomerWithGoogle(): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  const credential = await signInWithPopup(auth, getGoogleAuthProvider());
  const user = credential.user;
  const userRef = doc(db, "users", user.uid);
  const existing = await getDoc(userRef);

  if (existing.exists()) {
    const profile = parseUserProfile(
      existing.id,
      existing.data() as Record<string, unknown>,
    );
    if (!profile.isActive) {
      await signOut(auth);
      throw new Error(
        "Akun Anda saat ini dinonaktifkan oleh pengelola toko. Hubungi admin toko untuk bantuan.",
      );
    }
    return profile;
  }

  const nowIso = new Date().toISOString();
  const newProfile: UserProfile = {
    id: user.uid,
    name: user.displayName?.trim() ?? "",
    phone: "",
    phoneCompleted: false,
    email: user.email?.trim() ?? "",
    authProvider: "google",
    role: "customer",
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await setDoc(userRef, newProfile);
  return newProfile;
}

export async function completeCustomerProfile(
  uid: string,
  input: { name: string; phone: string; email?: string },
): Promise<{ name: string; phone: string }> {
  if (isDemoSessionActive()) {
    return demoCompleteCustomerProfile(uid, {
      name: input.name,
      phone: input.phone,
    });
  }

  const parsed = completeCustomerProfileSchema.safeParse({
    name: input.name,
    phone: input.phone,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data profil tidak valid.");
  }

  const normalizedPhone = normalizeIndonesianPhone(parsed.data.phone);
  const trimmedName = parsed.data.name.trim();
  const db = getFirebaseDb();
  const userRef = doc(db, "users", uid);
  const existing = await getDoc(userRef);
  const nowIso = new Date().toISOString();

  if (existing.exists()) {
    await updateDoc(userRef, {
      name: trimmedName,
      phone: normalizedPhone,
      phoneCompleted: true,
      updatedAt: nowIso,
    });
  } else {
    const newProfile: UserProfile = {
      id: uid,
      name: trimmedName,
      phone: normalizedPhone,
      phoneCompleted: true,
      email: input.email?.trim() ?? "",
      authProvider: "google",
      role: "customer",
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await setDoc(userRef, newProfile);
  }

  return { name: trimmedName, phone: normalizedPhone };
}

export async function signInWithEmailUnified(
  email: string,
  password: string,
): Promise<UserProfile> {
  const parsed = staffLoginSchema.safeParse({ email, password });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Email atau kata sandi tidak valid.",
    );
  }

  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  const credential = await signInWithEmailAndPassword(
    auth,
    parsed.data.email,
    parsed.data.password,
  );
  const userRef = doc(db, "users", credential.user.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    await signOut(auth);
    throw new Error("Profil akun belum terdaftar pada sistem.");
  }

  const profile = parseUserProfile(
    snap.id,
    snap.data() as Record<string, unknown>,
  );

  if (!profile.isActive) {
    await signOut(auth);
    throw new Error(
      "Akun ini sedang nonaktif. Hubungi Owner atau Admin untuk mengaktifkannya kembali.",
    );
  }

  return profile;
}

export async function signInStaffWithEmail(
  email: string,
  password: string,
): Promise<UserProfile> {
  const parsed = staffLoginSchema.safeParse({ email, password });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Email atau kata sandi tidak valid.");
  }

  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  const credential = await signInWithEmailAndPassword(
    auth,
    parsed.data.email,
    parsed.data.password,
  );
  const userRef = doc(db, "users", credential.user.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    await signOut(auth);
    throw new Error("Profil akun staf belum terdaftar pada sistem.");
  }

  const profile = parseUserProfile(
    snap.id,
    snap.data() as Record<string, unknown>,
  );

  if (!isStaffRole(profile.role)) {
    await signOut(auth);
    throw new Error(
      "Akun ini terdaftar sebagai Pembeli. Silakan masuk melalui halaman Masuk.",
    );
  }

  if (!profile.isActive) {
    await signOut(auth);
    throw new Error(
      "Akun staf ini sedang nonaktif. Hubungi Owner atau Admin untuk mengaktifkannya kembali.",
    );
  }

  return profile;
}

export async function signOutCurrentUser(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, "users", uid),
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(
        parseUserProfile(
          snapshot.id,
          snapshot.data() as Record<string, unknown>,
        ),
      );
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(new Error(mapFirebaseAuthError(error)));
    },
  );
}
