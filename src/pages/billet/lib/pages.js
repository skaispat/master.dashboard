// Pages whose access is controlled from Settings. A user's allowed keys are
// stored in users.billet_page_access (jsonb array), e.g. ["dashboard", "phos"].
export const PAGE_ACCESS = [
  { key: "dashboard", label: "Dashboard", href: "/billet" },
  { key: "phos", group: "billet-production", label: "Phos Entry", href: "/billet/workflow/entry/phos" },
  { key: "yield-rate", group: "billet-production", label: "Yield & Rate", href: "/billet/workflow/entry/yield-rate" },
  { key: "consumption", group: "billet-production", label: "Consumption", href: "/billet/workflow/entry/consumption" },
  { key: "lab-testing", label: "Lab Testing", href: "/billet/workflow/lab-testing" },
  { key: "receiving", label: "Billet Receiving", href: "/billet/workflow/receiving" },
  { key: "report", label: "Liquid Report", href: "/billet/reports" },
]

// Pages grouped under a parent menu item. Giving a user the group (Billet
// Production) means choosing which of its subpages they get; only the subpage
// keys are stored in billet_page_access.
export const PAGE_GROUPS = [{ key: "billet-production", label: "Billet Production" }]

export const PAGE_KEYS = PAGE_ACCESS.map((p) => p.key)
