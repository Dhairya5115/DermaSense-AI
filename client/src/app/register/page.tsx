import type { Metadata } from "next";
import { RegisterForm } from "@/components/register-form";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your free DermaSense AI account and get your first face-zone skin report.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
