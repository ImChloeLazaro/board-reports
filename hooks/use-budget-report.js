"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { saveBudgetReport, updateBudgetReportStatus, deleteBudgetItems } from "@/lib/actions/budget";
import { toast } from "sonner";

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

  return {
    dbReport,
    isLoading,
    saveReport: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    updateStatus: statusMutation.mutateAsync,
    isUpdatingStatus: statusMutation.isPending,
    deleteItems: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
