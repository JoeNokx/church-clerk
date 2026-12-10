import { useContext, useMemo, useState } from "react";
import { useDashboardNavigator } from "../../../shared/hooks/useDashboardNavigator.js";
import PermissionContext from "../../permissions/permission.store.js";
import AttendanceContext from "../attendance.store.js";
import TableKebabMenu from "../../../shared/components/TableKebabMenu/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import EmptyState from "../../../shared/components/EmptyState/index.jsx";
import { resolveEmptyReason, buildRecoveryActions } from "../../../shared/utils/emptyState.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import { useGuardedAction } from "../../../shared/context/SubscriptionLockContext.jsx";
import VisitorFollowUps, { VisitorFollowUpForm } from "./VisitorFollowUps.jsx";
import Button from "../../../shared/components/Button";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatSessionDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "short", day: "numeric" });
}

function StatusChip({ value }) {
  const v = String(value || "").toLowerCase();

  const styles =
    v === "converted"
      ? "border-green-200 bg-green-50 text-green-700"
      : v === "visitor"
        ? "border-yellow-200 bg-yellow-50 text-yellow-700"
        : "border-gray-200 bg-gray-50 text-gray-700";

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold ${styles} text-xs`}>
      {v || "-"}
    </span>
  );
}

function VisitorTable({ onEdit, onDeleted, visitors, pagination, loading, error, onPage, onLimitChange, limit, showSessionColumn }) {
  const { can } = useContext(PermissionContext) || {};
  const store = useContext(AttendanceContext);
  const { toPage } = useDashboardNavigator();
  const guarded = useGuardedAction();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmId, setConfirmId] = useState(null);


  const [convertOpen, setConvertOpen] = useState(false);
  const [convertRow, setConvertRow] = useState(null);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState(null);
  const [detailsVisitor, setDetailsVisitor] = useState(null);
  const [detailsTab, setDetailsTab] = useState("attendance");
  const [fuVisitor, setFuVisitor] = useState(null);

  const canView = useMemo(() => (typeof can === "function" ? can("visitors", "read") : false), [can]);

  const pg = pagination || store?.visitorPagination;

  const handlePageChange = (page) => {
    if (!page) return;
    if (onPage) return onPage(page);
    store?.fetchVisitors({ page });
  };

  const handleLimitChange = onLimitChange
    ? onLimitChange
    : !onPage
      ? (n) => store?.fetchVisitors({ limit: n, page: 1 })
      : undefined;

  const onDelete = async (id) => {
    await store?.deleteVisitor(id);
    onDeleted?.();
  };


  const openConfirmDelete = (id) => {
    setConfirmId(id);
    setConfirmOpen(true);
  };

  const closeConfirmDelete = () => {
    setConfirmOpen(false);
    setConfirmId(null);
  };

  const confirmDelete = async () => {
    const id = confirmId;
    closeConfirmDelete();
    if (!id) return;
    await onDelete(id);
  };

  const closeDetails = () => {
    setDetailsOpen(false);
    setDetailsVisitor(null);
    setDetailsError(null);
  };

  const openDetails = async (row) => {
    if (!row?._id) return;
    setDetailsOpen(true);
    setDetailsTab("attendance");
    setDetailsError(null);
    setDetailsVisitor(null);
    setDetailsLoading(true);

    try {
      const res = await store?.getVisitor?.(row._id);
      const payload = res?.data?.data ?? res?.data;
      const visitor = payload?.visitor ?? payload;
      setDetailsVisitor(visitor || null);
    } catch (e) {
      setDetailsError(e?.response?.data?.error || e?.response?.data?.message || e?.message || "Failed to load visitor");
    } finally {
      setDetailsLoading(false);
    }
  };

  const openConvert = (row) => {
    setConvertRow(row || null);
    setConvertOpen(true);
  };

  const closeConvert = () => {
    setConvertOpen(false);
    setConvertRow(null);
  };

  const confirmConvert = async () => {
    const row = convertRow;
    closeConvert();
    if (!row?._id) return;

    const fullName = String(row?.fullName || "").trim();
    const parts = fullName.split(/\s+/).filter(Boolean);
    const firstName = parts[0] || "";
    const lastName = parts.length > 1 ? parts.slice(1).join(" ") : "";

    toPage(
      "member-form",
      undefined,
      {
        state: {
          prefillMember: {
            firstName,
            lastName,
            phoneNumber: row?.phoneNumber || "",
            email: row?.email || "",
            city: row?.location || "",
            note: row?.note || "",
            status: "active",
            visitorId: row._id
          }
        }
      }
    );
  };

  const isLoading = loading !== undefined ? loading : store?.visitorLoading;
  const tableError = error !== undefined ? error : store?.visitorError;
  const isSessionLog = visitors !== undefined;

  if (isLoading) {
    const headCell = "max-md:px-4 py-2 whitespace-nowrap px-4 md:px-6";
    const bodyCell = "max-md:px-4 py-3 px-4 md:px-6";
    const headWidths = isSessionLog
      ? ["w-16", "w-12", "w-12", "w-14", "w-10", ...(showSessionColumn ? ["w-14"] : []), "w-10", "w-10"]
      : ["w-16", "w-12", "w-12", "w-14", "w-10", "w-12", ...(showSessionColumn ? ["w-14"] : []), "w-14", "w-10", "w-14", "w-10"];
    return (
      <div className="overflow-x-auto animate-pulse">
        <Table>
          <THead>
              {headWidths.map((w, i) => (
                <th key={i} className={`${headCell} ${i === 0 ? "sticky left-0 z-20 bg-slate-100" : ""}`}><div className={`h-3 rounded bg-gray-200 ${w}`} /></th>
              ))}
          </THead>
          <TBody className="divide-y divide-gray-200">
            {[0, 1, 2, 3, 4].map((i) => (
              <Tr key={i}>
                {headWidths.map((w, j) => (
                  <td key={j} className={`${bodyCell} ${j === 0 ? "sticky left-0 z-10 bg-white whitespace-nowrap" : ""}`}>
                    <div className={`h-4 rounded bg-gray-200 ${w}`} />
                  </td>
                ))}
              </Tr>
            ))}
          </TBody>
        </Table>
      </div>
    );
  }

  if (tableError) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700 text-sm">{tableError}</div>
      </div>
    );
  }

  const rows = isSessionLog
    ? (Array.isArray(visitors) ? visitors : [])
    : (Array.isArray(store?.visitors) ? store.visitors : []);

  if (!rows.length) {
    if (isSessionLog) {
      return (
        <EmptyState
          illustration="visitors"
          title="No visitors yet"
          description="Add visitors to this log to start tracking them."
        />
      );
    }
    const filters = store?.visitorFilters || {};
    const reason = resolveEmptyReason({
      search: filters.search,
      filters,
      filterDefaults: { source: "" },
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    });
    const recovery = buildRecoveryActions(reason, {
      onClearSearch: () => { store?.setVisitorFilters?.({ search: "", page: 1 }); store?.fetchVisitors?.({ search: "", page: 1 }); },
      onClearFilters: () => { store?.setVisitorFilters?.({ source: "", page: 1 }); store?.fetchVisitors?.({ source: "", page: 1 }); },
      onClearDate: () => { store?.setVisitorFilters?.({ dateFrom: "", dateTo: "", page: 1 }); store?.fetchVisitors?.({ dateFrom: "", dateTo: "", page: 1 }); },
    });
    const isZero = reason === "zero";
    return (
      <EmptyState
        illustration={isZero ? "visitors" : "search"}
        title={isZero ? "No visitors yet" : "No visitors found"}
        description={isZero
          ? "Record your first visitor to start tracking attendance."
          : "We couldn't find any visitors matching your search or filters."}
        actionLabel={recovery?.actionLabel}
        onAction={recovery?.onAction}
        secondaryLabel={recovery?.secondaryLabel}
        onSecondary={recovery?.onSecondary}
      />
    );
  }

  return (
    <div>
      <div className="relative overflow-x-auto pb-24">
        <Table>
          <THead rowClassName="md:max-lg:text-sm">
              <Th sticky>Full Name</Th>
              <Th>Phone</Th>
              <Th>Location</Th>
              <Th>Invited By</Th>
              <Th>Source</Th>
              {!isSessionLog ? (
                <Th>Service</Th>
              ) : null}
              {showSessionColumn ? (
                <Th>First Visit</Th>
              ) : null}
              {!isSessionLog ? (
                <Th>Times Attended</Th>
              ) : null}
              <Th>Status</Th>
              {!isSessionLog ? (
                <Th>Latest Visit</Th>
              ) : null}
              <Th className="text-right">Actions</Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {rows.map((row, index) => {
              const sessions = Array.isArray(row?.attendance) ? row.attendance : [];
              // Sort client-side to guarantee the most recent session is first
              const sortedSessions = sessions.length > 0
                ? [...sessions].sort((a, b) => new Date(b.date) - new Date(a.date))
                : [];
              const lastSession = sortedSessions[0] || null;
              const firstSession = sortedSessions[sortedSessions.length - 1] || null;
              const attendanceCount = Number(row?.attendanceCount ?? sessions.length ?? 0);
              return (
              <tr key={String(row?._id ?? row?.id ?? `row-${index}`)} className="max-md:text-xs text-gray-700 text-sm">
                <Td className="text-gray-900" title={row?.fullName || "-"} sticky>
                  <span className="sm:hidden">{truncateMobileName(row?.fullName)}</span>
                  <span className="hidden sm:inline">{truncateDesktopName(row?.fullName)}</span>
                </Td>
                <Td className="text-gray-700">{row?.phoneNumber || "-"}</Td>
                <Td className="text-gray-700">{row?.location || "-"}</Td>
                <Td className="text-gray-700">{row?.invitedBy || "-"}</Td>
                <Td className="text-gray-700">{row?.source || "-"}</Td>
                {!isSessionLog ? (
                  <Td className="text-gray-700">{lastSession?.serviceType || "-"}</Td>
                ) : null}
                {showSessionColumn ? (
                  <Td className="text-gray-700">
                    {firstSession?.date ? formatSessionDate(firstSession.date) : "-"}
                  </Td>
                ) : null}
                {!isSessionLog ? (
                  <Td className="text-gray-700">{attendanceCount}</Td>
                ) : null}
                <Td className="text-gray-700">
                  <StatusChip value={row?.status} />
                </Td>
                {!isSessionLog ? (
                  <Td>{formatSessionDate(lastSession?.date || row?.createdAt)}</Td>
                ) : null}
                <Td>
                  <TableKebabMenu forceKebab items={[
                    canView && { label: "View", onClick: () => openDetails(row) },
                    { label: "Schedule Follow-Up", onClick: () => guarded(() => setFuVisitor(row), "visitors", "update") },
                    {
                      label: row?.status === "converted" ? "Converted" : "Convert",
                      onClick: () => guarded(() => { if (row?.status === "converted") return; openConvert(row); }, "visitors", "convert"),
                      disabled: row?.status === "converted",
                    },
                    { label: "Edit", onClick: () => guarded(() => { const id = row?._id ?? row?.id; if (!id) return; onEdit?.(row); }, "visitors", "update") },
                    row?.canDelete !== false && { label: "Delete", onClick: () => guarded(() => { const id = row?._id ?? row?.id; if (!id) return; openConfirmDelete(id); }, "visitors", "delete"), danger: true }
                  ]} />
                </Td>
              </tr>
            );})}
          </TBody>
        </Table>
      </div>

      <Pagination
        pagination={pg}
        rowsCount={rows.length}
        limit={limit ?? store?.visitorFilters?.limit}
        onLimitChange={handleLimitChange}
        onPageChange={handlePageChange}
        itemName="visitors"
        filtered={Boolean(
          String(store?.visitorFilters?.search || "").trim() ||
            store?.visitorFilters?.source ||
            store?.visitorFilters?.attendance ||
            store?.visitorFilters?.dateFrom ||
            store?.visitorFilters?.dateTo
        )}
      />

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="border-b border-gray-200 px-4 md:px-5 lg:px-6 py-4">
              <div className="font-semibold text-gray-900 text-sm">Delete Visitor</div>
            </div>
            <div className="px-4 md:px-5 lg:px-6 py-4 text-gray-700 text-sm">Are you sure you want to delete this record?</div>
            <div className="flex items-center justify-end gap-3 px-4 md:px-5 lg:px-6 py-4">
              <Button variant="secondary"
                type="button"
                onClick={closeConfirmDelete}
              >
                Cancel
              </Button>
              <Button variant="danger"
                type="button"
                onClick={confirmDelete}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {convertOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="border-b border-gray-200 px-4 md:px-5 lg:px-6 py-4">
              <div className="font-semibold text-gray-900 text-sm">Convert Visitor</div>
            </div>
            <div className="px-4 md:px-5 lg:px-6 py-4 text-gray-700 text-sm">Do you want to convert this visitor to a member?</div>
            <div className="flex items-center justify-end gap-3 px-4 md:px-5 lg:px-6 py-4">
              <Button variant="secondary"
                type="button"
                onClick={closeConvert}
              >
                No
              </Button>
              <Button variant="primary"
                type="button"
                onClick={confirmConvert}
              >
                Yes
              </Button>
            </div>
          </div>
        </div>
      )}

      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-200 py-4 md:py-5 lg:py-6 px-4 md:px-6 bg-white">
              <div>
                <div className="font-semibold text-gray-900 text-lg">{detailsVisitor?.fullName || "Visitor Details"}</div>
                <div className="mt-2">
                  <StatusChip value={detailsVisitor?.status} />
                </div>
              </div>

              <button
                type="button"
                onClick={closeDetails}
                className="h-11 w-11 inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 md:h-12 md:w-12"
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 md:py-5 lg:py-6 px-4 md:px-6">
              {detailsLoading ? (
                <div className="animate-pulse space-y-4">
                  <div className="rounded-lg border border-gray-200 px-5 py-4">
                    <div className="grid grid-cols-3 gap-x-6 gap-y-5">
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i}>
                          <div className="h-2.5 w-16 rounded bg-gray-200 mb-2" />
                          <div className="h-4 w-28 rounded bg-gray-200" />
                        </div>
                      ))}
                      <div className="col-span-3">
                        <div className="h-2.5 w-12 rounded bg-gray-200 mb-2" />
                        <div className="h-10 w-full rounded bg-gray-200" />
                      </div>
                    </div>
                  </div>
                </div>
              ) : detailsError ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700 text-sm">{detailsError}</div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-lg border border-gray-200 px-5 py-4">
                    <div className="grid grid-cols-3 gap-x-6 gap-y-5">
                      <div>
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Phone</div>
                        <div className="text-sm text-gray-900">{detailsVisitor?.phoneNumber || "-"}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Email</div>
                        <div className="text-sm text-gray-900 break-all">{detailsVisitor?.email || "-"}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Location</div>
                        <div className="text-sm text-gray-900">{detailsVisitor?.location || "-"}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Times Attended</div>
                        <div className="text-sm text-gray-900">{Number(detailsVisitor?.attendanceCount ?? (Array.isArray(detailsVisitor?.attendance) ? detailsVisitor.attendance.length : 0))}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Invited By</div>
                        <div className="text-sm text-gray-900">{detailsVisitor?.invitedBy || "-"}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Source</div>
                        <div className="text-sm text-gray-900">{detailsVisitor?.source || "-"}</div>
                      </div>
                      <div className="col-span-3">
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Note</div>
                        <div className="text-sm text-gray-900 whitespace-pre-wrap">{detailsVisitor?.note || "-"}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1 border-b border-gray-200 -mx-1 px-1">
                    {[
                      { key: "attendance", label: "Attendance" },
                      { key: "followups", label: "Follow-Ups" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setDetailsTab(t.key)}
                        className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${
                          detailsTab === t.key
                            ? "border-blue-600 text-blue-700"
                            : "border-transparent text-gray-500 hover:text-gray-700"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {detailsTab === "attendance" ? (
                  <div className="rounded-lg border border-gray-200 px-4 py-3">
                    <div className="flex items-center justify-end mb-2">
                      <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700 text-xs">
                        {Number(detailsVisitor?.attendanceCount ?? (Array.isArray(detailsVisitor?.attendance) ? detailsVisitor.attendance.length : 0))}{" "}
                        {Number(detailsVisitor?.attendanceCount ?? (Array.isArray(detailsVisitor?.attendance) ? detailsVisitor.attendance.length : 0)) === 1 ? "visit" : "visits"}
                      </span>
                    </div>
                    {Array.isArray(detailsVisitor?.attendance) && detailsVisitor.attendance.length > 0 ? (
                      <Table>
                          <THead rowClassName="border-b border-gray-100">
                              <Th className="pr-4">Date</Th>
                              <Th className="pr-4">Service</Th>
                              <Th>Speaker</Th>
          </THead>
                          <TBody className="divide-y divide-gray-100">
                            {detailsVisitor.attendance.map((s, i) => (
                              <Tr key={String(s?._id || i)}>
                                <Td className="py-2 pr-4">{formatDate(s?.date)}</Td>
                                <Td className="py-2 pr-4">{s?.serviceType || "-"}</Td>
                                <Td className="py-2">{s?.mainSpeaker || "-"}</Td>
                              </Tr>
                            ))}
                          </TBody>
                        </Table>
                    ) : (
                      <EmptyState
                        compact
                        illustration="attendance"
                        title="No attendance yet"
                        description="This visitor hasn't been recorded at any service session."
                      />
                    )}
                  </div>
                  ) : null}

                  {detailsTab === "followups" ? (
                    <VisitorFollowUps visitorId={detailsVisitor?._id} />
                  ) : null}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-gray-200 py-4 px-4 md:px-6 bg-white">
              <Button variant="secondary"
                type="button"
                onClick={closeDetails}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {fuVisitor ? (
        <VisitorFollowUpForm
          visitor={fuVisitor}
          onClose={() => setFuVisitor(null)}
          onSaved={() => {}}
        />
      ) : null}
    </div>
  );
}

export default VisitorTable;
