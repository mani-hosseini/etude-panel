"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useI18n } from "@/i18n/I18nProvider";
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
  const { tx, locale } = useI18n();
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

  const rows = useMemo(() => query.data?.sales ?? [], [query.data?.sales]);
  const resolvedSelectedId =
    selectedId && rows.some((sale) => sale.id === selectedId)
      ? selectedId
      : latestId(rows);

  const summary = useMemo<SalesSummary>(() => {
    const total = rows.reduce((sum, sale) => sum + sale.price, 0);
    const monthSales = salesThisMonth(rows);
    const points = revenueByMonth(rows, 12, locale);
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
      kinds: revenueByKind(rows, locale),
    };
  }, [rows, locale]);

  const selected = rows.find((sale) => sale.id === resolvedSelectedId) ?? null;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.pianoSales });

  const create = useMutation({
    mutationFn: (draft: PianoSaleDraft) =>
      adminApi.createPianoSale(saleDraftPayload(draft)),
    onSuccess: async (sale) => {
      setSelectedId(sale.id);
      setActionError(null);
      await refresh();
      announceSaved(tx("فروش پیانو ثبت شد.", "Piano sale saved."), { scroll: false });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deletePianoSale(id),
    onSuccess: async () => {
      setActionError(null);
      await refresh();
      announceSaved(tx("فروش از فهرست حذف شد.", "Sale removed from the list."), {
        scroll: false,
      });
    },
    onError: (error) => {
      setActionError(
        audienceError(error, tx("حذف انجام نشد.", "Couldn’t delete that."), locale),
      );
    },
  });

  return {
    ready: query.isSuccess,
    error: query.isError
      ? audienceError(
          query.error,
          tx("فهرست فروش بارگذاری نشد.", "Couldn’t load the sales list."),
          locale,
        )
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
