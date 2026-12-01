import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";

const txSchema = z.object({
  title: z.string().min(1, "Title is required").max(150),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  transaction_type: z.enum(["income", "expense"]),
  category_id: z.string().min(1, "Select a category"),
  payment_method: z.enum(["cash", "upi", "credit_card", "debit_card", "bank_transfer", "other"]),
  transaction_date: z.string().min(1, "Date is required"),
  description: z.string().max(500).optional(),
  notes: z.string().max(1000).optional(),
});

export function TransactionFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(txSchema),
    defaultValues: {
      transaction_type: "expense",
      payment_method: "upi",
      transaction_date: new Date().toISOString().slice(0, 10),
    },
  });

  const selectedType = watch("transaction_type");

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await apiClient.get("/categories")).data,
  });

  const { data: existingTx, isLoading: loadingTx } = useQuery({
    queryKey: ["transactions", id],
    queryFn: async () => (await apiClient.get(`/transactions/${id}`)).data,
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingTx) {
      reset({
        title: existingTx.title,
        amount: Number(existingTx.amount),
        transaction_type: existingTx.transaction_type,
        category_id: existingTx.category_id,
        payment_method: existingTx.payment_method,
        transaction_date: existingTx.transaction_date,
        description: existingTx.description || "",
        notes: existingTx.notes || "",
      });
    }
  }, [existingTx, reset]);

  const filteredCategories = categories.filter((c) => c.transaction_type === selectedType);

  useEffect(() => {
    const currentCat = watch("category_id");
    if (
      filteredCategories.length > 0 &&
      !filteredCategories.some((c) => c.id === currentCat)
    ) {
      setValue("category_id", filteredCategories[0].id);
    }
  }, [selectedType, filteredCategories, setValue, watch]);

  const mutation = useMutation({
    mutationFn: async (values) => {
      const payload = {
        ...values,
        amount: values.amount.toFixed(2),
        description: values.description || null,
        notes: values.notes || null,
      };
      if (isEdit) {
        return (await apiClient.put(`/transactions/${id}`, payload)).data;
      }
      return (await apiClient.post("/transactions", payload)).data;
    },
    onSuccess: () => {
      toast.success(isEdit ? "Transaction updated" : "Transaction created");
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      navigate("/transactions");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isEdit && loadingTx) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardContent className="space-y-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link
        to="/transactions"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to transactions
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>{isEdit ? "Edit Transaction" : "Add Transaction"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Transaction Type"
                error={errors.transaction_type?.message}
                {...register("transaction_type")}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </Select>

              <Select
                label="Category"
                error={errors.category_id?.message}
                {...register("category_id")}
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              label="Title"
              placeholder="e.g. Grocery shopping, Monthly salary"
              error={errors.title?.message}
              {...register("title")}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                error={errors.amount?.message}
                {...register("amount")}
              />
              <Select
                label="Payment Method"
                error={errors.payment_method?.message}
                {...register("payment_method")}
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="credit_card">Credit Card</option>
                <option value="debit_card">Debit Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </Select>
              <Input
                label="Date"
                type="date"
                error={errors.transaction_date?.message}
                {...register("transaction_date")}
              />
            </div>

            <Input
              label="Description (optional)"
              placeholder="Short summary"
              error={errors.description?.message}
              {...register("description")}
            />

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Notes (optional)
              </label>
              <textarea
                rows={3}
                placeholder="Additional details..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                {...register("notes")}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Link to="/transactions">
                <Button variant="outline">Cancel</Button>
              </Link>
              <Button type="submit" loading={mutation.isPending}>
                {isEdit ? "Save Changes" : "Create Transaction"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
