import { useCallback, useEffect, useState } from "react";

import { adminGetPayments, adminVerifyPayment } from "../services/adminBilling.api.js";
import { useAuth } from "../../auth/useAuth.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import Card from "../../../shared/components/Card/index.jsx";
import FilterBar from "../../../shared/components/FilterBar/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import EmptyState from "../../../shared/components/EmptyState/index.jsx";
import StatusChip from "../../../shared/components/StatusChip/index.jsx";
import Button from "../../../shared/components/Button/index.jsx";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
};

function BillingPaymentsPage() {
  const { guardPermission } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [currency, setCurrency] = useState("");
  const [provider, setProvider] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Debounce the search box so each keystroke doesn't fire a request.
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(String(search || "").trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async ({ nextPage } = {}) => {
      const actualPage = nextPage ?? page;
      setLoading(true);
      setError("");
      try {
        const res = await adminGetPayments({
          page: actualPage,
          limit,
          status: status || undefined,
          currency: currency || undefined,
          paymentProvider: provider || undefined,
          search: debouncedSearch || undefined
        });
        setRows(Array.isArray(res?.data?.payments) ? res.data.payments : []);
        setPagination(res?.data?.pagination || null);
        setPage(actualPage);
      } catch (e) {
        setRows([]);
        setPagination(null);
        setError(e?.response?.data?.message || e?.message || "Failed to load payments");
      } finally {
        setLoading(false);
      }
    },
    [limit, page, status, currency, provider, debouncedSearch]
  );

  useEffect(() => {
    load({ nextPage: 1 });
  }, [status, currency, provider, debouncedSearch, load]);

  const onVerify = async (id) => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      await adminVerifyPayment(id);
      await load({ nextPage: 1 });
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || "Failed to verify payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <Card.Header title="Payments" />
      <p className="-mt-2 text-sm text-gray-600">View payment transactions across churches.</p>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search church, plan, reference..."
        selects={[
          {
            key: "status",
            value: status,
            onChange: setStatus,
            placeholder: "All statuses",
            options: [
              { label: "paid", value: "paid" },
              { label: "failed", value: "failed" },
              { label: "pending", value: "pending" },
            ],
          },
          {
            key: "currency",
            value: currency,
            onChange: setCurrency,
            placeholder: "All currencies",
            options: [
              { label: "GHS", value: "GHS" },
              { label: "NGN", value: "NGN" },
              { label: "USD", value: "USD" },
            ],
          },
          {
            key: "provider",
            value: provider,
            onChange: setProvider,
            placeholder: "All providers",
            options: [{ label: "paystack", value: "paystack" }],
          },
        ]}
      />

      {error ? <div className="text-sm text-red-600">{error}</div> : null}

      <Table>
          <THead rowClassName="md:max-lg:text-sm">
              <Th sticky>Church</Th>
              <Th>Plan</Th>
              <Th>Amount</Th>
              <Th>Method</Th>
              <Th>Reference</Th>
              <Th>Status</Th>
              <Th>Date</Th>
              <Th className="text-right">Actions</Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {loading ? (
              <>
                {[0, 1, 2, 3].map((i) => (
                  <Tr key={i} className="animate-pulse">
                    <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-24 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-5 w-16 rounded-full bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-12 rounded bg-gray-200" /></Td>
                  </Tr>
                ))}
              </>
            ) : rows.length === 0 ? (
              <Tr>
                <Td colSpan={8}>
                  <EmptyState
                    compact
                    illustration="billing"
                    title="No payments found"
                    description="Try adjusting your search or filters to see results."
                  />
                </Td>
              </Tr>
            ) : (
              rows.map((p) => (
                <Tr key={p?._id}>
                  <Td className="text-gray-900" title={p?.church?.name || ""} sticky>
                    <span className="sm:hidden">{truncateMobileName(p?.church?.name)}</span>
                    <span className="hidden sm:inline">{truncateDesktopName(p?.church?.name)}</span>
                  </Td>
                  <Td className="text-gray-700" title={p?.subscription?.plan?.name || p?.invoiceSnapshot?.planName || ""}>
                    <span className="sm:hidden">{truncateMobileName(p?.subscription?.plan?.name || p?.invoiceSnapshot?.planName)}</span>
                    <span className="hidden sm:inline">{truncateDesktopName(p?.subscription?.plan?.name || p?.invoiceSnapshot?.planName)}</span>
                  </Td>
                  <Td className="text-gray-700">
                    {Number(p?.amount || 0).toLocaleString()} {p?.currency || ""}
                  </Td>
                  <Td className="text-gray-700">{p?.paymentProvider || "—"}</Td>
                  <Td className="text-gray-700">{p?.providerReference || "—"}</Td>
                  <Td>
                    <StatusChip value={p?.status || "—"} />
                  </Td>
                  <Td className="text-gray-700">{fmtDateTime(p?.createdAt)}</Td>
                  <Td className="text-right">
                    {(p?.status === "pending" || p?.status === "failed") && p?.paymentProvider === "paystack" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => guardPermission("systemBilling", "update", () => onVerify(p?._id))}
                      >
                        Verify
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))
            )}
          </TBody>
        </Table>

      <div className="rounded-xl border border-gray-200 bg-white">
        <Pagination
          pagination={pagination}
          rowsCount={rows.length}
          limit={limit}
          onLimitChange={(n) => { setLimit(n); }}
          onPageChange={(p) => load({ nextPage: p })}
          itemName="payments"
          filtered={Boolean(status || currency || provider || String(search || "").trim())}
          disabled={loading}
        />
      </div>
    </Card>
  );
}

export default BillingPaymentsPage;
