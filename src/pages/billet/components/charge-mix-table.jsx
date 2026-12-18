import { computeChargeMix, isMaterialActive } from "../lib/billet-store.js"
import { cn } from "../lib/utils.jsx"

const fmtPhos = (phos, key, n) => {
  if (!isMaterialActive(phos, key)) return "—"
  return n ? String(Number(n.toFixed(4))) : "0"
}

// Charge table: Material | Phos | Consumption (MT)
// Pass `renderConsumption(row)` to put an input in the consumption column.
export default function ChargeMixTable({ phos, consumption, renderConsumption, className }) {
  const { rows, totalMt, avgPhos } = computeChargeMix(phos || {}, consumption || {})

  const th = "whitespace-nowrap border-b border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-500"
  const td = "whitespace-nowrap border-b border-slate-100 px-2.5 py-1.5 tabular-nums"

  return (
    <div className={className}>
      <div className="mb-2 flex justify-between rounded-md bg-amber-50 px-3 py-2 text-sm sm:hidden">
        <span className="text-slate-600">
          Total <span className="font-semibold text-slate-900">{totalMt.toFixed(3)} MT</span>
        </span>
        <span className="text-slate-600">
          Avg Phos <span className="font-semibold text-red-700">{avgPhos.toFixed(3)}</span>
        </span>
      </div>
      <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className={cn(th, "text-left")}>Material</th>
              <th className={cn(th, "text-right")}>Phos</th>
              <th className={cn(th, renderConsumption ? "text-left" : "text-right")}>Consumption (MT)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const active = isMaterialActive(phos, row.key)
              return (
                <tr key={row.key} className={active ? undefined : "bg-slate-50/70 text-slate-400"}>
                  <td className={cn(td, "font-medium", active ? "text-slate-800" : "text-slate-400")}>
                    {row.label}
                  </td>
                  <td className={cn(td, "text-right", active ? "text-slate-600" : "text-slate-400")}>
                    {fmtPhos(phos, row.key, row.phos)}
                  </td>
                  <td className={cn(td, renderConsumption ? "py-1" : "text-right", active ? "text-slate-800" : "text-slate-400")}>
                    {renderConsumption
                      ? renderConsumption({ ...row, active })
                      : active
                        ? row.consumption.toFixed(2)
                        : "—"}
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-slate-900">
              <td className="px-2.5 py-2">Total</td>
              <td className="bg-amber-50/70 px-2.5 py-2 text-right tabular-nums text-red-700" title="Average Phos">
                {avgPhos.toFixed(3)}
              </td>
              <td className={cn("px-2.5 py-2 tabular-nums", renderConsumption ? "" : "text-right")}>
                {totalMt.toFixed(3)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
