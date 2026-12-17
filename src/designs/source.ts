import type { Market, Profile, StoredDesign, StoredDesignWithItems, StoredItem } from "./types";

/**
 * Where an account's data lives: the database rows and the private bucket.
 * `src/designs/store.ts` holds the rules and uses only this; the Supabase
 * project implements it (supabase-source.ts), and so does a plain in-memory
 * version (memory-source.ts) for the tests and for the development fake.
 *
 * Every method that takes a `userId` reads and writes that user's rows only.
 * The caller passes the id of the server session.
 */
export interface AccountSource {
  getProfile(userId: string): Promise<Profile | null>;
  /** Creates the profile row if there is none yet. Throws when it cannot be written. */
  saveProfile(userId: string, profile: { displayName: string | null; market: Market }): Promise<void>;

  /** Throws when the rows cannot be written. */
  insertDesign(design: StoredDesign, items: StoredItem[]): Promise<void>;
  /** Newest first. `before` is an ISO timestamp: only designs made earlier are returned. */
  listDesigns(userId: string, options: { limit: number; before: string | null }): Promise<StoredDesign[]>;
  /** The user's designs of one paid project, oldest first. */
  listProjectDesigns(userId: string, projectId: string): Promise<StoredDesign[]>;
  /** How many designs the user made at or after `since`, an ISO timestamp. */
  countDesigns(userId: string, since: string): Promise<number>;
  getDesign(userId: string, id: string): Promise<StoredDesignWithItems | null>;
  /** Deletes the design and its items; returns it, or null when the user has no such design. */
  deleteDesign(userId: string, id: string): Promise<StoredDesign | null>;

  /** Stores a picture at `path` (`<user id>/<design id>/<file>`). Throws when it cannot. */
  putPicture(path: string, picture: Blob): Promise<void>;
  /** The picture at `path`, which must be in the user's own folder; otherwise null. */
  openPicture(userId: string, path: string): Promise<Response | null>;
  /** Removes pictures. Throws when the storage refuses. */
  removePictures(paths: string[]): Promise<void>;
  /** Removes every picture under the user's folder. Throws when the storage refuses. */
  removeAllPictures(userId: string): Promise<void>;

  /** Deletes the user at the auth service; the database removes their rows with it. */
  deleteUser(userId: string): Promise<boolean>;
}
