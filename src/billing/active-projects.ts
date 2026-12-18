import type { StatusProject } from "@/agent/status";
import type { Project } from "./source";

/** The user's active projects, as the workspace and the unlock action offer them. */
export function toActiveProjects(projects: Project[]): StatusProject[] {
  return projects
    .filter((p) => p.status === "active")
    .map((p) => ({
      id: p.id,
      name: p.name,
      packageCode: p.packageCode,
      designsLeft: Math.max(p.designsTotal - p.designsUsed, 0),
      rooms: p.rooms.map((r) => r.room),
      roomsLeft: Math.max(p.roomsTotal - p.rooms.length, 0),
    }));
}
