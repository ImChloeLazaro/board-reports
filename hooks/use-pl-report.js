"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { saveProfitLossReport, updatePLReportStatus } from "@/lib/actions/pl";
import { updateReportValue } from "@/lib/actions/report-values";
import { applyValueEdit } from "@/lib/report-cache";
import { toast } from "sonner";
import { ImSpinner3 } from "react-icons/im";

export function usePlReport(month) {
  const queryClient = useQueryClient();

  const { data: dbReport, isLoading } = useQuery({
    queryKey: ["pl-report", month],
    queryFn: async () => {
      const res = await fetch(`/api/pl/${month}`);
      if (!res.ok) throw new Error("Failed to fetch report");
      return res.json();
    },
    enabled: !!month,
  });

  const saveMutation = useMutation({
    mutationFn: saveProfitLossReport,
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ["pl-report", month] });
      toast.success("Report saved to database", {
        description: `${report.itemCount} items · ${report.reportId}`,
      });
      return report;
    },
    onError: (err) => {
      toast.error("Failed to save report", { description: err.message });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ reportId, newStatus }) => updatePLReportStatus(reportId, newStatus),
    onSuccess: (result) => {
      queryClient.setQueryData(["pl-report", month], (old) => {
        if (!old) return old;
        return {
          ...old,
          status: result.status,
          approver: result.approver,
          reviewer: result.reviewer,
        };
      });
      queryClient.invalidateQueries({ queryKey: ["pl-report", month] });
      toast.success(`Status updated to ${result.status}`);
    },
    onError: (err) => {
      toast.error("Failed to update status", { description: err.message });
    },
  });

  const valueMutation = useMutation({
    mutationFn: (vars) => updateReportValue(vars),
    // Optimistically patch the cached report, remembering the previous value
    // so we can roll back if the server rejects the edit.
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: ["pl-report", month] });
      const prev = queryClient.getQueryData(["pl-report", month]);
      queryClient.setQueryData(["pl-report", month], (old) => applyValueEdit(old, vars));
      const toastId = `value-${vars.rowId}-${vars.columnName}`;
      toast.loading("Updating value…", {
        id: toastId,
        icon: <ImSpinner3 className="size-4 animate-spin text-black" />,
      });
      return { prev, toastId };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev !== undefined) queryClient.setQueryData(["pl-report", month], ctx.prev);
      toast.error("Failed to update value", { id: ctx?.toastId, description: err.message });
    },
    onSuccess: (_data, _vars, ctx) => toast.success("Update success", { id: ctx?.toastId }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["pl-report", month] }),
  });

  return {
    dbReport,
    isLoading,
    saveReport: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    updateStatus: statusMutation.mutateAsync,
    isUpdatingStatus: statusMutation.isPending,
    updateValue: valueMutation.mutate,
    isUpdatingValue: valueMutation.isPending,
  };
}
