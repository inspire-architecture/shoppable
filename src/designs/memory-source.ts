import type { AccountSource } from "./source";
import type { Profile, StoredDesign, StoredDesignWithItems, StoredItem } from "./types";

export type MemoryState = {
  profiles: Map<string, Profile>;
  designs: StoredDesignWithItems[];
  pictures: Map<string, Blob>;
  deletedUsers: string[];
};

export function emptyMemoryState(): MemoryState {
  return { profiles: new Map(), designs: [], pictures: new Map(), deletedUsers: [] };
}

/**
 * An account's data kept in memory, with the same rule as the database: a
 * user's id only ever reaches that user's rows. The tests use it as the fake
 * data source, and the development fake fills one with made-up designs.
 * `readPicture` lets the development fake serve files that are not in memory.
 */
export function memorySource(
  state: MemoryState = emptyMemoryState(),
  readPicture: (path: string) => Promise<Blob | null> = async () => null,
): AccountSource {
  const own = (userId: string) => state.designs.filter((design) => design.userId === userId);
  const withoutItems = (design: StoredDesignWithItems): StoredDesign => {
    const row: Partial<StoredDesignWithItems> = { ...design };
    delete row.items;
    return row as StoredDesign;
  };

  return {
    async getProfile(userId) {
      return state.profiles.get(userId) ?? null;
    },

    async saveProfile(userId, profile) {
      const current = state.profiles.get(userId);
      state.profiles.set(userId, {
        createdAt: current?.createdAt ?? new Date().toISOString(),
        ...profile,
      });
    },

    async insertDesign(design: StoredDesign, items: StoredItem[]) {
      state.designs.push({ ...design, items: items.map((item) => ({ ...item })) });
    },

    async listDesigns(userId, { limit, before }) {
      return own(userId)
        .filter((design) => before === null || design.createdAt < before)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
        .slice(0, limit)
        .map(withoutItems);
    },

    async listProjectDesigns(userId, projectId) {
      return own(userId)
        .filter((design) => design.projectId === projectId)
        .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
        .map(withoutItems);
    },

    async countDesigns(userId, since) {
      return own(userId).filter((design) => design.createdAt >= since).length;
    },

    async getDesign(userId, id) {
      const design = own(userId).find((candidate) => candidate.id === id);
      return design
        ? { ...design, items: [...design.items].sort((a, b) => a.position - b.position) }
        : null;
    },

    async deleteDesign(userId, id) {
      const index = state.designs.findIndex((design) => design.userId === userId && design.id === id);
      if (index === -1) {
        return null;
      }
      const [removed] = state.designs.splice(index, 1);
      return withoutItems(removed);
    },

    async putPicture(path, picture) {
      state.pictures.set(path, picture);
    },

    async openPicture(userId, path) {
      if (!path.startsWith(`${userId}/`)) {
        return null;
      }
      const picture = state.pictures.get(path) ?? (await readPicture(path));
      return picture === null
        ? null
        : new Response(picture, { headers: { "content-type": picture.type || "image/jpeg" } });
    },

    async removePictures(paths) {
      for (const path of paths) {
        state.pictures.delete(path);
      }
    },

    async removeAllPictures(userId) {
      for (const path of [...state.pictures.keys()]) {
        if (path.startsWith(`${userId}/`)) {
          state.pictures.delete(path);
        }
      }
    },

    async deleteUser(userId) {
      state.deletedUsers.push(userId);
      state.profiles.delete(userId);
      state.designs = state.designs.filter((design) => design.userId !== userId);
      return true;
    },
  };
}
