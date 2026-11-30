import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { forgotPasswordAction, resetPasswordAction, signInAction, signUpAction } from "@/auth/actions";
import type { FormState } from "@/auth/form-state";
import { getDictionary } from "@/i18n/get-dictionary";
import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";

vi.mock("@/auth/actions", () => ({
  signInAction: vi.fn(),
  signUpAction: vi.fn(),
  forgotPasswordAction: vi.fn(),
  resetPasswordAction: vi.fn(),
}));

const { auth: t } = getDictionary("en");
const done: FormState = { status: "done", message: null, fields: {}, values: {} };

function problem(patch: Partial<FormState>): FormState {
  return { status: "error", message: null, fields: {}, values: {}, ...patch };
}

const signInLabels = {
  email: t.email,
  password: t.password,
  pending: t.pending,
  submit: t.signIn.submit,
  forgot: t.signIn.forgot,
};
const signUpLabels = {
  email: t.email,
  password: t.password,
  passwordHint: t.passwordHint,
  pending: t.pending,
  submit: t.signUp.submit,
  sentTitle: t.signUp.sentTitle,
  sentBody: t.signUp.sentBody,
  sentHelp: t.signUp.sentHelp,
  signIn: t.signUp.signIn,
  forgot: t.signIn.forgot,
};

function submit(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

beforeEach(() => {
  vi.mocked(signInAction).mockReset();
  vi.mocked(signUpAction).mockReset();
  vi.mocked(forgotPasswordAction).mockReset();
  vi.mocked(resetPasswordAction).mockReset();
});

describe("SignInForm", () => {
  it("sends the locale, the return path and the fields to the server action", async () => {
    vi.mocked(signInAction).mockResolvedValue(problem({ message: t.signIn.rejected }));
    render(<SignInForm locale="en" returnTo="/en/tools" labels={signInLabels} disabled={false} />);

    fireEvent.change(screen.getByLabelText(t.email), { target: { value: "sam@example.com" } });
    fireEvent.change(screen.getByLabelText(t.password), { target: { value: "a-long-enough-password" } });
    submit(t.signIn.submit);

    await waitFor(() => expect(signInAction).toHaveBeenCalledTimes(1));
    const data = vi.mocked(signInAction).mock.calls[0][1];
    expect(Object.fromEntries(data)).toEqual({
      locale: "en",
      returnTo: "/en/tools",
      email: "sam@example.com",
      password: "a-long-enough-password",
    });
  });

  it("shows a problem with the whole form as an alert, focuses it and keeps the email", async () => {
    vi.mocked(signInAction).mockResolvedValue(
      problem({ message: t.signIn.rejected, values: { email: "sam@example.com" } }),
    );
    render(<SignInForm locale="en" returnTo="/en/account" labels={signInLabels} disabled={false} />);

    submit(t.signIn.submit);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(t.signIn.rejected);
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByLabelText(t.email)).toHaveValue("sam@example.com");
    expect(screen.getByLabelText(t.password)).toHaveValue("");
  });

  it("marks a wrong field as invalid, describes it with the message and focuses it", async () => {
    vi.mocked(signInAction).mockResolvedValue(
      problem({ fields: { password: t.errors.passwordRequired }, values: { email: "sam@example.com" } }),
    );
    render(<SignInForm locale="en" returnTo="/en/account" labels={signInLabels} disabled={false} />);

    submit(t.signIn.submit);

    const password = screen.getByLabelText(t.password);
    await waitFor(() => expect(password).toHaveAttribute("aria-invalid", "true"));
    expect(password).toHaveAccessibleDescription(t.errors.passwordRequired);
    await waitFor(() => expect(password).toHaveFocus());
    expect(screen.getByLabelText(t.email)).not.toHaveAttribute("aria-invalid");
  });

  it("leaves checking to the server, so the messages are the site's own", () => {
    const { container } = render(
      <SignInForm locale="en" returnTo="/en/account" labels={signInLabels} disabled={false} />,
    );

    expect(container.querySelector("form")).toHaveAttribute("novalidate");
  });
});

