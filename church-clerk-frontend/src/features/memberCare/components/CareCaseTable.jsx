import { useContext, useState } from "react";

import { showError } from "../../../shared/utils/toast.js";
import MemberCareContext from "../memberCare.store.js";
import TableKebabMenu from "../../../shared/components/TableKebabMenu/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import EmptyState from "../../../shared/components/EmptyState/index.jsx";
import { resolveEmptyReason, buildRecoveryActions } from "../../../shared/utils/emptyState.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import { useGuardedAction } from "../../../shared/context/SubscriptionLockContext.jsx";
import Chip from "./Chip.jsx";
import { formatDate, labelFor, memberName, CASE_CATEGORIES, CASE_STATUSES } from "../constants.js";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

function CareCaseTable({ onView, onEdit, onLogVisit, onFollowUp, onCreate, onDeleted }) {
  const store = useContext(MemberCareContext);
  const guarded = useGuardedAction();


  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const clearSearch = () => {
    store?.setCaseFilters?.({ search: "", page: 1 });
    store?.fetchCases?.({ search: "", page: 1 });
  };
  const clearFilters = () => {
    store?.setCaseFilters?.({ status: "", category: "", priority: "", page: 1 });
    store?.fetchCases?.({ status: "", category: "", priority: "", page: 1 });
  };
  const clearDate = () => {
    store?.setCaseFilters?.({ dateFrom: "", dateTo: "", page: 1 });
    store?.fetchCases?.({ dateFrom: "", dateTo: "", page: 1 });
  };

  const onPageChange = (page) => page && store?.fetchCases?.({ page });
  const onLimitChange = (n) => store?.fetchCases?.({ limit: n, page: 1 });

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await store?.deleteCase?.(deleteTarget._id);
      setDeleteTarget(null);
      onDeleted?.();
    } catch (e) {
      showError(e?.response?.data?.message || "Care case could not be deleted");
    } finally {
      setDeleting(false);
    }
  };

  if (store?.loading) {
    return (
      <div className="overflow-x-auto animate-pulse">
        <Table>
          <THead>
              {[16, 24, 14, 12, 14, 16, 12].map((w, i) => (
                <Th key={i}><div className="h-3 rounded bg-gray-200" style={{ width: `${w * 4}px` }} /></Th>
              ))}
          </THead>
          <TBody className="divide-y divide-gray-200">
            {[0, 1, 2, 3, 4].map((i) => (
              <Tr key={i}>
                {[20, 24, 14, 12, 14, 16, 12].map((w, j) => (
                  <Td key={j} className="py-3"><div className="h-4 rounded bg-gray-200" style={{ width: `${w * 4}px` }} /></Td>
                ))}
              </Tr>
            ))}
          </TBody>
        </Table>
      </div>
    );
  }

  if (store?.error) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700 text-sm">{store.error}</div>
      </div>
    );
  }

  const rows = Array.isArray(store?.cases) ? store.cases : [];

  if (!rows.length) {
    const filters = store?.caseFilters || {};
    const reason = resolveEmptyReason({
      search: filters.search,
      filters,
      filterDefaults: { status: "", category: "", priority: "" },
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    });
    const recovery = buildRecoveryActions(reason, {
      onClearSearch: clearSearch,
      onClearFilters: clearFilters,
      onClearDate: clearDate,
    });
    const isZero = reason === "zero";
    const showAdd = isZero && onCreate;

    return (
      <EmptyState
        illustration={isZero ? "memberCare" : "search"}
        title={isZero ? "No care cases yet" : "No care cases found"}
        description={isZero
          ? "Open your first care case to start tracking pastoral care for members."
          : "We couldn't find any care cases matching your current search or filters."}
        actionLabel={showAdd ? "New Care Case" : recovery?.actionLabel}
        onAction={showAdd ? () => guarded(onCreate, "memberCare", "create") : recovery?.onAction}
        secondaryLabel={showAdd ? null : recovery?.secondaryLabel}
        onSecondary={showAdd ? null : recovery?.onSecondary}
      />
    );
  }

  return (
    <div>
      <Table>
          <THead rowClassName="md:max-lg:text-sm">
              <Th sticky>Member</Th>
              <Th>Case</Th>
              <Th>Category</Th>
              <Th>Priority</Th>
              <Th>Status</Th>
              <Th>Next Follow-up</Th>
              <Th className="text-right">Actions</Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {rows.map((row, index) => {
              const name = memberName(row?.member);
              return (
                <tr key={row?._id ?? `row-${index}`} className="max-md:text-xs text-gray-700 text-sm">
                  <Td className="text-gray-900" title={name} sticky>
                    <span className="sm:hidden">{truncateMobileName(name)}</span>
                    <span className="hidden sm:inline">{truncateDesktopName(name)}</span>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div>
                        <div className="font-medium text-gray-900">{row?.title || "—"}</div>
                        <div className="font-mono text-2xs text-gray-400">{row?.referenceId || ""}</div>
                      </div>
                      {row?.confidential ? (
                        <span title="Confidential — visible to church admin only" className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-100">
                          <svg viewBox="0 0 24 24" fill="none" className="h-2.5 w-2.5 text-amber-600">
                            <path d="M7 11V7a5 5 0 0110 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
                          </svg>
                        </span>
                      ) : null}
                    </div>
                  </Td>
                  <Td className="text-gray-600">{labelFor(CASE_CATEGORIES, row?.category)}</Td>
                  <Td><Chip value={row?.priority} /></Td>
                  <Td><Chip value={row?.status} label={labelFor(CASE_STATUSES, row?.status)} /></Td>
                  <Td>{formatDate(row?.nextFollowUpDate) || <span className="text-gray-300 text-xs">—</span>}</Td>
                  <Td>
                    <TableKebabMenu items={[
                      { label: "View", onClick: () => onView?.(row) },
                      { label: "Log Visit", onClick: () => guarded(() => onLogVisit?.(row), "memberCare", "update") },
                      { label: "Follow Up", onClick: () => guarded(() => onFollowUp?.(row), "memberCare", "create") },
                      { label: "Edit", onClick: () => guarded(() => onEdit?.(row), "memberCare", "update") },
                      row?.canDelete && { label: "Delete", danger: true, onClick: () => guarded(() => setDeleteTarget(row), "memberCare", "delete") },
                    ]} />
                  </Td>
                </tr>
              );
            })}
          </TBody>
        </Table>

      <Pagination
        pagination={store?.casePagination}
        rowsCount={rows.length}
        limit={store?.caseFilters?.limit}
        onLimitChange={onLimitChange}
        onPageChange={onPageChange}
        itemName="cases"
        filtered={Boolean(
          String(store?.caseFilters?.search || "").trim() ||
            store?.caseFilters?.status ||
            store?.caseFilters?.category ||
            store?.caseFilters?.priority ||
            store?.caseFilters?.dateFrom ||
            store?.caseFilters?.dateTo
        )}
      />

      {deleteTarget ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6">
            <div className="font-semibold text-gray-900 text-sm mb-2">Delete "{deleteTarget.title}"?</div>
            <p className="text-xs text-gray-400 mb-5">This will permanently remove the care case.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 h-10 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50">Cancel</button>
              <button onClick={handleDeleteConfirm} disabled={deleting} className="flex-1 h-10 rounded-lg bg-red-600 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">{deleting ? "Deleting…" : "Delete"}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default CareCaseTable;
