import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";

const forgotSchema = z.object({
  email: z.string().email("Enter a valid email address"),
});

const resetSchema = z
  .object({
    token: z.string().min(10, "Reset token is required"),
    new_password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[A-Z]/, "Must include an uppercase letter")
      .regex(/[a-z]/, "Must include a lowercase letter")
      .regex(/\d/, "Must include a number")
      .regex(/[^A-Za-z0-9]/, "Must include a special character"),
    confirm_password: z.string(),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState("request");
  const [devToken, setDevToken] = useState("");
  const [loading, setLoading] = useState(false);

  const forgotForm = useForm({ resolver: zodResolver(forgotSchema) });
  const resetForm = useForm({ resolver: zodResolver(resetSchema) });

  const handleRequest = async (values) => {
    setLoading(true);
    try {
      const { data } = await apiClient.post("/auth/forgot-password", values);
      toast.success(data.message);
      if (data.reset_token) {
        setDevToken(data.reset_token);
        resetForm.setValue("token", data.reset_token);
      }
      setStep("reset");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (values) => {
    setLoading(true);
    try {
      const { data } = await apiClient.post("/auth/reset-password", values);
      toast.success(data.message);
      navigate("/login");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-teal-600">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Reset Password</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {step === "request"
              ? "Enter your email to generate a password reset token"
              : "Enter your reset token and choose a new password"}
          </p>
        </div>

        <Card>
          <CardContent className="p-6">
            {step === "request" ? (
              <form onSubmit={forgotForm.handleSubmit(handleRequest)} className="space-y-4">
                <Input
                  label="Email address"
                  type="email"
                  placeholder="you@example.com"
                  error={forgotForm.formState.errors.email?.message}
                  {...forgotForm.register("email")}
                />
                <Button type="submit" className="w-full" loading={loading}>
                  Send reset instructions
                </Button>
              </form>
            ) : (
              <form onSubmit={resetForm.handleSubmit(handleReset)} className="space-y-4">
                {devToken && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-800 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300">
                    Development mode: Reset token has been pre-filled for you.
                  </div>
                )}
                <Input
                  label="Reset token"
                  error={resetForm.formState.errors.token?.message}
                  {...resetForm.register("token")}
                />
                <Input
                  label="New password"
                  type="password"
                  error={resetForm.formState.errors.new_password?.message}
                  {...resetForm.register("new_password")}
                />
                <Input
                  label="Confirm new password"
                  type="password"
                  error={resetForm.formState.errors.confirm_password?.message}
                  {...resetForm.register("confirm_password")}
                />
                <Button type="submit" className="w-full" loading={loading}>
                  Update password
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