describe("SignUpForm", () => {
  it("replaces the form with the neutral confirmation, which takes focus", async () => {
    vi.mocked(signUpAction).mockResolvedValue(done);
    render(<SignUpForm locale="en" returnTo="/en/tools" labels={signUpLabels} disabled={false} />);

    submit(t.signUp.submit);

    const heading = await screen.findByRole("heading", { name: t.signUp.sentTitle });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByRole("status")).toHaveTextContent(t.signUp.sentBody);
    expect(screen.queryByLabelText(t.email)).toBeNull();
    expect(screen.getByRole("link", { name: t.signUp.signIn })).toHaveAttribute(
      "href",
      "/en/sign-in?returnTo=%2Fen%2Ftools",
    );
  });

  it("takes what stands above the form away with it once it is sent", async () => {
    vi.mocked(signUpAction).mockResolvedValue(done);
    render(
      <SignUpForm
        locale="en"
        returnTo="/en/account"
        labels={signUpLabels}
        disabled={false}
        before={<p>Continue with Google</p>}
      />,
    );

    expect(screen.getByText("Continue with Google")).toBeInTheDocument();
    submit(t.signUp.submit);

    await screen.findByRole("heading", { name: t.signUp.sentTitle });
    expect(screen.queryByText("Continue with Google")).toBeNull();
  });

  it("does not say in the confirmation whether the address was new", () => {
    expect(t.signUp.sentBody).toMatch(/^If this address can be used/);
    expect(t.forgot.sentBody).toMatch(/^If an account uses this address/);
  });

  it("shows the password rule as a hint and a refused password in its place", async () => {
    vi.mocked(signUpAction).mockResolvedValue(problem({ fields: { password: t.errors.passwordShort } }));
    render(<SignUpForm locale="en" returnTo="/en/account" labels={signUpLabels} disabled={false} />);

    expect(screen.getByLabelText(t.password)).toHaveAccessibleDescription(t.passwordHint);
    submit(t.signUp.submit);

    await waitFor(() =>
      expect(screen.getByLabelText(t.password)).toHaveAccessibleDescription(t.errors.passwordShort),
    );
  });
});

describe("ForgotPasswordForm", () => {
  it("replaces the form with the neutral confirmation and a link back", async () => {
    vi.mocked(forgotPasswordAction).mockResolvedValue(done);
    render(
      <ForgotPasswordForm
        locale="en"
        disabled={false}
        labels={{
          email: t.email,
          pending: t.pending,
          submit: t.forgot.submit,
          sentTitle: t.forgot.sentTitle,
          sentBody: t.forgot.sentBody,
          sentHelp: t.forgot.sentHelp,
          back: t.forgot.back,
        }}
      />,
    );

    submit(t.forgot.submit);

    expect(await screen.findByRole("heading", { name: t.forgot.sentTitle })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.forgot.back })).toHaveAttribute("href", "/en/sign-in");
  });
});

describe("ResetPasswordForm", () => {
  it("confirms the change and links to the account", async () => {
    vi.mocked(resetPasswordAction).mockResolvedValue(done);
    render(
      <ResetPasswordForm
        locale="en"
        disabled={false}
        labels={{
          passwordHint: t.passwordHint,
          pending: t.pending,
          newPassword: t.reset.newPassword,
          repeat: t.reset.repeat,
          submit: t.reset.submit,
          doneTitle: t.reset.doneTitle,
          doneBody: t.reset.doneBody,
          toAccount: t.reset.toAccount,
        }}
      />,
    );

    submit(t.reset.submit);

    expect(await screen.findByRole("heading", { name: t.reset.doneTitle })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.reset.toAccount })).toHaveAttribute("href", "/en/account");
  });
});
