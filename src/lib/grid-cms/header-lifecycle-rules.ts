import type { ReusableComponentStatus } from "@/lib/content-engine/reusable-component-db-types";

export type HeaderLifecycleState = {
  category: string;
  status: ReusableComponentStatus | string;
  isArchived: boolean;
};

export function isHeaderCategory(category: string | null | undefined): boolean {
  return category?.trim().toLowerCase() === "header";
}

export function canAssignHeader(state: Pick<HeaderLifecycleState, "status" | "isArchived">): boolean {
  return state.status === "published" && !state.isArchived;
}

export function canPublishHeader(state: HeaderLifecycleState): boolean {
  return isHeaderCategory(state.category) && !state.isArchived;
}
