"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { saveBudgetReport, updateBudgetReportStatus, deleteBudgetItems } from "@/lib/actions/budget";
import { updateReportValue } from "@/lib/actions/report-values";
import { applyValueEdit } from "@/lib/report-cache";
import { toast } from "sonner";
import { ImSpinner3 } from "react-icons/im";

export function useBudgetReport(month) {
  const queryClient = useQueryClient();

  const { data: dbReport, isLoading } = useQuery({
    queryKey: ["budget-report", month],
    queryFn: async () => {
      const res = await fetch(`/api/budget/${month}`);
      if (!res.ok) throw new Error("Failed to fetch report");
      return res.json();
    },
    enabled: !!month,
  });

  const saveMutation = useMutation({
    mutationFn: saveBudgetReport,
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ["budget-report", month] });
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
    mutationFn: ({ reportId, newStatus }) => updateBudgetReportStatus(reportId, newStatus),
    onSuccess: (result) => {
      queryClient.setQueryData(["budget-report", month], (old) => {
        if (!old) return old;
        return {
          ...old,
          status: result.status,
          approver: result.approver,
          reviewer: result.reviewer,
        };
      });
      queryClient.invalidateQueries({ queryKey: ["budget-report", month] });
      toast.success(`Status updated to ${result.status}`);
    },
    onError: (err) => {
      toast.error("Failed to update status", { description: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBudgetItems,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["budget-report", month] });
      toast.success(`Deleted ${result.deletedCount} item(s)`);
    },
    onError: (err) => {
      toast.error("Failed to delete items", { description: err.message });
    },
  });

  const valueMutation = useMutation({
    mutationFn: (vars) => updateReportValue(vars),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: ["budget-report", month] });
      const prev = queryClient.getQueryData(["budget-report", month]);
      queryClient.setQueryData(["budget-report", month], (old) => applyValueEdit(old, vars));
      const toastId = `value-${vars.rowId}-${vars.columnName}`;
      toast.loading("Updating value…", {
        id: toastId,
        icon: <ImSpinner3 className="size-4 animate-spin text-black" />,
      });
      return { prev, toastId };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev !== undefined) queryClient.setQueryData(["budget-report", month], ctx.prev);
      toast.error("Failed to update value", { id: ctx?.toastId, description: err.message });
    },
    onSuccess: (_data, _vars, ctx) => toast.success("Update success", { id: ctx?.toastId }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["budget-report", month] }),
  });

  return {
    dbReport,
    isLoading,
    saveReport: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    updateStatus: statusMutation.mutateAsync,
    isUpdatingStatus: statusMutation.isPending,
    deleteItems: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    updateValue: valueMutation.mutate,
    isUpdatingValue: valueMutation.isPending,
  };
}
