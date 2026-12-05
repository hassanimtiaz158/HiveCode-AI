import { ApiError } from "../services/api";
import { inferDemoUserProfile } from "./roles";

const STORAGE_KEY = "hivecode_local_users";
const memoryUsers = new Map();

function readStore() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // Fall back to in-memory map if storage is restricted.
  }
  return Object.fromEntries(memoryUsers.entries());
}

function writeStore(recordMap) {
  for (const [key, val] of Object.entries(recordMap)) {
    memoryUsers.set(key, val);
  }
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recordMap));
    }
  } catch {
    // Ignore storage write failures.
  }
}

export function registerLocalUser({ fullName, email, password, phoneNumber, role = "user" }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const users = readStore();
  if (users[normalizedEmail]) {
    throw new ApiError(409, "An account with this email already exists. Please sign in.");
  }

  users[normalizedEmail] = {
    id: `local-${Date.now().toString(36)}`,
    email: normalizedEmail,
    full_name: String(fullName || "").trim(),
    phone: phoneNumber || null,
    role: role === "developer" ? "developer" : "user",
    password: String(password || ""),
    is_verified: false,
  };
  writeStore(users);
  return users[normalizedEmail];
}

export function verifyLocalUser(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const users = readStore();
  if (users[normalizedEmail]) {
    users[normalizedEmail].is_verified = true;
    writeStore(users);
  }
}

export function authenticateLocalUser(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const users = readStore();
  const registered = users[normalizedEmail];

  if (registered) {
    if (registered.password !== String(password || "")) {
      throw new ApiError(401, "Invalid credentials");
    }
    if (!registered.is_verified) {
      throw new ApiError(403, "Email not verified");
    }
    return {
      id: registered.id,
      email: registered.email,
      full_name: registered.full_name,
      role: registered.role,
    };
  }

  return inferDemoUserProfile(normalizedEmail);
}
