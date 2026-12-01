import { render, screen, within } from "@testing-library/react";
import { notFound, redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAuthAvailable } from "@/auth/env";
import { getSession } from "@/auth/session";
import { getDictionary } from "@/i18n/get-dictionary";
import ForgotPasswordPage from "./forgot-password/page";
import ResetPasswordPage from "./reset-password/page";
import SignInPage, { generateMetadata } from "./sign-in/page";
import SignUpPage from "./sign-up/page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("@/auth/env", () => ({ isAuthAvailable: vi.fn() }));
vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/auth/actions", () => ({
  signInAction: vi.fn(),
  signUpAction: vi.fn(),
  forgotPasswordAction: vi.fn(),
  resetPasswordAction: vi.fn(),
  googleSignInAction: vi.fn(),
}));

const { auth: t } = getDictionary("en");
const user = { userId: "user-1", email: "sam@example.com", emailConfirmed: true, name: null };

function props(query: Record<string, string | string[]> = {}, locale = "en") {
  return { params: Promise.resolve({ locale }), searchParams: Promise.resolve(query) };
}

/** Whether `a` comes before `b` in the document. */
function precedes(a: Element, b: Element): boolean {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

beforeEach(() => {
  vi.mocked(isAuthAvailable).mockReset().mockReturnValue(true);
  vi.mocked(getSession).mockReset().mockResolvedValue(null);
  vi.mocked(redirect).mockClear();
  vi.mocked(notFound).mockClear();
});

describe("sign-in page", () => {
  it("has one h1, the Google button first and the email form after it", async () => {
    render(await SignInPage(props()));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const google = screen.getByRole("button", { name: t.google });
    const email = screen.getByLabelText(t.email);
    const password = screen.getByLabelText(t.password);
    const submit = screen.getByRole("button", { name: t.signIn.submit });
    expect(precedes(google, email)).toBe(true);
    expect(precedes(email, password)).toBe(true);
    expect(precedes(password, submit)).toBe(true);
    // Tab goes from the email to the password; the link for a forgotten one follows.
    expect(precedes(password, screen.getByRole("link", { name: t.signIn.forgot }))).toBe(true);
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("autocomplete", "email");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "current-password");
  });

  it("carries the page to return to into both forms and to the sign-up link", async () => {
    const { container } = render(await SignInPage(props({ returnTo: "/en/tools/ai-interior-design" })));

    const fields = Array.from(container.querySelectorAll<HTMLInputElement>('input[name="returnTo"]'));
    expect(fields.map((field) => field.value)).toEqual([
      "/en/tools/ai-interior-design",
      "/en/tools/ai-interior-design",
    ]);
    expect(screen.getByRole("link", { name: t.signIn.create })).toHaveAttribute(
      "href",
      "/en/sign-up?returnTo=%2Fen%2Ftools%2Fai-interior-design",
    );
    expect(screen.getByRole("link", { name: t.signIn.forgot })).toHaveAttribute("href", "/en/forgot-password");
  });

  it("never carries a return path that leads off the site", async () => {
    const { container } = render(await SignInPage(props({ returnTo: "https://evil.example/en/account" })));

    for (const field of container.querySelectorAll<HTMLInputElement>('input[name="returnTo"]')) {
      expect(field.value).toBe("/en/account");
    }
    expect(container.innerHTML).not.toContain("evil.example");
  });

  it("sends a signed-in visitor straight on to where they were going", async () => {
    vi.mocked(getSession).mockResolvedValue(user);

    await expect(SignInPage(props({ returnTo: "/en/account/designs" }))).rejects.toThrow(
      "NEXT_REDIRECT /en/account/designs",
    );
    await expect(SignInPage(props({ returnTo: "//evil.example" }))).rejects.toThrow(
      "NEXT_REDIRECT /en/account",
    );
  });

  it("shows a notice chosen by a fixed key, and nothing for a key it does not know", async () => {
    const { unmount } = render(await SignInPage(props({ notice: "link" })));
    expect(screen.getByRole("status")).toHaveTextContent(t.notices.link);
    unmount();

    const { container } = render(await SignInPage(props({ notice: "<b>hello</b>" })));
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.innerHTML).not.toContain("hello");
  });

  it("says that sign-in is not configured, with the forms shown but unable to send", async () => {
    vi.mocked(isAuthAvailable).mockReturnValue(false);

    render(await SignInPage(props()));

    const notice = screen.getByRole("note");
    expect(within(notice).getByText(t.notConfigured.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.google })).toBeDisabled();
    expect(screen.getByRole("button", { name: t.signIn.submit })).toBeDisabled();
    expect(screen.getByLabelText(t.email)).toBeDisabled();
    expect(getSession).not.toHaveBeenCalled();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(SignInPage(props({}, "fr"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("is titled and kept out of search engines", async () => {
    const metadata = await generateMetadata(props());

    expect(metadata.title).toBe(t.signIn.title);
    expect(metadata.robots).toEqual({ index: false });
  });
});

describe("sign-up page", () => {
  it("has one h1, the Google button first, then the email form with the password rule", async () => {
    render(await SignUpPage(props({ returnTo: "/en/tools" })));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const google = screen.getByRole("button", { name: t.google });
    const password = screen.getByLabelText(t.password);
    expect(precedes(google, screen.getByLabelText(t.email))).toBe(true);
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(password).toHaveAccessibleDescription(t.passwordHint);
    expect(screen.getByRole("button", { name: t.signUp.submit })).toBeEnabled();
    expect(screen.getByRole("link", { name: t.signUp.signIn })).toHaveAttribute(
      "href",
      "/en/sign-in?returnTo=%2Fen%2Ftools",
    );
  });

  it("links to the terms and the privacy policy, and no longer calls them drafts", async () => {
    render(await SignUpPage(props()));

    expect(screen.getByRole("link", { name: t.signUp.termsLink })).toHaveAttribute("href", "/en/legal/terms");
    expect(screen.getByRole("link", { name: t.signUp.privacyLink })).toHaveAttribute("href", "/en/legal/privacy");
    expect(screen.getByText(/By creating an account you accept the/)).toBeInTheDocument();
    expect(screen.queryByText(/draft|lawyer/i)).not.toBeInTheDocument();
  });

  it("sends a signed-in visitor on, and shows the notice while sign-in is not configured", async () => {
    vi.mocked(getSession).mockResolvedValue(user);
    await expect(SignUpPage(props())).rejects.toThrow("NEXT_REDIRECT /en/account");

    vi.mocked(isAuthAvailable).mockReturnValue(false);
    render(await SignUpPage(props()));
    expect(screen.getByText(t.notConfigured.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.signUp.submit })).toBeDisabled();
  });
});

describe("forgot-password page", () => {
  it("asks for the email address only and links back to sign-in", async () => {
    render(await ForgotPasswordPage(props()));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByLabelText(t.email)).toBeInTheDocument();
    expect(screen.queryByLabelText(t.password)).toBeNull();
    expect(screen.getByRole("button", { name: t.forgot.submit })).toBeEnabled();
    expect(screen.getByRole("link", { name: t.forgot.back })).toHaveAttribute("href", "/en/sign-in");
  });

  it("shows the notice while sign-in is not configured", async () => {
    vi.mocked(isAuthAvailable).mockReturnValue(false);

    render(await ForgotPasswordPage(props()));

    expect(screen.getByText(t.notConfigured.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.forgot.submit })).toBeDisabled();
  });
});

describe("reset-password page", () => {
  it("shows the two password fields to a visitor whose link opened a session", async () => {
    vi.mocked(getSession).mockResolvedValue(user);

    render(await ResetPasswordPage(props()));

    expect(screen.getByLabelText(t.reset.newPassword)).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText(t.reset.repeat)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.reset.submit })).toBeEnabled();
  });

  it("explains that the link has run out when there is no session, and offers a new one", async () => {
    render(await ResetPasswordPage(props()));

    expect(screen.getByText(t.reset.expiredTitle)).toBeInTheDocument();
    expect(screen.queryByLabelText(t.reset.newPassword)).toBeNull();
    expect(screen.getByRole("link", { name: t.reset.requestNew })).toHaveAttribute("href", "/en/forgot-password");
  });

  it("shows the notice while sign-in is not configured", async () => {
    vi.mocked(isAuthAvailable).mockReturnValue(false);

    render(await ResetPasswordPage(props()));

    expect(screen.getByText(t.notConfigured.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.reset.submit })).toBeDisabled();
  });
});
