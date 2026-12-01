import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { useAuth } from "../../context/AuthContext";
import { formatMoney } from "../../utils/formatters";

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

const budgetSchema = z.object({
  category_id: z.string().optional(),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
});

export function BudgetsPage() {
  const { user } = useAuth();
  const currency = user?.preferred_currency || "INR";
  const queryClient = useQueryClient();

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: overview, isLoading } = useQuery({
    queryKey: ["budgets", "overview", month, year],
    queryFn: async () =>
      (await apiClient.get("/budgets/overview", { params: { month, year } })).data,
  });

  const { data: expenseCategories = [] } = useQuery({
    queryKey: ["categories", "expense"],
    queryFn: async () =>
      (await apiClient.get("/categories", { params: { transaction_type: "expense" } })).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(budgetSchema),
  });

  const saveMutation = useMutation({
    mutationFn: async (values) => {
      if (editing) {
        return (
          await apiClient.put(`/budgets/${editing.id}`, {
            amount: values.amount.toFixed(2),
          })
        ).data;
      }
      return (
        await apiClient.post("/budgets", {
          category_id: values.category_id || null,
          amount: values.amount.toFixed(2),
          month,
          year,
        })
      ).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Budget updated" : "Budget created");
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/budgets/${id}`),
    onSuccess: () => {
      toast.success("Budget deleted");
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    reset({ category_id: "", amount: "" });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    reset({ category_id: item.category_id || "", amount: Number(item.budget_amount) });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly Budgets
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track overall and category-wise spending limits with automatic alerts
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
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Set Budget
          </Button>
        </div>
      </div>

      {/* Total Monthly Budget Card */}
      {overview?.total_budget && (
        <BudgetCard item={overview.total_budget} currency={currency} onEdit={openEdit} onDelete={setDeleteTarget} isTotal />
      )}

      {/* Category Budgets */}
      {!isLoading && !overview?.total_budget && (!overview?.category_budgets || overview.category_budgets.length === 0) ? (
        <EmptyState
          icon={Wallet}
          title={`No budgets for ${MONTHS[month - 1]} ${year}`}
          description="Set a total monthly budget or category-specific budgets to monitor spending."
          action={<Button onClick={openCreate}>Create Budget</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(overview?.category_budgets || []).map((item) => (
            <BudgetCard
              key={item.id}
              item={item}
              currency={currency}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Update ${editing.category_name}` : `Set Budget (${MONTHS[month - 1]} ${year})`}
      >
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          {!editing && (
            <Select label="Scope" {...register("category_id")}>
              <option value="">Total Monthly Budget (All Expenses)</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  Category: {c.name}
                </option>
              ))}
            </Select>
          )}
          <Input
            label="Budget Amount"
            type="number"
            step="0.01"
            placeholder="5000.00"
            error={errors.amount?.message}
            {...register("amount")}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? "Save Changes" : "Create Budget"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        loading={deleteMutation.isPending}
        title="Delete Budget"
        description={`Remove the ${deleteTarget?.category_name} budget for ${MONTHS[month - 1]} ${year}?`}
      />
    </div>
  );
}

function BudgetCard({ item, currency, onEdit, onDelete, isTotal = false }) {
  const pct = Math.min(100, Number(item.usage_percentage));
  const barColor = item.is_overspent
    ? "bg-rose-500"
    : pct >= 90
    ? "bg-rose-500"
    : pct >= 75
    ? "bg-amber-500"
    : "bg-teal-600";

  return (
    <Card className={isTotal ? "border-slate-300 dark:border-slate-700" : ""}>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: item.category_color }}
          />
          <CardTitle>{item.category_name}</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(item.spent_amount, currency)}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            of {formatMoney(item.budget_amount, currency)}
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span
            className={`font-medium ${
              item.is_overspent ? "text-rose-600 dark:text-rose-400" : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {item.is_overspent ? (
              <span className="inline-flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                Overspent by {formatMoney(Math.abs(Number(item.remaining_amount)), currency)}
              </span>
            ) : (
              `Remaining: ${formatMoney(item.remaining_amount, currency)}`
            )}
          </span>
          <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
            {item.usage_percentage}%
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
