"use client";

import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search } from "@/components/search";
import { PaginationNav } from "@/components/pagination";
import { AuditFilters } from "@/components/audit-filters";
import { fetchAuditLogs, fetchAuditFacets } from "@/lib/actions/audit-logs";

const ACTION_STYLES = {
  CREATE: "bg-blue-100 text-blue-700",
  UPLOAD: "bg-indigo-100 text-indigo-700",
  UPDATE: "bg-amber-100 text-amber-700",
  STATUS_CHANGE: "bg-purple-100 text-purple-700",
  DELETE: "bg-red-100 text-red-700",
  SYNC: "bg-emerald-100 text-emerald-700",
  VIEW: "bg-slate-100 text-slate-500",
};

function formatWhen(iso) {
  return new Date(iso).toLocaleString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Render `changes` ({ field: { from, to } }) as compact "field: from → to" lines.
function Changes({ changes }) {
  if (!changes || typeof changes !== "object") return null;
  const entries = Object.entries(changes);
  if (!entries.length) return null;
  return (
    <div className="mt-0.5 space-y-0.5">
      {entries.map(([field, val]) => {
        const from = val && typeof val === "object" ? val.from : undefined;
        const to = val && typeof val === "object" ? val.to : val;
        return (
          <p key={field} className="text-xs text-slate-500">
            <span className="font-medium text-slate-600">{field}:</span>{" "}
            {from !== undefined && <span className="line-through">{String(from)}</span>}{" "}
            {from !== undefined && "→ "}
            <span className="text-slate-700">{String(to)}</span>
          </p>
        );
      })}
    </div>
  );
}

// Build the query params from the URL — must match the shape the page prefetches
// so React Query hydration hits on first render.
function paramsFrom(searchParams) {
  return {
    page: Number(searchParams.get("page")) || 1,
    search: searchParams.get("search") || null,
    action: searchParams.get("action") || null,
    entityType: searchParams.get("entity") || null,
  };
}

export default function AuditLogView() {
  const searchParams = useSearchParams();
  const params = paramsFrom(searchParams);

  const { data, isFetching } = useQuery({
    queryKey: ["audit-logs", params],
    queryFn: () => fetchAuditLogs(params),
    placeholderData: keepPreviousData, // keep the old page visible while the next loads
    staleTime: 30_000,
  });

  const { data: facets } = useQuery({
    queryKey: ["audit-facets"],
    queryFn: fetchAuditFacets,
    staleTime: 60_000,
  });

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const pageSize = data?.pageSize ?? 25;
  const currentPage = data?.page ?? params.page;
  const first = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const last = Math.min(currentPage * pageSize, total);
  const { search, action, entityType } = params;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <Search placeholder="Search actor, summary, entity…" />
        </div>
        <AuditFilters actions={facets?.actions ?? []} entities={facets?.entities ?? []} />
      </div>

      <div className={`text-xs transition-opacity ${isFetching ? "opacity-60" : ""}`}>
        <Table className="border border-slate-200 rounded-md text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              {["When", "User", "Action", "Entity", "Details"].map((h) => (
                <TableHead
                  key={h}
                  className="h-8 px-3 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                >
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="border-b-0 hover:bg-transparent">
                <TableCell colSpan={5} className="px-3 py-8 text-center text-slate-500">
                  No audit entries{search || action || entityType ? " match these filters" : " yet"}.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id} className="align-top">
                  <TableCell className="whitespace-nowrap px-3 py-1.5 text-slate-500">{formatWhen(r.createdAt)}</TableCell>
                  <TableCell className="px-3 py-1.5">
                    <span className="font-medium text-slate-800">{r.actorName || r.actorEmail || "Unknown"}</span>
                    {r.actorRole && <span className="ml-1.5 text-[10px] uppercase tracking-wide text-slate-400">{r.actorRole}</span>}
                  </TableCell>
                  <TableCell className="px-3 py-1.5">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${ACTION_STYLES[r.action] || "bg-slate-100 text-slate-600"}`}>
                      {r.action.replace("_", " ")}
                    </span>
                  </TableCell>
                  <TableCell className="px-3 py-1.5">
                    <span className="text-slate-700">{r.entityType}</span>
                    {r.entityId && <span className="ml-1.5 text-[10px] text-slate-400">{r.entityId}</span>}
                  </TableCell>
                  <TableCell className="px-3 py-1.5">
                    {r.summary && <span className="text-slate-700">{r.summary}</span>}
                    <Changes changes={r.changes} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            {total === 0 ? "0 entries" : `Showing ${first}–${last} of ${total} entries`}
          </p>
          <PaginationNav totalPages={totalPages} />
        </div>
      </div>
    </div>
  );
}
