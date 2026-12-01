import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, History, Pencil, Plus, Target, Trash2 } from "lucide-react";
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
import { useAuth } from "../../context/AuthContext";
import { formatDate, formatMoney } from "../../utils/formatters";

const goalSchema = z.object({
  goal_name: z.string().min(1, "Goal name is required").max(150),
  target_amount: z.coerce.number().positive("Target amount must be positive"),
  target_date: z.string().optional(),
  description: z.string().max(500).optional(),
});

const contribSchema = z.object({
  amount: z.coerce.number().positive("Contribution must be positive"),
  contribution_date: z.string().min(1, "Date is required"),
  note: z.string().max(500).optional(),
});

export function SavingsGoalsPage() {
  const { user } = useAuth();
  const currency = user?.preferred_currency || "INR";
  const queryClient = useQueryClient();

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [deleteGoal, setDeleteGoal] = useState(null);
  const [contribGoal, setContribGoal] = useState(null);
  const [historyGoal, setHistoryGoal] = useState(null);

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ["savings-goals"],
    queryFn: async () => (await apiClient.get("/savings-goals")).data,
  });

  const { data: contributions = [] } = useQuery({
    queryKey: ["savings-goals", historyGoal?.id, "contributions"],
    queryFn: async () =>
      (await apiClient.get(`/savings-goals/${historyGoal.id}/contributions`)).data,
    enabled: !!historyGoal,
  });

  const goalForm = useForm({ resolver: zodResolver(goalSchema) });
  const contribForm = useForm({
    resolver: zodResolver(contribSchema),
    defaultValues: { contribution_date: new Date().toISOString().slice(0, 10) },
  });

  const saveGoalMutation = useMutation({
    mutationFn: async (values) => {
      const payload = {
        goal_name: values.goal_name,
        target_amount: values.target_amount.toFixed(2),
        target_date: values.target_date || null,
        description: values.description || null,
      };
      if (editingGoal) {
        return (await apiClient.put(`/savings-goals/${editingGoal.id}`, payload)).data;
      }
      return (await apiClient.post("/savings-goals", payload)).data;
    },
    onSuccess: () => {
      toast.success(editingGoal ? "Goal updated" : "Savings goal created");
      queryClient.invalidateQueries({ queryKey: ["savings-goals"] });
      setGoalModalOpen(false);
      setEditingGoal(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteGoalMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/savings-goals/${id}`),
    onSuccess: () => {
      toast.success("Savings goal deleted");
      queryClient.invalidateQueries({ queryKey: ["savings-goals"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setDeleteGoal(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const addContribMutation = useMutation({
    mutationFn: async (values) =>
      (
        await apiClient.post(`/savings-goals/${contribGoal.id}/contributions`, {
          amount: values.amount.toFixed(2),
          contribution_date: values.contribution_date,
          note: values.note || null,
        })
      ).data,
    onSuccess: () => {
      toast.success("Contribution added");
      queryClient.invalidateQueries({ queryKey: ["savings-goals"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setContribGoal(null);
      contribForm.reset({ amount: "", contribution_date: new Date().toISOString().slice(0, 10), note: "" });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditingGoal(null);
    goalForm.reset({ goal_name: "", target_amount: "", target_date: "", description: "" });
    setGoalModalOpen(true);
  };

  const openEdit = (goal) => {
    setEditingGoal(goal);
    goalForm.reset({
      goal_name: goal.goal_name,
      target_amount: Number(goal.target_amount),
      target_date: goal.target_date || "",
      description: goal.description || "",
    });
    setGoalModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Savings Goals
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track progress toward your personal financial milestones
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Goal
        </Button>
      </div>

      {!isLoading && goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Create a goal like an emergency fund, laptop, or vacation and log contributions over time."
          action={<Button onClick={openCreate}>Create Savings Goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <Card key={goal.id}>
              <CardHeader className="flex flex-row items-start justify-between pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle>{goal.goal_name}</CardTitle>
                    {goal.is_completed && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    )}
                  </div>
                  {goal.target_date && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Target: {formatDate(goal.target_date)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteGoal(goal)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {goal.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{goal.description}</p>
                )}

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xl font-bold tabular-nums text-teal-600 dark:text-teal-400">
                      {formatMoney(goal.current_saved, currency)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      of {formatMoney(goal.target_amount, currency)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        goal.is_completed ? "bg-emerald-500" : "bg-teal-600"
                      }`}
                      style={{ width: `${Math.min(100, Number(goal.progress_percentage))}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Remaining: {formatMoney(goal.remaining_amount, currency)}</span>
                    <span className="font-semibold">{goal.progress_percentage}%</span>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      contribForm.reset({
                        amount: "",
                        contribution_date: new Date().toISOString().slice(0, 10),
                        note: "",
                      });
                      setContribGoal(goal);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Contribute
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setHistoryGoal(goal)}
                  >
                    <History className="h-3.5 w-3.5" />
                    History
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? "Edit Savings Goal" : "Create Savings Goal"}
      >
        <form
          onSubmit={goalForm.handleSubmit((v) => saveGoalMutation.mutate(v))}
          className="space-y-4"
        >
          <Input
            label="Goal Name"
            placeholder="e.g. Emergency Fund, Buy a Laptop"
            error={goalForm.formState.errors.goal_name?.message}
            {...goalForm.register("goal_name")}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Target Amount"
              type="number"
              step="0.01"
              error={goalForm.formState.errors.target_amount?.message}
              {...goalForm.register("target_amount")}
            />
            <Input
              label="Target Date (optional)"
              type="date"
              {...goalForm.register("target_date")}
            />
          </div>
          <Input
            label="Description (optional)"
            placeholder="Why are you saving for this?"
            {...goalForm.register("description")}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveGoalMutation.isPending}>
              {editingGoal ? "Save Changes" : "Create Goal"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Contribution Modal */}
      <Modal
        open={!!contribGoal}
        onClose={() => setContribGoal(null)}
        title={`Add Contribution — ${contribGoal?.goal_name}`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={contribForm.handleSubmit((v) => addContribMutation.mutate(v))}
          className="space-y-4"
        >
          <Input
            label="Amount"
            type="number"
            step="0.01"
            error={contribForm.formState.errors.amount?.message}
            {...contribForm.register("amount")}
          />
          <Input
            label="Date"
            type="date"
            error={contribForm.formState.errors.contribution_date?.message}
            {...contribForm.register("contribution_date")}
          />
          <Input label="Note (optional)" placeholder="e.g. Monthly savings" {...contribForm.register("note")} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setContribGoal(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={addContribMutation.isPending}>
              Add Contribution
            </Button>
          </div>
        </form>
      </Modal>

      {/* History Modal */}
      <Modal
        open={!!historyGoal}
        onClose={() => setHistoryGoal(null)}
        title={`Contribution History — ${historyGoal?.goal_name}`}
      >
        {contributions.length === 0 ? (
          <p className="text-sm text-slate-500">No contributions logged yet.</p>
        ) : (
          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {contributions.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {formatDate(c.contribution_date)}
                  </p>
                  {c.note && <p className="text-xs text-slate-500">{c.note}</p>}
                </div>
                <span className="font-semibold tabular-nums text-teal-600 dark:text-teal-400">
                  +{formatMoney(c.amount, currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteGoal}
        onClose={() => setDeleteGoal(null)}
        onConfirm={() => deleteGoalMutation.mutate(deleteGoal.id)}
        loading={deleteGoalMutation.isPending}
        title="Delete Savings Goal"
        description={`Delete "${deleteGoal?.goal_name}" and all its contribution history?`}
      />
    </div>
  );
}
