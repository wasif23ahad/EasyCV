import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to EasyCV to manage your Master CV, tailored resumes, and cover letters.",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return <AuthForm mode="sign-in" />;
}
