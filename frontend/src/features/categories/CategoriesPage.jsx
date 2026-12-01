import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { CategoryIcon } from "../../components/ui/CategoryIcon";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";

const COLORS = [
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#ef4444",
  "#eab308",
  "#14b8a6",
  "#64748b",
];

const ICONS = [
  "tag",
  "utensils",
  "car",
  "shopping-bag",
  "home",
  "graduation-cap",
  "heart-pulse",
  "film",
  "zap",
  "plane",
  "coffee",
  "briefcase",
  "laptop",
  "building-2",
  "trending-up",
  "gift",
  "wallet",
  "receipt",
];

const categorySchema = z.object({
  name: z.string().min(1, "Name is required").max(80),
  transaction_type: z.enum(["income", "expense"]),
  icon: z.string().min(1),
  color: z.string().min(4),
});

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignId, setReassignId] = useState("");

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await apiClient.get("/categories")).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: { transaction_type: "expense", icon: "tag", color: "#3b82f6" },
  });

  const saveMutation = useMutation({
    mutationFn: async (values) => {
      if (editing) {
        return (
          await apiClient.put(`/categories/${editing.id}`, {
            name: values.name,
            icon: values.icon,
            color: values.color,
          })
        ).data;
      }
      return (await apiClient.post("/categories", values)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Category updated" : "Category created");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ id, reassignTo }) => {
      const params = reassignTo ? { reassign_to_category_id: reassignTo } : {};
      return apiClient.delete(`/categories/${id}`, { params });
    },
    onSuccess: () => {
      toast.success("Category deleted");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setDeleteTarget(null);
      setReassignId("");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    reset({ name: "", transaction_type: "expense", icon: "tag", color: "#3b82f6" });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    reset({
      name: cat.name,
      transaction_type: cat.transaction_type,
      icon: cat.icon,
      color: cat.color,
    });
    setModalOpen(true);
  };

  const incomeCategories = categories.filter((c) => c.transaction_type === "income");
  const expenseCategories = categories.filter((c) => c.transaction_type === "expense");

  const reassignOptions = deleteTarget
    ? categories.filter(
        (c) => c.transaction_type === deleteTarget.transaction_type && c.id !== deleteTarget.id
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Categories
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize your income and expense categories with custom icons and colors
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Category
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CategoryGroupCard
          title="Expense Categories"
          items={expenseCategories}
          onEdit={openEdit}
          onDelete={(cat) => {
            setDeleteTarget(cat);
            const firstAlt = categories.find(
              (c) => c.transaction_type === cat.transaction_type && c.id !== cat.id
            );
            setReassignId(firstAlt?.id || "");
          }}
        />
        <CategoryGroupCard
          title="Income Categories"
          items={incomeCategories}
          onEdit={openEdit}
          onDelete={(cat) => {
            setDeleteTarget(cat);
            const firstAlt = categories.find(
              (c) => c.transaction_type === cat.transaction_type && c.id !== cat.id
            );
            setReassignId(firstAlt?.id || "");
          }}
        />
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "Create Category"}
      >
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <Input label="Category Name" error={errors.name?.message} {...register("name")} />

          {!editing && (
            <Select label="Transaction Type" {...register("transaction_type")}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setValue("color", hex)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    watch("color") === hex ? "scale-110 border-slate-900 dark:border-white" : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <Select label="Icon" {...register("icon")}>
            {ICONS.map((icon) => (
              <option key={icon} value={icon}>
                {icon}
              </option>
            ))}
          </Select>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? "Save Changes" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Safe Delete Modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Category"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            {deleteTarget.transaction_count > 0 ? (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  <strong>{deleteTarget.name}</strong> has{" "}
                  <strong>{deleteTarget.transaction_count}</strong> transaction(s). Choose a
                  category to reassign them to before deleting:
                </p>
                <Select
                  label="Reassign transactions to"
                  value={reassignId}
                  onChange={(e) => setReassignId(e.target.value)}
                >
                  {reassignOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to delete <strong>{deleteTarget.name}</strong>?
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleteMutation.isPending}
                disabled={deleteTarget.transaction_count > 0 && !reassignId}
                onClick={() =>
                  deleteMutation.mutate({
                    id: deleteTarget.id,
                    reassignTo: deleteTarget.transaction_count > 0 ? reassignId : undefined,
                  })
                }
              >
                Delete Category
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function CategoryGroupCard({ title, items, onEdit, onDelete }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        {items.map((cat) => (
          <div key={cat.id} className="flex items-center justify-between px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {cat.name}
                  {cat.is_default && (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      Default
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {cat.transaction_count} transaction(s)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(cat)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(cat)}
                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
