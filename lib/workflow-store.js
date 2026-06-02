"use client";

const STORAGE_KEY = "board-report-workflow";

export function getWorkflow() {
  if (typeof window === "undefined") {
    return { monthStatus: {}, monthPreparer: {}, monthApprover: {} };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw
      ? JSON.parse(raw)
      : { monthStatus: {}, monthPreparer: {}, monthApprover: {} };
  } catch {
    return { monthStatus: {}, monthPreparer: {}, monthApprover: {} };
  }
}

function saveWorkflow(w) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(w));
}

export function getMonthStatus(month) {
  const w = getWorkflow();
  return w.monthStatus[month] || "Open";
}

export function setMonthStatus(month, status, userName) {
  const w = getWorkflow();
  w.monthStatus[month] = status;
  if (status === "In Review") w.monthPreparer[month] = userName;
  if (status === "Approved" || status === "Closed")
    w.monthApprover[month] = userName;
  saveWorkflow(w);
}

export function getMonthPreparer(month) {
  const w = getWorkflow();
  return w.monthPreparer[month] || null;
}

export function getMonthApprover(month) {
  const w = getWorkflow();
  return w.monthApprover[month] || null;
}
