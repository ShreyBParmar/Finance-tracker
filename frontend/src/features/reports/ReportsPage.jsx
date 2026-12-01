import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { useAuth } from "../../context/AuthContext";
import { formatMoney, formatPaymentMethod } from "../../utils/formatters";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function ReportsPage() {
  const { user } = useAuth();
  const currency = user?.preferred_currency || "INR";

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [exporting, setExporting] = useState("");

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const { data: monthly } = useQuery({
    queryKey: ["reports", "monthly", month, year],
    queryFn: async () =>
      (await apiClient.get("/reports/monthly", { params: { month, year } })).data,
  });

  const { data: annual } = useQuery({
    queryKey: ["reports", "annual", year],
    queryFn: async () => (await apiClient.get("/reports/annual", { params: { year } })).data,
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ["reports", "payment-methods", startDate, endDate],
    queryFn: async () =>
      (
        await apiClient.get("/reports/payment-methods", {
          params: { start_date: startDate, end_date: endDate },
        })
      ).data,
  });

  const handleDownload = async (format) => {
    setExporting(format);
    try {
      const response = await apiClient.get(`/reports/export/${format}`, {
        params: { start_date: startDate, end_date: endDate },
        responseType: "blob",
      });
      const blob = new Blob([response.data], {
        type: format === "pdf" ? "application/pdf" : "text/csv;charset=utf-8;",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `financial_report_${year}_${String(month).padStart(2, "0")}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${format.toUpperCase()} report`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Failed to export ${format.toUpperCase()}`));
    } finally {
      setExporting("");
    }
  };

  const annualChartData = (annual?.monthly_breakdown || []).map((m) => ({
    ...m,
    income: Number(m.income),
    expense: Number(m.expense),
  }));

  const pmChartData = (paymentMethods?.items || []).map((item) => ({
    ...item,
    label: formatPaymentMethod(item.payment_method),
    total_amount: Number(item.total_amount),
  }));

  const PM_COLORS = ["#0f172a", "#0d9488", "#3b82f6", "#f97316", "#8b5cf6", "#64748b"];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Financial Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analyze monthly, annual, category-wise, and payment method performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            {[now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <Button
            variant="outline"
            onClick={() => handleDownload("csv")}
            loading={exporting === "csv"}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => handleDownload("pdf")} loading={exporting === "pdf"}>
            <FileText className="h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryBox
          label={`${MONTHS[month - 1]} Income`}
          value={formatMoney(monthly?.total_income || 0, currency)}
          tone="text-emerald-600 dark:text-emerald-400"
        />
        <SummaryBox
          label={`${MONTHS[month - 1]} Expenses`}
          value={formatMoney(monthly?.total_expenses || 0, currency)}
          tone="text-rose-600 dark:text-rose-400"
        />
        <SummaryBox
          label="Net Monthly Savings"
          value={formatMoney(monthly?.net_savings || 0, currency)}
          tone="text-teal-600 dark:text-teal-400"
        />
        <SummaryBox
          label="Savings Rate"
          value={`${monthly?.savings_rate || 0}%`}
          tone="text-slate-900 dark:text-white"
        />
      </div>

      {/* Annual Chart */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Annual Income vs Expense ({year})</CardTitle>
          <span className="text-xs text-slate-500">
            Net Annual: {formatMoney(annual?.net_savings || 0, currency)}
          </span>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={annualChartData}>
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

      {/* Category Breakdown & Payment Methods */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category-wise Expenses ({MONTHS[month - 1]})</CardTitle>
          </CardHeader>
          <CardContent>
            {!monthly?.expense_categories?.length ? (
              <p className="text-sm text-slate-500">No expenses recorded in this month.</p>
            ) : (
              <div className="space-y-3">
                {monthly.expense_categories.map((cat) => (
                  <div key={cat.category_id} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cat.category_name} ({cat.transaction_count})
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-300">
                        {formatMoney(cat.total_amount, currency)} ({cat.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${cat.percentage}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Method Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pmChartData.length === 0 ? (
              <p className="text-sm text-slate-500">No expense transactions in this period.</p>
            ) : (
              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pmChartData}
                        dataKey="total_amount"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                      >
                        {pmChartData.map((_, i) => (
                          <Cell key={i} fill={PM_COLORS[i % PM_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatMoney(val, currency)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {pmChartData.map((pm, i) => (
                    <div key={pm.payment_method} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: PM_COLORS[i % PM_COLORS.length] }}
                        />
                        {pm.label}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {pm.percentage}% ({formatMoney(pm.total_amount, currency)})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SummaryBox({ label, value, tone }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className={`mt-1 text-xl font-bold tabular-nums ${tone}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
