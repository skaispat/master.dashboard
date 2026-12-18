import { useEffect } from "react"
import { Loader2, X } from "lucide-react"
import { cn } from "../../lib/utils.jsx"

/* --------------------------------- Button --------------------------------- */

const BUTTON_VARIANTS = {
  primary: "border-transparent bg-red-600 text-white hover:bg-red-700",
  outline: "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  ghost: "border-transparent bg-transparent text-slate-600 hover:bg-slate-100",
  danger: "border-transparent bg-red-600 text-white hover:bg-red-700",
}

const BUTTON_SIZES = {
  sm: "h-8 px-2.5 text-xs",
  md: "h-9 px-3.5 text-sm",
  icon: "h-8 w-8",
}

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled,
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-1",
        "disabled:pointer-events-none disabled:opacity-50",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

/* ---------------------------------- Card ---------------------------------- */

export function Card({ className, children }) {
  return <div className={cn("rounded-lg border border-slate-200 bg-white shadow-sm", className)}>{children}</div>
}

export function CardHeader({ title, description, actions, className }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3", className)}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

/* ------------------------------- Page header ------------------------------ */

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/* ------------------------------ Form controls ----------------------------- */

const controlClass = cn(
  "block rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 shadow-xs",
  "placeholder:text-slate-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20",
  "disabled:cursor-not-allowed disabled:bg-slate-100 read-only:bg-slate-50",
)

export function Field({ label, htmlFor, required, hint, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-slate-600">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

// Controls are full width unless the caller sets its own width (w-*)
const widthFor = (className) => (/(^|\s)w-/.test(className || "") ? "" : "w-full")

export function Input({ className, ...props }) {
  return <input className={cn(controlClass, widthFor(className), "h-9", className)} {...props} />
}

export function Textarea({ className, rows = 2, ...props }) {
  return <textarea rows={rows} className={cn(controlClass, widthFor(className), "resize-y", className)} {...props} />
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cn(controlClass, widthFor(className), "h-9 pr-8", className)} {...props}>
      {children}
    </select>
  )
}

/* ---------------------------------- Badge --------------------------------- */

const BADGE_VARIANTS = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  danger: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-red-50 text-red-700 ring-red-200",
}

export function Badge({ variant = "neutral", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        BADGE_VARIANTS[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}

/* ---------------------------------- Table --------------------------------- */

export function Table({ className, children }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  )
}

export function Th({ className, children, ...props }) {
  return (
    <th
      className={cn(
        "whitespace-nowrap border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-slate-500",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  )
}

export function Td({ className, children, ...props }) {
  return (
    <td className={cn("whitespace-nowrap border-b border-slate-100 px-3 py-2 text-slate-700", className)} {...props}>
      {children}
    </td>
  )
}

/* ---------------------------------- Tabs ---------------------------------- */

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cn("flex gap-1 border-b border-slate-200 px-2", className)} role="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "border-red-600 text-red-700" : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs",
                  active ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600",
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* --------------------------------- Dialog --------------------------------- */

const DIALOG_SIZES = { md: "sm:max-w-lg", lg: "sm:max-w-2xl" }

// Bottom sheet on mobile, centered modal from `sm` up
export function Dialog({ open, onClose, title, description, size = "md", children, footer }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === "Escape" && onClose()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-xl sm:rounded-lg",
          DIALOG_SIZES[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:rounded-b-lg">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------ Display bits ------------------------------ */

const STAT_TONES = {
  blue: "bg-blue-50 text-blue-600",
  red: "bg-rose-50 text-rose-600",
  amber: "bg-amber-50 text-amber-600",
  teal: "bg-teal-50 text-teal-600",
  violet: "bg-violet-50 text-violet-600",
}

export function StatCard({ label, value, sub, icon: Icon, tone = "blue" }) {
  return (
    <Card className="p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={cn("rounded-md p-1.5", STAT_TONES[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-slate-500">{sub}</p>}
    </Card>
  )
}

export function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      {Icon && (
        <span className="mb-2 rounded-full bg-slate-100 p-2.5 text-slate-400">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <p className="text-sm font-medium text-slate-700">{title}</p>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
    </div>
  )
}

// Compact label/value grid, e.g. production details inside a dialog
export function DetailGrid({ items, className }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs text-slate-500">{item.label}</dt>
          <dd className="truncate text-sm font-medium text-slate-800">
            {item.value === "" || item.value === null || item.value === undefined ? "—" : item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
