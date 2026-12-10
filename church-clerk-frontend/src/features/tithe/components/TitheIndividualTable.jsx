import { useContext, useState } from "react";
import PermissionContext from "../../permissions/permission.store.js";
import TitheContext from "../tithe.store.js";
import ChurchContext from "../../church/church.store.js";
import { formatMoney } from "../../../shared/utils/formatMoney.js";
import TableKebabMenu from "../../../shared/components/TableKebabMenu/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import EmptyState from "../../../shared/components/EmptyState/index.jsx";
import { resolveEmptyReason, buildRecoveryActions } from "../../../shared/utils/emptyState.js";
import { useDashboardNavigator } from "../../../shared/hooks/useDashboardNavigator.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import { useGuardedAction } from "../../../shared/context/SubscriptionLockContext.jsx";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function memberName(member) {
  if (!member) return "-";
  const first = member?.firstName || "";
  const last = member?.lastName || "";
  const full = `${first} ${last}`.trim();
  return full || "-";
}

function TitheIndividualTable({ onEdit, onCreate }) {
  const store = useContext(TitheContext);
  const churchStore = useContext(ChurchContext);
  const currency = String(churchStore?.activeChurch?.currency || "").trim().toUpperCase() || "GHS";
  const { toPage } = useDashboardNavigator();
  const guarded = useGuardedAction();


  const [viewRow, setViewRow] = useState(null);

  const rows = Array.isArray(store?.individuals) ? store.individuals : [];

  const clearSearch = () => store?.fetchIndividuals?.({ search: "", page: 1 });
  const clearDate = () => store?.fetchIndividuals?.({ dateFrom: "", dateTo: "", page: 1 });

  const onPageChange = (page) => {
    if (!page) return;
    store?.fetchIndividuals?.({ page });
  };

  const onLimitChange = (n) => {
    store?.fetchIndividuals?.({ limit: n, page: 1 });
  };

  if (store?.loading) {
    return (
      <div className="overflow-x-auto animate-pulse">
        <Table>
          <THead>
              <Th><div className="h-3 w-20 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-12 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-11 rounded bg-gray-200 md:w-12" /></Th>
              <Th><div className="h-3 w-20 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-24 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-12 rounded bg-gray-200" /></Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {[0, 1, 2, 3, 4].map((i) => (
              <Tr key={i}>
                <Td className="py-3">
                  <div className="h-4 w-24 rounded bg-gray-200" />
                </Td>
                <Td className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
                <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                <Td className="py-3"><div className="h-4 w-28 rounded bg-gray-200" /></Td>
                <Td className="py-3"><div className="h-4 w-12 rounded bg-gray-200" /></Td>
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

  if (!rows.length) {
    const filters = store?.individualFilters || {};
    const reason = resolveEmptyReason({
      search: filters.search,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    });

    const recovery = buildRecoveryActions(reason, {
      onClearSearch: clearSearch,
      onClearDate: clearDate,
    });

    const isZero = reason === "zero";
    const title = isZero ? "No tithe records yet" : "No tithe records found";
    const description = isZero
      ? "Record your first tithe to start tracking individual contributions."
      : "We couldn't find any tithe records matching your current search or date range.";

    const showAdd = isZero && onCreate;
    const actionLabel = showAdd ? "Record Tithe" : recovery?.actionLabel;
    const onAction = showAdd ? () => guarded(onCreate, "tithe", "create") : recovery?.onAction;
    const secondaryLabel = showAdd ? null : recovery?.secondaryLabel;
    const onSecondary = showAdd ? null : recovery?.onSecondary;

    return (
      <EmptyState
        illustration={isZero ? "tithe" : "search"}
        title={title}
        description={description}
        actionLabel={actionLabel}
        onAction={onAction}
        secondaryLabel={secondaryLabel}
        onSecondary={onSecondary}
      />
    );
  }

  return (
    <div>
      <Table>
          <THead rowClassName="md:max-lg:text-sm">
              <Th sticky>Member Name</Th>
              <Th>Amount</Th>
              <Th>Date Received</Th>
              <Th>Payment Method</Th>
              <Th>Ref ID</Th>
              <Th className="text-right">Actions</Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {rows.map((row, index) => (
              <tr
                key={row?._id ?? `row-${index}`}
                onClick={() => {
                  if (!row?._id) return;
                  const memberId = row?.member?._id || row?.member;
                  if (memberId) toPage("member-details", { id: memberId }, { state: { from: "tithe" } });
                }}
                className="max-md:text-xs text-gray-700 text-sm cursor-pointer hover:bg-blue-50/40 transition-colors"
              >
                <Td className="bg-inherit py-3" title={memberName(row?.member)} sticky>
                  <div className="font-semibold text-gray-900">
                    <span className="sm:hidden">{truncateMobileName(memberName(row?.member))}</span>
                    <span className="hidden sm:inline">{truncateDesktopName(memberName(row?.member))}</span>
                  </div>
                </Td>
                <Td className="py-3 text-blue-700">{formatMoney(row?.amount || 0, currency)}</Td>
                <Td className="py-3">{formatDate(row?.date)}</Td>
                <Td className="py-3">
                  <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 font-semibold text-gray-700 text-xs">
                    {row?.paymentMethod || "-"}
                  </span>
                </Td>
                <Td className="py-3">
                  {row?.referenceId ? (
                    <span className="font-mono text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded px-2 py-0.5">{row.referenceId}</span>
                  ) : <span className="text-gray-300 text-xs">—</span>}
                </Td>
                <Td onClick={(e) => e.stopPropagation()}>
                  <TableKebabMenu items={[
                    { label: "View", onClick: () => setViewRow(row) },
                    {
                      label: "Edit",
                      onClick: () => guarded(() => { if (!row?._id) return; onEdit?.(row); }, "tithe", "update")
                    }
                  ]} />
                </Td>
              </tr>
            ))}
          </TBody>
        </Table>

      <Pagination
        pagination={store?.individualPagination}
        rowsCount={rows.length}
        limit={store?.individualFilters?.limit}
        onLimitChange={onLimitChange}
        onPageChange={onPageChange}
        itemName="records"
        filtered={Boolean(
          String(store?.individualFilters?.search || "").trim() ||
            store?.individualFilters?.dateFrom ||
            store?.individualFilters?.dateTo
        )}
      />

      {viewRow ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 overflow-y-auto" onClick={() => setViewRow(null)}>
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <div className="font-semibold text-gray-900 text-sm">{memberName(viewRow?.member)}</div>
                <div className="mt-0.5 font-mono text-xs text-gray-500">{viewRow?.referenceId || ""}</div>
              </div>
              <button type="button" onClick={() => setViewRow(null)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50" aria-label="Close">
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
            <div className="px-5 py-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="font-semibold text-gray-500 text-xs">Amount</div>
                  <div className="mt-0.5 text-blue-700 font-semibold">{formatMoney(viewRow?.amount || 0, currency)}</div>
                </div>
                <div>
                  <div className="font-semibold text-gray-500 text-xs">Date Received</div>
                  <div className="mt-0.5 text-gray-800">{formatDate(viewRow?.date)}</div>
                </div>
                <div>
                  <div className="font-semibold text-gray-500 text-xs">Payment Method</div>
                  <div className="mt-0.5 text-gray-800">{viewRow?.paymentMethod || "—"}</div>
                </div>
                <div>
                  <div className="font-semibold text-gray-500 text-xs">Date Recorded</div>
                  <div className="mt-0.5 text-gray-800">{formatDate(viewRow?.createdAt)}</div>
                </div>
                <div>
                  <div className="font-semibold text-gray-500 text-xs">Recorded By</div>
                  <div className="mt-0.5 text-gray-800">{viewRow?.createdBy?.fullName || "—"}</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-gray-500 text-xs">Note</div>
                <div className="mt-0.5 text-gray-800 whitespace-pre-wrap">{viewRow?.note || "—"}</div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
}

export default TitheIndividualTable;
