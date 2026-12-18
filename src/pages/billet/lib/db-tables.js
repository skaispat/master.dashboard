// Every table (and the overview view) in the Supabase schema.
// `key` lists the columns that identify a row; tables without it are read-only.
export const DB_TABLES = [
  { name: "production_records", label: "Production Records", description: "One row per heat", key: ["id"], orderBy: "created_at" },
  { name: "lab_tests", label: "Lab Tests", description: "Chemical analysis results, including re-tests", key: ["id"], orderBy: "tested_at" },
  { name: "receiving_records", label: "Receiving Records", description: "Billet receiving details, one per heat", key: ["id"], orderBy: "received_at" },
  { name: "heat_overview", label: "Heat Overview", description: "Read-only view joining a heat across every stage", orderBy: "shift_date" },
]
