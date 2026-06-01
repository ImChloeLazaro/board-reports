"use client";

const STORAGE_KEY = "board-report-uploads";

export function getUploads() {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveUpload(key, data) {
  const uploads = getUploads();
  const existing = uploads[key] || {};
  uploads[key] = {
    ...existing,
    ...data,
    uploadedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(uploads));
}

export function deleteUpload(key) {
  const uploads = getUploads();
  delete uploads[key];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(uploads));
}

export function getUpload(key) {
  const uploads = getUploads();
  return uploads[key] || null;
}

export function clearAll() {
  localStorage.removeItem(STORAGE_KEY);
}
