import { toFa } from "@/lib/format";
import { compactToman, revenueByKind } from "@/lib/piano-sales";

type SalesKindMixProps = {
  kinds: ReturnType<typeof revenueByKind>;
  total: number;
};

export function SalesKindMix({ kinds, total }: SalesKindMixProps) {
  return (
    <section className="flex flex-col rounded-[28px] bg-[#f7f4ef] px-6 py-6 shadow-soft ring-1 ring-[#e7e0d6] sm:px-7">
      <p className="text-[11px] tracking-[0.16em] text-slate-400">ترکیب درآمد</p>
      <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-navy">
        سهم هر ساز
      </h3>

      <div className="mt-7 flex h-3 overflow-hidden rounded-full bg-white">
        {kinds.map((kind) => {
          const share = total ? (kind.revenue / total) * 100 : 0;
          if (!share) return null;
          return (
            <div
              key={kind.id}
              className="h-full first:rounded-s-full last:rounded-e-full"
              style={{ width: `${share}%`, background: kind.color }}
            />
          );
        })}
      </div>

      <div className="mt-7 flex flex-1 flex-col justify-center gap-5">
        {kinds.map((kind) => {
          const share = total ? Math.round((kind.revenue / total) * 100) : 0;
          return (
            <div key={kind.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <span
                className="size-2.5 rounded-full"
                style={{ background: kind.color }}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">
                  پیانوی {kind.label}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {toFa(kind.count)} فروش · {compactToman(kind.revenue)}
                </p>
              </div>
              <p className="font-display text-2xl leading-none font-medium tabular-nums text-navy">
                {toFa(share)}
                <span className="ms-0.5 text-xs text-slate-400">٪</span>
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
