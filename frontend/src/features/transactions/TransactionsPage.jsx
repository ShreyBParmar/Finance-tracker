import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpDown,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { CategoryIcon } from "../../components/ui/CategoryIcon";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../context/AuthContext";
import { formatDate, formatMoney, formatPaymentMethod } from "../../utils/formatters";

export function TransactionsPage() {
  const { user } = useAuth();
  const currency = user?.preferred_currency || "INR";
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState({
    search: "",
    transaction_type: "",
    category_id: "",
    payment_method: "",
    start_date: "",
    end_date: "",
    sort_by: "transaction_date",
    sort_order: "desc",
    page: 1,
    page_size: 15,
  });

  const [detailTx, setDetailTx] = useState(null);
  const [deleteTx, setDeleteTx] = useState(null);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await apiClient.get("/categories")).data,
  });

  const cleanParams = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );

  const { data, isLoading } = useQuery({
    queryKey: ["transactions", cleanParams],
    queryFn: async () => (await apiClient.get("/transactions", { params: cleanParams })).data,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/transactions/${id}`),
    onSuccess: () => {
      toast.success("Transaction deleted");
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setDeleteTx(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const toggleSort = (field) => {
    setFilters((prev) => ({
      ...prev,
      sort_by: field,
      sort_order: prev.sort_by === field && prev.sort_order === "desc" ? "asc" : "desc",
      page: 1,
    }));
  };

  const items = data?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Transactions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, and manage all your income and expenses
          </p>
        </div>
        <Link to="/transactions/new">
          <Button>
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search title, description, notes..."
                value={filters.search}
                onChange={(e) => updateFilter("search", e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <select
              value={filters.transaction_type}
              onChange={(e) => updateFilter("transaction_type", e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>

            <select
              value={filters.category_id}
              onChange={(e) => updateFilter("category_id", e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.transaction_type})
                </option>
              ))}
            </select>

            <select
              value={filters.payment_method}
              onChange={(e) => updateFilter("payment_method", e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Methods</option>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="credit_card">Credit Card</option>
              <option value="debit_card">Debit Card</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="other">Other</option>
            </select>

            <div className="flex gap-2">
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => updateFilter("start_date", e.target.value)}
                title="Start date"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => updateFilter("end_date", e.target.value)}
                title="End date"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-5">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No matching transactions"
                description="Try adjusting your filters or add a new transaction."
                action={
                  <Link to="/transactions/new">
                    <Button size="sm">Add Transaction</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Title</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Method</th>
                    <th className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("transaction_date")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-slate-900 dark:hover:text-white"
                      >
                        Date <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("amount")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-slate-900 dark:hover:text-white"
                      >
                        Amount <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((tx) => (
                    <tr
                      key={tx.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{tx.title}</p>
                        {tx.description && (
                          <p className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                            {tx.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <CategoryIcon
                            name={tx.category?.icon}
                            color={tx.category?.color}
                            className="h-3.5 w-3.5"
                          />
                          {tx.category?.name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {formatPaymentMethod(tx.payment_method)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {formatDate(tx.transaction_date)}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-semibold tabular-nums ${
                          tx.transaction_type === "income"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {tx.transaction_type === "income" ? "+" : "-"}
                        {formatMoney(tx.amount, currency)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailTx(tx)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
                            title="View details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <Link
                            to={`/transactions/${tx.id}/edit`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTx(tx)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {data && data.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <p className="text-xs text-slate-500">
                Page {data.page} of {data.total_pages} ({data.total} total)
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.page >= data.total_pages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Modal */}
      <Modal open={!!detailTx} onClose={() => setDetailTx(null)} title="Transaction Details">
        {detailTx && (
          <dl className="space-y-3 text-sm">
            <DetailRow label="Title" value={detailTx.title} />
            <DetailRow
              label="Amount"
              value={`${detailTx.transaction_type === "income" ? "+" : "-"}${formatMoney(
                detailTx.amount,
                currency
              )}`}
            />
            <DetailRow label="Type" value={detailTx.transaction_type.toUpperCase()} />
            <DetailRow label="Category" value={detailTx.category?.name} />
            <DetailRow label="Payment Method" value={formatPaymentMethod(detailTx.payment_method)} />
            <DetailRow label="Date" value={formatDate(detailTx.transaction_date)} />
            {detailTx.description && <DetailRow label="Description" value={detailTx.description} />}
            {detailTx.notes && <DetailRow label="Notes" value={detailTx.notes} />}
          </dl>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTx}
        onClose={() => setDeleteTx(null)}
        onConfirm={() => deleteMutation.mutate(deleteTx.id)}
        loading={deleteMutation.isPending}
        title="Delete Transaction"
        description={`Are you sure you want to delete "${deleteTx?.title}"? Dashboard analytics and budget utilization will be recalculated.`}
      />
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="font-medium text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}
