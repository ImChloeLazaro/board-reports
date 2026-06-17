"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { saveAgedReceivableReport, updateReportStatus, deleteReportItems } from "@/lib/actions/ar";
import { toast } from "sonner";

export function useArReport(month) {
  const queryClient = useQueryClient();

  const { data: dbReport, isLoading } = useQuery({
    queryKey: ["ar-report", month],
    queryFn: async () => {
      const res = await fetch(`/api/ar/${month}`);
      if (!res.ok) throw new Error("Failed to fetch report");
      return res.json();
    },
    enabled: !!month,
  });

  const saveMutation = useMutation({
    mutationFn: saveAgedReceivableReport,
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ["ar-report", month] });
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
    mutationFn: ({ reportId, newStatus }) => updateReportStatus(reportId, newStatus),
    onSuccess: (result) => {
      queryClient.setQueryData(["ar-report", month], (old) => {
        if (!old) return old;
        return {
          ...old,
          status: result.status,
          approver: result.approver,
          reviewer: result.reviewer,
        };
      });
      queryClient.invalidateQueries({ queryKey: ["ar-report", month] });
      toast.success(`Status updated to ${result.status}`);
    },
    onError: (err) => {
      toast.error("Failed to update status", { description: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteReportItems,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["ar-report", month] });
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
