import type { LaboratorySettings } from "@shared/index";
import type { Option } from "../components/ui/index";
import { useApi } from "./useApi";

/** Selection lists used on several screens. */
export function useOptions<T extends { id: string }>(path: string | null, label: (row: T) => string): { rows: T[]; options: Option[]; reload: () => void } {
  const { data, reload } = useApi<T[]>(path);
  return { rows: data ?? [], options: (data ?? []).map((r) => ({ value: r.id, label: label(r) })), reload };
}
export const useEquipmentOptions = () => useOptions<any>("/equipment", (e) => [e.code, e.name].filter(Boolean).join(" · "));
export const usePeople = () => useOptions<{ id: string; fullName: string; category: string }>("/auth/people", (p) => p.fullName);
export const useMethods = () => useOptions<any>("/templates", (m) => m.name);
export const useSettings = () => useApi<LaboratorySettings>("/settings");
