import { useCallback, useEffect, useState } from "react";

import { getSystemAuditLogs } from "../services/systemAdmin.api.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import FilterBar from "../../../shared/components/FilterBar/index.jsx";
import EmptyState from "../../../shared/components/EmptyState/index.jsx";
import Card from "../../../shared/components/Card/index.jsx";
import Button from "../../../shared/components/Button/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import Input from "../../../shared/components/Input";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
};

const val = (v) => (v === undefined || v === null || v === "") ? "—" : String(v);

function DetailRow({ label, value, mono, wide }) {
  return (
    <div className={`flex gap-3 py-2 border-b border-gray-100 last:border-0 ${wide ? "flex-col" : ""}`}>
      <div className="text-xs font-semibold text-gray-500 w-32 shrink-0">{label}</div>
      <div className={`text-xs text-gray-900 break-all ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}


function AuditDetailModal({ log, onClose }) {
  if (!log) return null;
  const statusOk = String(log?.status || "").toLowerCase() === "success";
  const role = log?.user?.role || log?.userRole || "—";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <div className="text-base font-bold text-gray-900">Audit Log Details</div>
            <div className="text-xs text-gray-500 mt-0.5">All captured fields for this activity.</div>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>Close</Button>
        </div>
        <div className="px-6 py-4 space-y-0">
          <DetailRow label="Timestamp" value={fmtDateTime(log?.createdAt)} />
          <DetailRow label="Status" value={
            <span className={`inline-flex rounded-full px-2 py-0.5 text-2xs font-semibold ${statusOk ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
              {log?.status || "—"}
            </span>
          } />
          <DetailRow label="User" value={val(log?.user?.fullName || log?.userName)} />
          <DetailRow label="Role" value={
            <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-2xs font-semibold text-blue-700">{val(role)}</span>
          } />
          <DetailRow label="Church" value={val(log?.church?.name)} />
          <DetailRow label="Module" value={val(log?.module)} />
          <DetailRow label="Action" value={val(log?.action)} />
          <DetailRow label="Activity" value={val(log?.module && log?.action ? `${log.module} ${log.action}` : log?.activity)} />
          <DetailRow label="Description" value={val(log?.description || log?.message)} wide />
          <DetailRow label="HTTP Method" value={val(log?.httpMethod || log?.method)} mono />
          <DetailRow label="Path" value={val(log?.path)} mono wide />
          <DetailRow label="Resource" value={val(log?.resource)} />
          <DetailRow label="Response Code" value={val(log?.responseCode || log?.statusCode)} mono />
          <DetailRow label="Device Type" value={val(log?.deviceType)} />
          <DetailRow label="Model" value={val(log?.model)} />
          <DetailRow label="Browser" value={val(log?.browser)} />
          <DetailRow label="OS" value={val(log?.os)} />
          <DetailRow label="User Agent" value={val(log?.userAgent)} wide />
          <DetailRow label="IP Address" value={val(log?.ipAddress)} mono />
        </div>
      </div>
    </div>
  );
}


function AuditLogPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);

  const [search, setSearch] = useState("");
  const [module, setModule] = useState("");
  const [action, setAction] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const load = useCallback(
    async ({ nextPage } = {}) => {
      const actualPage = nextPage ?? page;
      setLoading(true);
      setError("");
      try {
        const res = await getSystemAuditLogs({
          page: actualPage, limit,
          search: search || undefined,
          module: module || undefined,
          action: action || undefined,
          status: status || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined
        });
        setRows(Array.isArray(res?.data?.logs) ? res.data.logs : []);
        setPagination(res?.data?.pagination || null);
        setPage(actualPage);
      } catch (e) {
        setRows([]);
        setPagination(null);
        setError(e?.response?.data?.message || e?.message || "Failed to load audit logs");
      } finally {
        setLoading(false);
      }
    },
    [action, dateFrom, dateTo, limit, module, page, search, status]
  );

  useEffect(() => { load({ nextPage: 1 }); }, [load]);
  useEffect(() => {
    const t = setTimeout(() => { load({ nextPage: 1 }); }, 300);
    return () => clearTimeout(t);
  }, [search, module, action, status, dateFrom, dateTo, load]);

  return (
    <>
    <div className="max-w-screen-xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-2xl font-bold text-gray-900">Audit Log</div>
          <div className="mt-1 text-sm text-gray-500">
            Monitor all system activity — who did what, when, from where.
            {pagination?.total ? <span className="ml-2 text-gray-400">{pagination.total.toLocaleString()} total events</span> : null}
          </div>
        </div>
      </div>

      <Card className="mt-6">
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search user, module, action, IP, path..."
          selects={[
            {
              key: "status",
              value: status,
              onChange: setStatus,
              placeholder: "All statuses",
              options: [
                { label: "Success", value: "Success" },
                { label: "Failed", value: "Failed" },
              ],
            },
          ]}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateApply={(from, to) => { setDateFrom(from); setDateTo(to); }}
        >
          <Input value={module} onChange={(e) => setModule(e.target.value)}
            placeholder="Module (e.g. Billing, Members)"
            className="md:w-[200px]"  />
          <Input value={action} onChange={(e) => setAction(e.target.value)}
            placeholder="Action (e.g. Create, Update)"
            className="md:w-[200px]"  />
        </FilterBar>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

        <Table>
            <THead rowClassName="md:max-lg:text-sm">
                <Th sticky>Time</Th>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Church</Th>
                <Th>Module</Th>
                <Th>Action</Th>
                <Th>Method</Th>
                <Th>IP</Th>
                <Th>Status</Th>
                <Th className="text-right">Details</Th>
          </THead>
            <TBody className="divide-y divide-gray-200">
              {loading ? (
                <>
                  {[0,1,2,3,4].map((i) => (
                    <Tr key={i} className="animate-pulse">
                      {[...Array(10)].map((_, j) => (
                        <Td key={j} className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
                      ))}
                    </Tr>
                  ))}
                </>
              ) : rows.length === 0 ? (
                <Tr>
                  <Td colSpan={10}>
                    <EmptyState
                      compact
                      illustration="auditLogs"
                      title="No activity logs found"
                      description="There are no audit events matching your current filters."
                    />
                  </Td>
                </Tr>
              ) : (
                rows.map((r) => {
                  const statusOk = String(r?.status || "").toLowerCase() === "success";
                  const role = r?.user?.role || r?.userRole || "—";
                  return (
                    <Tr key={r?._id} className="group hover:bg-gray-50 transition-colors">
                      <Td className="text-gray-600 group-hover:bg-gray-50" sticky>{fmtDateTime(r?.createdAt)}</Td>
                      <Td className="font-medium text-gray-900" title={r?.user?.fullName || r?.userName || ""}>
                        <span className="sm:hidden">{truncateMobileName(r?.user?.fullName || r?.userName)}</span>
                        <span className="hidden sm:inline">{truncateDesktopName(r?.user?.fullName || r?.userName)}</span>
                      </Td>
                      <Td>
                        <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-2xs font-semibold text-blue-700">{role}</span>
                      </Td>
                      <Td className="text-gray-600 max-w-[120px] truncate">{r?.church?.name || "—"}</Td>
                      <Td>
                        <span className="inline-flex rounded bg-gray-100 px-1.5 py-0.5 text-2xs font-mono text-gray-700">{r?.module || "—"}</span>
                      </Td>
                      <Td className="text-gray-700">{r?.action || "—"}</Td>
                      <Td>
                        <span className={`inline-flex rounded px-1.5 py-0.5 text-2xs font-mono font-semibold ${
                          String(r?.httpMethod || r?.method || "").toUpperCase() === "GET" ? "bg-green-50 text-green-700" :
                          String(r?.httpMethod || r?.method || "").toUpperCase() === "DELETE" ? "bg-red-50 text-red-700" :
                          "bg-orange-50 text-orange-700"
                        }`}>{r?.httpMethod || r?.method || "—"}</span>
                      </Td>
                      <Td className="font-mono text-gray-500">{r?.ipAddress || "—"}</Td>
                      <Td>
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-2xs font-semibold ${statusOk ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                          {r?.status || "—"}
                        </span>
                      </Td>
                      <Td className="text-right">
                        <Button variant="secondary" type="button" onClick={() => setSelectedLog(r)}
                          className="px-2.5 hover:border-blue-200">
                          View
                        </Button>
                      </Td>
                    </Tr>
                  );
                })
              )}
            </TBody>
          </Table>

        <Pagination
          pagination={pagination}
          rowsCount={rows.length}
          limit={limit}
          onLimitChange={(n) => setLimit(n)}
          onPageChange={(p) => load({ nextPage: p })}
          itemName="logs"
          filtered={Boolean(search || module || action || status || dateFrom || dateTo)}
          disabled={loading}
        />
      </Card>
    </div>

    <AuditDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </>
  );
}

export default AuditLogPage;
