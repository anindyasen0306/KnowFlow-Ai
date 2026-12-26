import { createAuthClient } from "@neon/auth";

const authUrl = import.meta.env.PROD
  ? new URL("/api/neon", window.location.origin).href
  : import.meta.env.VITE_NEON_AUTH_URL;

if (!authUrl) {
  throw new Error("Neon Auth URL is not configured.");
}

const client = createAuthClient(authUrl);

type AuthError = {
  message?: string;
  code?: string;
  status?: number;
};

type AuthResponse = {
  data: unknown;
  error: AuthError | null;
};

type EmailOtpClient = {
  emailOtp: {
    verifyEmail: (params: {
      email: string;
      otp: string;
    }) => Promise<AuthResponse>;

    sendVerificationOtp: (params: {
      email: string;
      type: "email-verification";
    }) => Promise<AuthResponse>;
  };
};

export const authClient = client as typeof client & EmailOtpClient;
