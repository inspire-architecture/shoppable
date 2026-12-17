import "server-only";
import { getDesign } from "@/designs/store";
import type { ChosenDesign } from "./breakdown";
import type { Project } from "./source";

/** The chosen design of each of the project's rooms, with its items; rooms without one are left out. */
export async function chosenDesigns(userId: string, project: Project): Promise<ChosenDesign[]> {
  const chosen = await Promise.all(
    project.rooms.map(async ({ room, chosenDesignId }) => {
      if (chosenDesignId === null) return null;
      const design = await getDesign(userId, chosenDesignId);
      return design === null ? null : { room, design };
    }),
  );
  return chosen.filter((c): c is ChosenDesign => c !== null);
}
