"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { adminApi } from "@/lib/api/admin-client";
import { audienceError } from "@/lib/api/errors";
import { adminQueryKeys } from "@/lib/api/admin-queries";
import {
  revenueByKind,
  revenueByMonth,
  saleDraftPayload,
  salesThisMonth,
  type PianoSale,
  type PianoSaleDraft,
  type RevenuePoint,
} from "@/lib/piano-sales";
import { announceSaved } from "@/lib/save-feedback";

const LEGACY_STORAGE_KEY = "etude.piano-sales.v1";

export type SalesSummary = {
  total: number;
  count: number;
  average: number;
  monthTotal: number;
  monthCount: number;
  delta: number | null;
  points: RevenuePoint[];
  kinds: ReturnType<typeof revenueByKind>;
};

function latestId(list: PianoSale[]) {
  return [...list].sort((a, b) => b.soldAt.localeCompare(a.soldAt))[0]?.id ?? null;
}

export function usePianoSales() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: adminQueryKeys.pianoSales,
    queryFn: () => adminApi.pianoSales(),
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      /* the old sample list is only a cache */
    }
  }, []);

  const rows = query.data?.sales ?? [];

  useEffect(() => {
    if (selectedId && rows.some((sale) => sale.id === selectedId)) return;
    setSelectedId(latestId(rows));
  }, [rows, selectedId]);

  const summary = useMemo<SalesSummary>(() => {
    const total = rows.reduce((sum, sale) => sum + sale.price, 0);
    const monthSales = salesThisMonth(rows);
    const points = revenueByMonth(rows);
    const previous = points.at(-2)?.revenue ?? 0;
    const current = points.at(-1)?.revenue ?? 0;
    return {
      total,
      count: rows.length,
      average: rows.length ? Math.round(total / rows.length) : 0,
      monthTotal: monthSales.reduce((sum, sale) => sum + sale.price, 0),
      monthCount: monthSales.length,
      delta:
        previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
      points,
      kinds: revenueByKind(rows),
    };
  }, [rows]);

  const selected = rows.find((sale) => sale.id === selectedId) ?? null;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.pianoSales });

  const create = useMutation({
    mutationFn: (draft: PianoSaleDraft) =>
      adminApi.createPianoSale(saleDraftPayload(draft)),
    onSuccess: async (sale) => {
      setSelectedId(sale.id);
      setActionError(null);
      await refresh();
      announceSaved("فروش پیانو ثبت شد.", { scroll: false });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deletePianoSale(id),
    onSuccess: async () => {
      setActionError(null);
      await refresh();
      announceSaved("فروش از فهرست حذف شد.", { scroll: false });
    },
    onError: (error) => {
      setActionError(audienceError(error, "حذف انجام نشد."));
    },
  });

  return {
    ready: query.isSuccess,
    error: query.isError
      ? audienceError(query.error, "فهرست فروش بارگذاری نشد.")
      : null,
    actionError,
    reload: () => query.refetch(),
    rows,
    selected,
    setSelectedId,
    summary,
    addSale: (draft: PianoSaleDraft) => create.mutateAsync(draft),
    removeSale: (id: string) => remove.mutate(id),
  };
}
