import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  PiggyBank,
  Plus,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiClient } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { CategoryIcon } from "../../components/ui/CategoryIcon";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../context/AuthContext";
import { formatDate, formatMoney } from "../../utils/formatters";

const PRESETS = [
  { value: "this_week", label: "This Week" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "last_3_months", label: "Last 3 Months" },
  { value: "this_year", label: "This Year" },
  { value: "custom", label: "Custom Range" },
];

export function DashboardPage() {
  const { user } = useAuth();
  const currency = user?.preferred_currency || "INR";

  const [preset, setPreset] = useState("this_month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [monthsWindow, setMonthsWindow] = useState(6);

  const dateParams =
    preset === "custom" && customStart && customEnd
      ? { preset, start_date: customStart, end_date: customEnd }
      : { preset: preset === "custom" ? "this_month" : preset };

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ["dashboard", "summary", dateParams],
    queryFn: async () => (await apiClient.get("/dashboard/summary", { params: dateParams })).data,
  });

  const { data: incomeExpense } = useQuery({
    queryKey: ["dashboard", "income-expense", monthsWindow],
    queryFn: async () =>
      (await apiClient.get("/dashboard/income-expense", { params: { months: monthsWindow } })).data,
  });

  const { data: breakdown } = useQuery({
    queryKey: ["dashboard", "expense-breakdown", dateParams],
    queryFn: async () =>
      (await apiClient.get("/dashboard/expense-breakdown", { params: dateParams })).data,
  });

  const { data: trend } = useQuery({
    queryKey: ["dashboard", "spending-trend", dateParams],
    queryFn: async () =>
      (await apiClient.get("/dashboard/spending-trend", { params: dateParams })).data,
  });

  const { data: recentTx } = useQuery({
    queryKey: ["dashboard", "recent-transactions", dateParams],
    queryFn: async () =>
      (await apiClient.get("/dashboard/recent-transactions", { params: { ...dateParams, limit: 8 } }))
        .data,
  });

  const today = new Date();
  const { data: budgetOverview } = useQuery({
    queryKey: ["budgets", "overview", today.getMonth() + 1, today.getFullYear()],
    queryFn: async () =>
      (
        await apiClient.get("/budgets/overview", {
          params: { month: today.getMonth() + 1, year: today.getFullYear() },
        })
      ).data,
  });

  const incomeExpenseChartData = (incomeExpense?.series || []).map((p) => ({
    ...p,
    income: Number(p.income),
    expense: Number(p.expense),
  }));

  const breakdownChartData = (breakdown?.items || []).map((item) => ({
    ...item,
    amount: Number(item.amount),
    percentage: Number(item.percentage),
  }));

  const trendChartData = (trend?.series || []).map((p) => ({
    ...p,
    amount: Number(p.amount),
  }));

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Financial Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {summary
              ? `${formatDate(summary.start_date)} – ${formatDate(summary.end_date)}`
              : "Real-time insights from your transactions"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
            <Calendar className="h-4 w-4 text-slate-400" />
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="bg-transparent text-sm font-medium text-slate-700 focus:outline-none dark:text-slate-200"
            >
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value} className="dark:bg-slate-900">
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {preset === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-800 dark:bg-slate-900"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-800 dark:bg-slate-900"
              />
            </div>
          )}

          <Link to="/transactions/new">
            <Button size="md">
              <Plus className="h-4 w-4" />
              Add Transaction
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          title="Total Income"
          value={summary ? formatMoney(summary.total_income, currency) : null}
          loading={summaryLoading}
          icon={ArrowUpRight}
          accent="text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <KpiCard
          title="Total Expenses"
          value={summary ? formatMoney(summary.total_expenses, currency) : null}
          loading={summaryLoading}
          icon={ArrowDownRight}
          accent="text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400"
        />
        <KpiCard
          title="Period Balance"
          subtitle={
            summary ? `Overall: ${formatMoney(summary.overall_balance, currency)}` : undefined
          }
          value={summary ? formatMoney(summary.current_balance, currency) : null}
          loading={summaryLoading}
          icon={Wallet}
          accent="text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-200"
        />
        <KpiCard
          title="Total Savings"
          value={summary ? formatMoney(summary.savings_amount, currency) : null}
          loading={summaryLoading}
          icon={PiggyBank}
          accent="text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400"
        />
        <KpiCard
          title="Monthly Budget"
          value={
            summary
              ? summary.budget_utilization_percentage !== null
                ? `${summary.budget_utilization_percentage}%`
                : "Not Set"
              : null
          }
          subtitle={
            summary?.budget_amount
              ? `${formatMoney(summary.budget_spent, currency)} / ${formatMoney(
                  summary.budget_amount,
                  currency
                )}`
              : "Set a monthly budget"
          }
          loading={summaryLoading}
          icon={TrendingUp}
          accent="text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Income vs Expenses</CardTitle>
            <select
              value={monthsWindow}
              onChange={(e) => setMonthsWindow(Number(e.target.value))}
              className="rounded-md border border-slate-200 bg-transparent px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              <option value={6} className="dark:bg-slate-900">Last 6 months</option>
              <option value={12} className="dark:bg-slate-900">Last 12 months</option>
            </select>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeExpenseChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatMoney(val, currency)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expense Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {breakdownChartData.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                No expenses in this period.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdownChartData}
                        dataKey="amount"
                        nameKey="category_name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={2}
                      >
                        {breakdownChartData.map((entry) => (
                          <Cell key={entry.category_id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatMoney(val, currency)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="max-h-28 space-y-1.5 overflow-y-auto pr-1">
                  {breakdownChartData.map((item) => (
                    <div key={item.category_id} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.category_name}
                      </span>
                      <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                        {item.percentage}% ({formatMoney(item.amount, currency)})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Spending Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Spending Trend</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {trendChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              No spending activity recorded for this range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={20} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatMoney(val, currency)} />
                <Line
                  type="monotone"
                  dataKey="amount"
                  name="Daily Spend"
                  stroke="#0d9488"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Recent Transactions & Budget Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Transactions</CardTitle>
            <Link
              to="/transactions"
              className="text-xs font-medium text-teal-600 hover:underline dark:text-teal-400"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {!recentTx || recentTx.length === 0 ? (
              <EmptyState
                title="No transactions yet"
                description="Add your first income or expense to see your activity here."
                action={
                  <Link to="/transactions/new">
                    <Button size="sm">Add Transaction</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTx.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                        <CategoryIcon
                          name={tx.category?.icon}
                          color={tx.category?.color}
                          className="h-4 w-4"
                        />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {tx.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {tx.category?.name} · {formatDate(tx.transaction_date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        tx.transaction_type === "income"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.transaction_type === "income" ? "+" : "-"}
                      {formatMoney(tx.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Monthly Budget Overview</CardTitle>
            <Link
              to="/budgets"
              className="text-xs font-medium text-teal-600 hover:underline dark:text-teal-400"
            >
              Manage budgets
            </Link>
          </CardHeader>
          <CardContent>
            {!budgetOverview?.total_budget &&
            (!budgetOverview?.category_budgets || budgetOverview.category_budgets.length === 0) ? (
              <EmptyState
                title="No budgets for this month"
                description="Set a monthly or category budget to track spending limits."
                action={
                  <Link to="/budgets">
                    <Button size="sm">Create Budget</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-4">
                {budgetOverview.total_budget && (
                  <BudgetProgressRow item={budgetOverview.total_budget} currency={currency} />
                )}
                {budgetOverview.category_budgets.slice(0, 5).map((item) => (
                  <BudgetProgressRow key={item.id} item={item} currency={currency} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({ title, value, subtitle, loading, icon: Icon, accent }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {title}
            </p>
            {loading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{value}</p>
            )}
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${accent}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BudgetProgressRow({ item, currency }) {
  const pct = Math.min(100, Number(item.usage_percentage));
  const barColor = item.is_overspent
    ? "bg-rose-500"
    : pct >= 75
    ? "bg-amber-500"
    : "bg-teal-600";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-800 dark:text-slate-200">{item.category_name}</span>
        <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
          {formatMoney(item.spent_amount, currency)} / {formatMoney(item.budget_amount, currency)} (
          {item.usage_percentage}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
