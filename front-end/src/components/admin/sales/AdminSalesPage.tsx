"use client";

import { useMemo, useState } from "react";

import { SaleComposer } from "@/components/admin/sales/SaleComposer";
import { SalesKindMix } from "@/components/admin/sales/SalesKindMix";
import { SalesLedger } from "@/components/admin/sales/SalesLedger";
import { SalesOverview } from "@/components/admin/sales/SalesOverview";
import { SalesRevenueChart } from "@/components/admin/sales/SalesRevenueChart";
import { usePianoSales } from "@/components/admin/sales/use-piano-sales";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { saleMatchesQuery } from "@/lib/piano-sales";

export function AdminSalesPage() {
  const { m } = useI18n();
  const sales = usePianoSales();
  const [query, setQuery] = useState("");
  const [composer, setComposer] = useState(false);

  const visible = useMemo(() => {
    return [...sales.rows]
      .filter((sale) => saleMatchesQuery(sale, query))
      .sort((a, b) => b.soldAt.localeCompare(a.soldAt));
  }, [sales.rows, query]);

  if (sales.error) {
    return (
      <div className="rounded-[28px] bg-white px-6 py-16 text-center shadow-soft ring-1 ring-slate-200/80">
        <p className="text-sm text-slate-500">{sales.error}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-5 rounded-full"
          onClick={() => void sales.reload()}
        >
          {m.action.retry}
        </Button>
      </div>
    );
  }

  if (!sales.ready) return <SalesSkeleton />;

  return (
    <div className="space-y-6">
      <SalesOverview
        summary={sales.summary}
        onCreate={() => setComposer(true)}
      />

      <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.72fr)]">
        <SalesRevenueChart
          points={sales.summary.points}
          delta={sales.summary.delta}
          empty={sales.summary.total === 0}
        />
        <SalesKindMix
          kinds={sales.summary.kinds}
          total={sales.summary.total}
        />
      </div>

      <SalesLedger
        sales={visible}
        selected={sales.selected}
        query={query}
        onQuery={setQuery}
        onSelect={sales.setSelectedId}
        onDelete={sales.removeSale}
        onCreate={() => setComposer(true)}
      />

      {sales.actionError ? (
        <p className="text-sm text-rose-600">{sales.actionError}</p>
      ) : null}

      {composer ? (
        <SaleComposer
          onClose={() => setComposer(false)}
          onCreate={async (draft) => {
            await sales.addSale(draft);
            setComposer(false);
          }}
        />
      ) : null}
    </div>
  );
}

function SalesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-72 rounded-[28px]" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.72fr)]">
        <Skeleton className="h-80 rounded-[28px]" />
        <Skeleton className="h-80 rounded-[28px]" />
      </div>
      <Skeleton className="h-96 rounded-[28px]" />
    </div>
  );
}
