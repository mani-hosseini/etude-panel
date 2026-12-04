import { AdminConfirmDelete } from "@/components/admin/AdminConfirmDelete";
import { formatJalali } from "@/lib/jalali";
import {
  buyerInitials,
  buyerName,
  formatToman,
  instrumentTitle,
  phoneLabel,
  pianoKindColor,
  pianoKindLabel,
  type PianoSale,
} from "@/lib/piano-sales";
import { cn } from "@/lib/utils";

type SaleDetailPanelProps = {
  sale: PianoSale | null;
  onDelete: (id: string) => void;
};

export function SaleDetailPanel({ sale, onDelete }: SaleDetailPanelProps) {
  if (!sale) {
    return (
      <aside className="flex min-h-64 items-center justify-center bg-[#f7f4ef] px-6 text-center text-sm leading-7 text-slate-400 xl:border-s xl:border-[#e7e0d6]">
        یک ردیف را انتخاب کنید تا پرونده‌اش این‌جا باز شود.
      </aside>
    );
  }

  const amount = formatToman(sale.price).replace(" تومان", "");
  const specs = [
    { label: "تاریخ", value: formatJalali(sale.soldAt) },
    { label: "تلفن", value: phoneLabel(sale.phone), ltr: true },
    { label: "آدرس", value: sale.address },
    {
      label: "ساز",
      value: `${instrumentTitle(sale)} · ${pianoKindLabel(sale.kind)}`,
    },
    { label: "رنگ", value: sale.color || "—" },
    { label: "سریال", value: sale.serial || "—", ltr: true },
    ...(sale.notes ? [{ label: "یادداشت", value: sale.notes }] : []),
  ];

  return (
    <aside className="relative overflow-hidden bg-[#f7f4ef] px-5 py-6 xl:border-s xl:border-[#e7e0d6] sm:px-6">
      <p
        aria-hidden
        className="pointer-events-none absolute -bottom-2 -left-1 font-display text-6xl font-medium tracking-[0.2em] text-navy/5"
      >
        ETUDE
      </p>
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex size-12 items-center justify-center rounded-full font-display text-sm font-semibold text-white"
            style={{ background: pianoKindColor(sale.kind) }}
          >
            {buyerInitials(sale)}
          </span>
          <div>
            <p className="text-[11px] tracking-[0.16em] text-slate-400">
              پرونده خریدار
            </p>
            <h4 className="mt-1 text-lg font-semibold text-navy">
              {buyerName(sale)}
            </h4>
          </div>
        </div>
        <AdminConfirmDelete
          title="حذف این فروش؟"
          description={`${buyerName(sale)} از دفتر فروش حذف می‌شود.`}
          onConfirm={() => onDelete(sale.id)}
        />
      </div>

      <p className="relative mt-8 font-display text-[2rem] leading-none font-medium tracking-tight text-navy tabular-nums">
        {amount}
      </p>
      <p className="relative mt-2 text-[11px] tracking-[0.18em] text-slate-400">
        تومان
      </p>

      <dl className="relative mt-6">
        {specs.map((item) => (
          <div
            key={item.label}
            className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3 border-t border-[#e7e0d6] py-3"
          >
            <dt className="pt-0.5 text-[11px] tracking-wide text-slate-400">
              {item.label}
            </dt>
            <dd
              dir={item.ltr ? "ltr" : undefined}
              className={cn(
                "text-sm leading-6 text-slate-800",
                item.ltr && "text-left",
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
