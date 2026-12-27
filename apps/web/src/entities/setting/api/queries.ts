"use client";

import type {
  ChangePasswordInput,
  CreateReportInput,
  ReportResolveAction,
  ReportStatus,
  UpdatePrivacySettingsInput,
} from "@ig/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { settingsApi } from "./settingsApi";

export const settingsKeys = {
  all: ["settings"] as const,
  privacy: () => ["settings", "privacy"] as const,
  closeFriends: () => ["settings", "close-friends"] as const,
  blocked: () => ["settings", "blocked"] as const,
  restricted: () => ["settings", "restricted"] as const,
  muted: () => ["settings", "muted"] as const,
  allTopics: () => ["topics", "all"] as const,
  myTopics: () => ["topics", "me"] as const,
  sessions: () => ["auth", "sessions"] as const,
  adminReports: (status: ReportStatus) => ["admin", "reports", status] as const,
};

export function usePrivacySettings() {
  return useQuery({
    queryKey: settingsKeys.privacy(),
    queryFn: () => settingsApi.getPrivacy(),
  });
}

export function useUpdatePrivacySettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdatePrivacySettingsInput) => settingsApi.updatePrivacy(body),
    onSuccess: (data) => {
      qc.setQueryData(settingsKeys.privacy(), data);
    },
  });
}

export function useCloseFriends() {
  return useInfiniteQuery({
    queryKey: settingsKeys.closeFriends(),
    queryFn: ({ pageParam }) => settingsApi.getCloseFriends(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
}

export function useAddCloseFriend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => settingsApi.addCloseFriend(userId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: settingsKeys.closeFriends() }),
  });
}

export function useRemoveCloseFriend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => settingsApi.removeCloseFriend(userId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: settingsKeys.closeFriends() }),
  });
}

export function useBlockedUsers() {
  return useInfiniteQuery({
    queryKey: settingsKeys.blocked(),
    queryFn: ({ pageParam }) => settingsApi.getBlocked(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
}

export function useUnblockUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => settingsApi.unblock(userId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: settingsKeys.blocked() }),
  });
}

export function useRestrictedUsers() {
  return useInfiniteQuery({
    queryKey: settingsKeys.restricted(),
    queryFn: ({ pageParam }) => settingsApi.getRestricted(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
}

export function useUnrestrictUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => settingsApi.unrestrict(userId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: settingsKeys.restricted() }),
  });
}

export function useMutedUsers() {
  return useInfiniteQuery({
    queryKey: settingsKeys.muted(),
    queryFn: ({ pageParam }) => settingsApi.getMuted(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
}

export function useUnmuteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => settingsApi.unmute(userId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: settingsKeys.muted() }),
  });
}

export function useAllTopics() {
  return useQuery({
    queryKey: settingsKeys.allTopics(),
    queryFn: () => settingsApi.getAllTopics(),
  });
}

export function useMyTopics() {
  return useQuery({
    queryKey: settingsKeys.myTopics(),
    queryFn: () => settingsApi.getMyTopics(),
  });
}

export function useSetTopicWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ topicId, weight }: { topicId: string; weight: number }) =>
      settingsApi.setTopicWeight(topicId, weight),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: settingsKeys.myTopics() });
      void qc.invalidateQueries({ queryKey: ["explore"] });
      void qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useResetTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (topicId: string) => settingsApi.resetTopic(topicId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: settingsKeys.myTopics() });
      void qc.invalidateQueries({ queryKey: ["explore"] });
      void qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useSessions() {
  return useQuery({
    queryKey: settingsKeys.sessions(),
    queryFn: () => settingsApi.getSessions(),
  });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => settingsApi.revokeSession(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: settingsKeys.sessions() }),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: ChangePasswordInput) => settingsApi.changePassword(body),
  });
}

export function useSetup2fa() {
  return useMutation({
    mutationFn: () => settingsApi.setup2fa(),
  });
}

export function useEnable2fa() {
  return useMutation({
    mutationFn: (code: string) => settingsApi.enable2fa(code),
  });
}

export function useDisable2fa() {
  return useMutation({
    mutationFn: (code: string) => settingsApi.disable2fa(code),
  });
}

export function useDeactivateAccount() {
  return useMutation({
    mutationFn: (password: string) => settingsApi.deactivateAccount(password),
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: (password: string) => settingsApi.deleteAccount(password),
  });
}

export function useCreateReport() {
  return useMutation({
    mutationFn: (body: CreateReportInput) => settingsApi.createReport(body),
  });
}

export function useAdminReports(status: ReportStatus, enabled = true) {
  return useInfiniteQuery({
    queryKey: settingsKeys.adminReports(status),
    queryFn: ({ pageParam }) => settingsApi.getAdminReports(status, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled,
  });
}

export function useResolveReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: ReportResolveAction }) =>
      settingsApi.resolveReport(id, action),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "reports"] });
    },
  });
}
