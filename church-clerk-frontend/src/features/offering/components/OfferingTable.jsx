import { useContext, useState } from "react";
import PermissionContext from "../../permissions/permission.store.js";
import OfferingContext from "../offering.store.js";
import ChurchContext from "../../church/church.store.js";
import { formatMoney } from "../../../shared/utils/formatMoney.js";
import TableKebabMenu from "../../../shared/components/TableKebabMenu/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import EmptyState from "../../../shared/components/EmptyState/index.jsx";
import { resolveEmptyReason, buildRecoveryActions } from "../../../shared/utils/emptyState.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import { useGuardedAction } from "../../../shared/context/SubscriptionLockContext.jsx";
import { Table, THead, Th, TBody, Tr, Td } from "../../../shared/components/Table";

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function OfferingTable({ onEdit, onCreate }) {
  const store = useContext(OfferingContext);
  const churchStore = useContext(ChurchContext);
  const currency = String(churchStore?.activeChurch?.currency || "").trim().toUpperCase() || "GHS";
  const guarded = useGuardedAction();

  const [viewOpen, setViewOpen] = useState(false);
  const [viewRow, setViewRow] = useState(null);


  const clearFilters = () => {
    store?.setFilters?.({ serviceType: "", recordedBy: "", page: 1 });
    store?.fetchOfferings?.({ serviceType: "", recordedBy: "", page: 1 });
  };
  const clearDate = () => {
    store?.setFilters?.({ dateFrom: "", dateTo: "", page: 1 });
    store?.fetchOfferings?.({ dateFrom: "", dateTo: "", page: 1 });
  };

  const onPageChange = (page) => {
    if (!page) return;
    store?.fetchOfferings({ page });
  };

  const onLimitChange = (n) => {
    store?.fetchOfferings({ limit: n, page: 1 });
  };

  if (store?.loading) {
    return (
      <div className="overflow-x-auto animate-pulse">
        <Table>
          <THead>
              <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-12 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-11 rounded bg-gray-200 md:w-12" /></Th>
              <Th><div className="h-3 w-24 rounded bg-gray-200" /></Th>
              <Th><div className="h-3 w-12 rounded bg-gray-200" /></Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {[0, 1, 2, 3, 4].map((i) => (
              <Tr key={i}>
                <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                <Td className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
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

  const rows = Array.isArray(store?.offerings) ? store.offerings : [];

  if (!rows.length) {
    const filters = store?.filters || {};
    const reason = resolveEmptyReason({
      filters,
      filterDefaults: { serviceType: "", recordedBy: "" },
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    });

    const recovery = buildRecoveryActions(reason, {
      onClearFilters: clearFilters,
      onClearDate: clearDate,
    });

    const isZero = reason === "zero";
    const title = isZero ? "No offerings yet" : "No offerings found";
    const description = isZero
      ? "Record your first offering to start tracking church contributions."
      : "We couldn't find any offerings matching your current filters or date range.";

    const showAdd = isZero && onCreate;
    const actionLabel = showAdd ? "Add Offering" : recovery?.actionLabel;
    const onAction = showAdd ? () => guarded(onCreate, "offerings", "create") : recovery?.onAction;
    const secondaryLabel = showAdd ? null : recovery?.secondaryLabel;
    const onSecondary = showAdd ? null : recovery?.onSecondary;

    return (
      <EmptyState
        illustration={isZero ? "offering" : "search"}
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
              <Th sticky>Service Type</Th>
              <Th>Offering Type</Th>
              <Th>Amount</Th>
              <Th>Date Collected</Th>
              <Th>Recorded By</Th>
              <Th>Ref ID</Th>
              <Th className="text-right">Actions</Th>
          </THead>
          <TBody className="divide-y divide-gray-200">
            {rows.map((offering, index) => (
              <tr key={offering?._id ?? `row-${index}`} className="max-md:text-xs text-gray-700 text-sm">
                <Td className="text-gray-900" title={offering?.serviceType || "-"} sticky><span className="sm:hidden">{truncateMobileName(offering?.serviceType || "-")}</span><span className="hidden sm:inline">{truncateDesktopName(offering?.serviceType || "-")}</span></Td>
                <Td className="text-gray-700" title={offering?.offeringType || "-"}><span className="sm:hidden">{truncateMobileName(offering?.offeringType || "-")}</span><span className="hidden sm:inline">{truncateDesktopName(offering?.offeringType || "-")}</span></Td>
                <Td className="text-blue-700">{formatMoney(offering?.amount || 0, currency)}</Td>
                <Td>{formatDate(offering?.serviceDate)}</Td>
                <Td className="text-gray-600" title={offering?.createdBy?.fullName || "-"}><span className="sm:hidden">{truncateMobileName(offering?.createdBy?.fullName || "-")}</span><span className="hidden sm:inline">{truncateDesktopName(offering?.createdBy?.fullName || "-")}</span></Td>
                <Td>
                  {offering?.referenceId ? (
                    <span className="font-mono text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded px-2 py-0.5">{offering.referenceId}</span>
                  ) : <span className="text-gray-300 text-xs">—</span>}
                </Td>
                <Td>
                  <TableKebabMenu items={[
                    { label: "View", onClick: () => { setViewRow(offering); setViewOpen(true); } },
                    { label: "Edit", onClick: () => guarded(() => { if (!offering?._id) return; onEdit?.(offering); }, "offerings", "update") }
                  ]} />
                </Td>
              </tr>
            ))}
          </TBody>
        </Table>

      <Pagination
        pagination={store?.pagination}
        rowsCount={rows.length}
        limit={store?.filters?.limit}
        onLimitChange={onLimitChange}
        onPageChange={onPageChange}
        itemName="offerings"
        filtered={Boolean(
          store?.filters?.serviceType ||
            store?.filters?.recordedBy ||
            store?.filters?.dateFrom ||
            store?.filters?.dateTo
        )}
      />

      {viewOpen && viewRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-4 md:px-6 py-4">
              <div className="font-semibold text-gray-900 text-sm">{viewRow?.referenceId || "Offering Details"}</div>
              <button type="button" onClick={() => setViewOpen(false)} className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
            <div className="p-4 md:p-6 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><div className="font-semibold text-gray-500 text-xs">Service Type</div><div className="mt-1 text-gray-900">{viewRow?.serviceType || "-"}</div></div>
                <div><div className="font-semibold text-gray-500 text-xs">Offering Type</div><div className="mt-1 text-gray-900">{viewRow?.offeringType || "-"}</div></div>
                <div><div className="font-semibold text-gray-500 text-xs">Amount</div><div className="mt-1 text-blue-700 font-semibold">{formatMoney(viewRow?.amount || 0, currency)}</div></div>
                <div><div className="font-semibold text-gray-500 text-xs">Date Collected</div><div className="mt-1 text-gray-900">{formatDate(viewRow?.serviceDate)}</div></div>
                <div><div className="font-semibold text-gray-500 text-xs">Date Recorded</div><div className="mt-1 text-gray-900">{formatDate(viewRow?.createdAt)}</div></div>
                <div><div className="font-semibold text-gray-500 text-xs">Recorded By</div><div className="mt-1 text-gray-900">{viewRow?.createdBy?.fullName || "-"}</div></div>
              </div>
              <div><div className="font-semibold text-gray-500 text-xs">Note</div><div className="mt-1 text-gray-700 whitespace-pre-wrap">{viewRow?.note || "-"}</div></div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default OfferingTable;
