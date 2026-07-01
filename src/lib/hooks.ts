"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

export function useLeagueState(code: string) {
  const CODE = code.toUpperCase();
  return useQuery({ queryKey: ["state", CODE], queryFn: () => api.state(CODE) });
}

export function useTeamDetail(code: string, teamId: string | null | undefined) {
  const CODE = code.toUpperCase();
  return useQuery({
    queryKey: ["team", CODE, teamId],
    queryFn: () => api.teamDetail(CODE, teamId as string),
    enabled: !!teamId,
  });
}
