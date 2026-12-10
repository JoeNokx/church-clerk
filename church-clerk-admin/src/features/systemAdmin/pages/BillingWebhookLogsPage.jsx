import { useCallback, useEffect, useState } from "react";

import { adminGetWebhookLogs } from "../services/adminBilling.api.js";
import FilterBar from "../../../shared/components/FilterBar/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import Input from "../../../shared/components/Input";
import Select from "../../../shared/components/Select";
import Button from "../../../shared/components/Button";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
};

const statusPill = (status) => {
  const s = String(status || "").toLowerCase();
  const cls =
    s === "processed" ? "bg-green-100 text-green-700" :
    s === "failed" ? "bg-red-100 text-red-700" :
    s === "rejected" ? "bg-orange-100 text-orange-700" :
    s === "received" ? "bg-blue-100 text-blue-700" :
    "bg-gray-100 text-gray-600";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-2xs font-semibold ${cls}`}>
      {status || "—"}
    </span>
  );
};

function BillingWebhookLogsPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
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
        const res = await adminGetWebhookLogs({
          page: actualPage,
          limit,
          status: status || undefined,
          search: debouncedSearch || undefined
        });
        setRows(Array.isArray(res?.data?.logs) ? res.data.logs : []);
        setPagination(res?.data?.pagination || null);
        setPage(actualPage);
      } catch (e) {
        setRows([]);
        setPagination(null);
        setError(e?.response?.data?.message || e?.message || "Failed to load webhook logs");
      } finally {
        setLoading(false);
      }
    },
    [limit, page, status, debouncedSearch]
  );

  useEffect(() => { load({ nextPage: 1 }); }, [status, debouncedSearch, load]);

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="mb-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div>
            <div className="text-lg font-semibold text-gray-900">Webhook Logs</div>
            <div className="mt-0.5 text-sm text-gray-500">Paystack webhook events — click a row to view payload.</div>
          </div>
          <div className="flex-1" />
          <FilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search event, reference, error..."
            searchWidth="md:w-72"
            selects={[
              {
                key: "status",
                value: status,
                onChange: setStatus,
                placeholder: "All statuses",
                options: [
                  { label: "Received", value: "received" },
                  { label: "Processed", value: "processed" },
                  { label: "Failed", value: "failed" },
                  { label: "Rejected", value: "rejected" },
                ],
              },
            ]}
          >
            <Button variant="secondary" size="sm" type="button" onClick={() => load({ nextPage: 1 })} disabled={loading}>
              Refresh
            </Button>
          </FilterBar>
        </div>

        <div className="mt-3 flex flex-col gap-3 md:hidden">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event, reference, error..."
           />
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="received">Received</option>
            <option value="processed">Processed</option>
            <option value="failed">Failed</option>
            <option value="rejected">Rejected</option>
          </Select>
          <Button variant="secondary" size="sm" type="button" onClick={() => load({ nextPage: 1 })} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

      <Table>
          <THead rowClassName="md:max-lg:text-sm">
              <Th className="w-6" sticky></Th>
              <Th>Event Type</Th>
              <Th>Reference</Th>
              <Th>Provider</Th>
              <Th>Status</Th>
              <Th>Error</Th>
              <Th>Received At</Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {loading ? (
              <>
                {[0, 1, 2, 3].map((i) => (
                  <Tr key={i} className="animate-pulse">
                    <Td className="py-3"><div className="h-4 w-4 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-40 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-28 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-5 w-20 rounded-full bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-24 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-32 rounded bg-gray-200" /></Td>
                  </Tr>
                ))}
              </>
            ) : rows.length === 0 ? (
              <Tr>
                <Td colSpan={7} className="py-8 text-center text-sm text-gray-400">No logs found.</Td>
              </Tr>
            ) : (
              rows.map((l) => {
                const isExpanded = expandedId === l?._id;
                let payloadStr = "";
                try {
                  payloadStr = l?.payload ? JSON.stringify(l.payload, null, 2) : "";
                } catch (_) { payloadStr = ""; }
                return (
                  <>
                    <tr key={l?._id}
                      className={`group cursor-pointer transition-colors max-md:text-xs text-gray-700 text-sm ${isExpanded ? "bg-blue-50" : "hover:bg-gray-50"}`}
                      onClick={() => setExpandedId(isExpanded ? null : l?._id)}>
                      <td className={`sticky left-0 z-10 max-md:px-4 py-1.5 text-gray-400 text-xs select-none whitespace-nowrap px-4 md:px-6 ${isExpanded ? "bg-blue-50" : "bg-white group-hover:bg-gray-50"}`}>{isExpanded ? "▼" : "▶"}</td>
                      <Td className="font-mono text-gray-900">{l?.eventType || "—"}</Td>
                      <Td className="font-mono text-gray-600">{l?.reference || "—"}</Td>
                      <Td className="text-gray-500 capitalize">{l?.provider || "paystack"}</Td>
                      <Td>{statusPill(l?.status)}</Td>
                      <Td className="text-red-600 max-w-[200px] truncate">{l?.errorMessage || "—"}</Td>
                      <Td className="text-gray-500">{fmtDateTime(l?.createdAt)}</Td>
                    </tr>
                    {isExpanded && (
                      <Tr key={l?._id + "_expanded"} className="bg-blue-50">
                        <Td colSpan={7} className="pb-4 pt-1">
                          <div className="text-xs font-semibold text-gray-600 mb-1">Payload</div>
                          {payloadStr ? (
                            <pre className="max-h-64 overflow-auto rounded-lg border border-gray-200 bg-white p-3 text-xs text-gray-700 leading-relaxed">
                              {payloadStr}
                            </pre>
                          ) : (
                            <div className="text-xs text-gray-400">No payload data</div>
                          )}
                          {l?.errorMessage && (
                            <div className="mt-2">
                              <div className="text-xs font-semibold text-red-600 mb-1">Error</div>
                              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{l.errorMessage}</div>
                            </div>
                          )}
                        </Td>
                      </Tr>
                    )}
                  </>
                );
              })
            )}
          </TBody>
        </Table>

      <div className="mt-4 rounded-xl border border-gray-200 bg-white">
        <Pagination
          pagination={pagination}
          rowsCount={rows.length}
          limit={limit}
          onLimitChange={(n) => { setLimit(n); }}
          onPageChange={(p) => load({ nextPage: p })}
          itemName="logs"
          filtered={Boolean(status || String(search || "").trim())}
          disabled={loading}
        />
      </div>
    </div>
  );
}

export default BillingWebhookLogsPage;
