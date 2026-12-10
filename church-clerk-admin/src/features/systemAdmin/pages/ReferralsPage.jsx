import { useCallback, useEffect, useState } from "react";

import { getSystemReferralHistory, getSystemReferralSummary } from "../services/systemAdmin.api.js";
import { truncateMobileName, truncateDesktopName } from "../../../shared/utils/truncateTableText.js";
import KpiGrid from "../../../shared/components/KpiGrid/index.jsx";
import KpiCard from "../../../shared/components/KpiCard/index.jsx";
import FilterBar from "../../../shared/components/FilterBar/index.jsx";
import Pagination from "../../../shared/components/Pagination/index.jsx";
import MobileFilterBar from "../../../shared/components/MobileFilterBar/index.jsx";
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

function ReferralsPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);

  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const load = useCallback(
    async ({ nextPage } = {}) => {
      const actualPage = nextPage ?? page;
      setLoading(true);
      setError("");
      try {
        const [sumRes, histRes] = await Promise.all([
          getSystemReferralSummary(),
          getSystemReferralHistory({
            page: actualPage,
            limit,
            status: status || undefined,
            search: search || undefined
          })
        ]);

        setSummary(sumRes?.data?.data || null);
        setRows(Array.isArray(histRes?.data?.data) ? histRes.data.data : []);
        setPagination(histRes?.data?.pagination || null);
        setPage(actualPage);
      } catch (e) {
        setSummary(null);
        setRows([]);
        setPagination(null);
        setError(e?.response?.data?.message || e?.message || "Failed to load referrals");
      } finally {
        setLoading(false);
      }
    },
    [limit, page, search, status]
  );

  useEffect(() => {
    load({ nextPage: 1 });
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      load({ nextPage: 1 });
    }, 300);
    return () => clearTimeout(t);
  }, [search, status, load]);

  const safe = (v) => Number(v === undefined || v === null ? 0 : v) || 0;
  const s = summary || {};

  const statusSelects = [
    {
      key: "status",
      value: status,
      onChange: (v) => setStatus(v),
      options: [
        { label: "pending", value: "pending" },
        { label: "rewarded", value: "rewarded" }
      ],
      placeholder: "All statuses"
    }
  ];

  const mobileFilters = [
    {
      key: "status",
      label: "Status",
      value: status,
      defaultValue: "",
      options: [
        { label: "All statuses", value: "" },
        { label: "pending", value: "pending" },
        { label: "rewarded", value: "rewarded" }
      ]
    }
  ];

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <div className="text-2xl font-semibold text-gray-900">Referrals</div>
        <div className="mt-1 text-sm text-gray-600">Track referral codes and referral history across the platform.</div>
      </div>

      <KpiGrid className="gap-4 lg:grid-cols-4">
        <KpiCard
          title="Total Referrals"
          value={safe(s.totalReferrals).toLocaleString()}
          iconBg="bg-blue-50"
          iconColor="text-blue-500"
          icon={
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M17 8C17 10.76 14.76 13 12 13C9.24 13 7 10.76 7 8C7 5.24 9.24 3 12 3C14.76 3 17 5.24 17 8Z" stroke="currentColor" strokeWidth="1.8" />
              <path d="M3 21C3 17.13 7.03 14 12 14C14.5 14 16.77 14.84 18.46 16.22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M19 16L22 19M22 16L19 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          }
        />
        <KpiCard
          title="Pending"
          value={safe(s.pendingReferrals).toLocaleString()}
          iconBg="bg-amber-50"
          iconColor="text-amber-500"
          icon={
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
              <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
        />
        <KpiCard
          title="Rewarded"
          value={safe(s.rewardedReferrals).toLocaleString()}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-500"
          icon={
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6L12 2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          }
        />
        <KpiCard
          title="Referral Codes"
          value={safe(s.totalCodes).toLocaleString()}
          iconBg="bg-purple-50"
          iconColor="text-purple-500"
          icon={
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="3" y="6" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="1.8" />
              <path d="M8 11h8M8 14h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M7 3v3M17 3v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          }
        />
      </KpiGrid>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4 md:p-6 lg:p-8">
          <div>
            <div className="font-semibold text-gray-900 text-sm">Referral History</div>
            <div className="text-gray-500 text-xs">All referral records across the platform</div>
          </div>

          <div className="flex flex-col gap-3">
            <FilterBar
              searchValue={search}
              onSearchChange={(v) => setSearch(v)}
              searchPlaceholder="Search referred email..."
              searchWidth="md:w-[320px]"
              selects={statusSelects}
            >
              <div className="text-xs text-gray-500">
                {pagination?.total !== undefined ? `Total: ${pagination.total}` : ""}
              </div>
            </FilterBar>
            <MobileFilterBar
              searchValue={search}
              onSearchChange={(v) => setSearch(v)}
              searchPlaceholder="Search referred email..."
              filters={mobileFilters}
              onApply={(pending) => setStatus(pending?.status || "")}
              resultCount={pagination?.total ?? null}
            />
          </div>
        </div>

        {error ? <div className="px-4 md:px-6 lg:px-8 pt-4 text-sm text-red-600">{error}</div> : null}

        {loading ? (
          <Table>
              <THead rowClassName="md:max-lg:text-sm">
                  <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
                  <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
                  <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
                  <Th><div className="h-3 w-12 rounded bg-gray-200" /></Th>
                  <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
                  <Th><div className="h-3 w-16 rounded bg-gray-200" /></Th>
          </THead>
              <TBody className="divide-y divide-gray-200">
                {[0, 1, 2, 3].map((i) => (
                  <Tr key={i} className="animate-pulse">
                    <Td className="py-3"><div className="h-4 w-24 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-16 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-5 w-16 rounded-full bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-20 rounded bg-gray-200" /></Td>
                    <Td className="py-3"><div className="h-4 w-12 rounded bg-gray-200" /></Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
        ) : rows.length === 0 ? (
          <EmptyState
            compact
            illustration="referrals"
            title="No referrals found"
            description="There are no referral records matching your filters."
          />
        ) : (
          <Table>
              <THead rowClassName="md:max-lg:text-sm">
                  <Th sticky>Referred church</Th>
                  <Th>Referred email</Th>
                  <Th>Referrer church</Th>
                  <Th>Status</Th>
                  <Th>Referred at</Th>
                  <Th>Subscribed at</Th>
          </THead>
              <TBody className="divide-y divide-gray-200">
                {rows.map((r) => (
                  <Tr key={r?._id}>
                    <Td className="text-gray-900" title={r?.referredChurch?.name || ""} sticky>
                      <span className="sm:hidden">{truncateMobileName(r?.referredChurch?.name)}</span>
                      <span className="hidden sm:inline">{truncateDesktopName(r?.referredChurch?.name)}</span>
                    </Td>
                    <Td className="text-gray-700" title={r?.referredChurchEmail || r?.referredChurch?.email || ""}>
                      <span className="sm:hidden">{truncateMobileName(r?.referredChurchEmail || r?.referredChurch?.email)}</span>
                      <span className="hidden sm:inline">{truncateDesktopName(r?.referredChurchEmail || r?.referredChurch?.email)}</span>
                    </Td>
                    <Td className="text-gray-700" title={r?.referrerChurch?.name || ""}>
                      <span className="sm:hidden">{truncateMobileName(r?.referrerChurch?.name)}</span>
                      <span className="hidden sm:inline">{truncateDesktopName(r?.referrerChurch?.name)}</span>
                    </Td>
                    <Td className="text-gray-700">
                      {r?.rewardStatus ? <StatusChip value={r.rewardStatus} /> : "—"}
                    </Td>
                    <Td className="text-gray-700">{fmtDateTime(r?.referredAt)}</Td>
                    <Td className="text-gray-700">{fmtDateTime(r?.subscribedAt)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
        )}

        <Pagination
          pagination={pagination}
          rowsCount={rows.length}
          limit={limit}
          onLimitChange={(n) => { setLimit(n); }}
          onPageChange={(p) => load({ nextPage: p })}
          itemName="referrals"
          filtered={Boolean(status || String(search || "").trim())}
          disabled={loading}
        />
      </div>
    </div>
  );
}

export default ReferralsPage;
