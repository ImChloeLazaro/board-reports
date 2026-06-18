"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { saveProfitLossReport, updatePLReportStatus } from "@/lib/actions/pl";
import { toast } from "sonner";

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

  return {
    dbReport,
    isLoading,
    saveReport: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    updateStatus: statusMutation.mutateAsync,
    isUpdatingStatus: statusMutation.isPending,
  };
}
