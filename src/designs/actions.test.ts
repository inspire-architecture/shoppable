import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { idleState } from "@/auth/form-state";
import { getAuthGateway } from "@/auth/server";
import { getSession } from "@/auth/session";
import { fakeGateway, form } from "@/auth/test-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { deleteAccountAction, deleteDesignAction, updateProfileAction } from "./actions";
import { deleteAccount, deleteDesign, updateProfile } from "./store";
import { ANNA, BEN } from "./test-helpers";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/auth/server", () => ({ getAuthGateway: vi.fn() }));
vi.mock("./store", () => ({
  deleteAccount: vi.fn(),
  deleteDesign: vi.fn(),
  updateProfile: vi.fn(),
}));

const { settings: t } = getDictionary("en").account;
const DESIGN = "00000000-0000-4000-8000-00000000000a";

function signIn(userId: string | null) {
  vi.mocked(getSession).mockResolvedValue(
    userId === null ? null : { userId, email: "anna@example.com", emailConfirmed: true, name: "Anna" },
  );
}

beforeEach(() => {
  vi.mocked(redirect).mockClear();
  vi.mocked(revalidatePath).mockClear();
  vi.mocked(getSession).mockReset();
  vi.mocked(getAuthGateway).mockReset().mockResolvedValue(fakeGateway());
  vi.mocked(deleteAccount).mockReset().mockResolvedValue(true);
  vi.mocked(deleteDesign).mockReset().mockResolvedValue(true);
  vi.mocked(updateProfile).mockReset().mockResolvedValue("ok");
});

describe("updateProfileAction", () => {
  it("saves the name and the market for the user of the session", async () => {
    signIn(ANNA);

    const state = await updateProfileAction(
      idleState,
      form({ locale: "en", displayName: "Anna Lind", market: "DE" }),
    );

    expect(updateProfile).toHaveBeenCalledWith(ANNA, { displayName: "Anna Lind", market: "DE" });
    expect(state).toEqual({
      status: "done",
      message: t.saved,
      fields: {},
      // What was saved goes back into the form, which resets when it is sent.
      values: { displayName: "Anna Lind", market: "DE" },
    });
  });

  it("has the account pages render again with the saved profile", async () => {
    signIn(ANNA);

    await updateProfileAction(idleState, form({ locale: "en", displayName: "Anna Lind", market: "DE" }));

    expect(revalidatePath).toHaveBeenCalledWith("/en/account", "layout");
  });

  it("ignores a user id sent with the form", async () => {
    signIn(ANNA);

    await updateProfileAction(
      idleState,
      form({ locale: "en", displayName: "Mallory", market: "GB", userId: BEN, id: BEN, user_id: BEN }),
    );

    expect(vi.mocked(updateProfile).mock.calls[0][0]).toBe(ANNA);
    expect(JSON.stringify(vi.mocked(updateProfile).mock.calls)).not.toContain(BEN);
  });

  it("puts a problem on the field it belongs to and keeps what was typed", async () => {
    signIn(ANNA);
    vi.mocked(updateProfile).mockResolvedValue("name-too-long");

    const state = await updateProfileAction(
      idleState,
      form({ locale: "en", displayName: "A very long name", market: "GB" }),
    );

    expect(state).toEqual({
      status: "error",
      message: null,
      fields: { displayName: t.nameTooLong },
      values: { displayName: "A very long name", market: "GB" },
    });
  });

  it("says when the change could not be saved", async () => {
    signIn(ANNA);
    vi.mocked(updateProfile).mockResolvedValue("failed");

    expect((await updateProfileAction(idleState, form({ locale: "en", displayName: "Anna", market: "GB" }))).message).toBe(
      t.failed,
    );
  });

  it("sends a signed-out visitor to sign in, and changes nothing", async () => {
    signIn(null);

    await expect(
      updateProfileAction(idleState, form({ locale: "en", displayName: "Anna", market: "GB" })),
    ).rejects.toThrow("NEXT_REDIRECT /en/sign-in?returnTo=%2Fen%2Faccount%2Fsettings");
    expect(updateProfile).not.toHaveBeenCalled();
  });
});

describe("deleteDesignAction", () => {
  it("deletes the design for the user of the session and returns to the history", async () => {
    signIn(ANNA);

    await expect(deleteDesignAction(form({ locale: "en", id: DESIGN, userId: BEN }))).rejects.toThrow(
      "NEXT_REDIRECT /en/account/designs?notice=deleted",
    );
    expect(deleteDesign).toHaveBeenCalledWith(ANNA, DESIGN);
  });

  it("returns with a different notice when the user has no such design", async () => {
    signIn(ANNA);
    vi.mocked(deleteDesign).mockResolvedValue(false);

    await expect(deleteDesignAction(form({ locale: "en", id: DESIGN }))).rejects.toThrow(
      "NEXT_REDIRECT /en/account/designs?notice=delete-failed",
    );
  });

  it("sends a signed-out visitor to sign in, and deletes nothing", async () => {
    signIn(null);

    await expect(deleteDesignAction(form({ locale: "en", id: DESIGN }))).rejects.toThrow(
      "NEXT_REDIRECT /en/sign-in?returnTo=%2Fen%2Faccount%2Fdesigns",
    );
    expect(deleteDesign).not.toHaveBeenCalled();
  });
});

describe("deleteAccountAction", () => {
  it("needs the account's email address typed out", async () => {
    signIn(ANNA);

    for (const typed of ["", "delete", "ben@example.com", "anna@example.co"]) {
      const state = await deleteAccountAction(idleState, form({ locale: "en", confirm: typed }));
      expect(state.fields).toEqual({ confirm: t.deleteMismatch });
    }
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("deletes the account of the session, signs out and says so on the sign-in page", async () => {
    signIn(ANNA);
    const gateway = fakeGateway();
    vi.mocked(getAuthGateway).mockResolvedValue(gateway);

    await expect(
      deleteAccountAction(idleState, form({ locale: "en", confirm: " Anna@Example.com ", userId: BEN })),
    ).rejects.toThrow("NEXT_REDIRECT /en/sign-in?notice=account-deleted");

    expect(deleteAccount).toHaveBeenCalledWith(ANNA);
    expect(gateway.signOut).toHaveBeenCalledTimes(1);
  });

  it("keeps the user signed in and says so when the account could not be deleted", async () => {
    signIn(ANNA);
    const gateway = fakeGateway();
    vi.mocked(getAuthGateway).mockResolvedValue(gateway);
    vi.mocked(deleteAccount).mockResolvedValue(false);

    const state = await deleteAccountAction(idleState, form({ locale: "en", confirm: "anna@example.com" }));

    expect(state).toMatchObject({ status: "error", message: t.deleteFailed });
    expect(gateway.signOut).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("sends a signed-out visitor to sign in, and deletes nothing", async () => {
    signIn(null);

    await expect(deleteAccountAction(idleState, form({ locale: "en", confirm: "anna@example.com" }))).rejects.toThrow(
      "NEXT_REDIRECT /en/sign-in?returnTo=%2Fen%2Faccount%2Fsettings",
    );
    expect(deleteAccount).not.toHaveBeenCalled();
  });
});
