import SignInForm from "@/components/SignInForm";
import PasswordSetup from "@/components/PasswordSetup";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const params = await searchParams;
  if (["otp_expired", "invite_expired", "access_denied"].includes(params.error ?? "")) return <PasswordSetup invalidLink />;
  return <SignInForm reset={params.reset === "1"} />;
}
