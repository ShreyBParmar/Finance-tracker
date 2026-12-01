import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { useAuth } from "../../context/AuthContext";
import { CURRENCY_CONFIG } from "../../utils/formatters";

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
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

export function SettingsPage() {
  const { user, setUser, applyTheme, logout } = useAuth();
  const navigate = useNavigate();

  const [currency, setCurrency] = useState(user?.preferred_currency || "INR");
  const [themeVal, setThemeVal] = useState(user?.theme || "light");
  const [budgetAlerts, setBudgetAlerts] = useState(user?.budget_alerts_enabled ?? true);
  const [goalAlerts, setGoalAlerts] = useState(user?.goal_alerts_enabled ?? true);
  const [monthlySummary, setMonthlySummary] = useState(user?.monthly_summary_enabled ?? true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const pwdForm = useForm({ resolver: zodResolver(passwordSchema) });

  const savePreferences = async () => {
    setSavingPrefs(true);
    try {
      const { data } = await apiClient.put("/settings/preferences", {
        preferred_currency: currency,
        theme: themeVal,
        budget_alerts_enabled: budgetAlerts,
        goal_alerts_enabled: goalAlerts,
        monthly_summary_enabled: monthlySummary,
      });
      setUser(data);
      applyTheme(data.theme);
      toast.success("Preferences saved");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const changePassword = async (values) => {
    setSavingPwd(true);
    try {
      const { data } = await apiClient.put("/settings/password", values);
      toast.success(data.message);
      pwdForm.reset();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Application Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize currency display, appearance, notifications, and security
        </p>
      </div>

      {/* Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Preferences & Notifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Preferred Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {Object.entries(CURRENCY_CONFIG).map(([code, cfg]) => (
                <option key={code} value={code}>
                  {code} — {cfg.name}
                </option>
              ))}
            </Select>

            <Select
              label="Theme"
              value={themeVal}
              onChange={(e) => setThemeVal(e.target.value)}
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </Select>
          </div>

          <div className="space-y-2.5 pt-2">
            <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
              <span>Budget threshold alerts (50%, 75%, 90%, 100%)</span>
              <input
                type="checkbox"
                checked={budgetAlerts}
                onChange={(e) => setBudgetAlerts(e.target.checked)}
                className="h-4 w-4 accent-teal-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
              <span>Savings goal completion alerts</span>
              <input
                type="checkbox"
                checked={goalAlerts}
                onChange={(e) => setGoalAlerts(e.target.checked)}
                className="h-4 w-4 accent-teal-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
              <span>Monthly financial summary notifications</span>
              <input
                type="checkbox"
                checked={monthlySummary}
                onChange={(e) => setMonthlySummary(e.target.checked)}
                className="h-4 w-4 accent-teal-600"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <Button onClick={savePreferences} loading={savingPrefs}>
              Save Preferences
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={pwdForm.handleSubmit(changePassword)} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              error={pwdForm.formState.errors.current_password?.message}
              {...pwdForm.register("current_password")}
            />
            <Input
              label="New Password"
              type="password"
              error={pwdForm.formState.errors.new_password?.message}
              {...pwdForm.register("new_password")}
            />
            <Input
              label="Confirm New Password"
              type="password"
              error={pwdForm.formState.errors.confirm_password?.message}
              {...pwdForm.register("confirm_password")}
            />
            <div className="flex justify-end">
              <Button type="submit" loading={savingPwd}>
                Update Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Account Session */}
      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Session</p>
            <p className="text-xs text-slate-500">Sign out of your account on this device</p>
          </div>
          <Button variant="danger" onClick={handleLogout}>
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
