// Supabase-backed store for the billet workflow:
//   Phos Entry -> Yield & Rate -> Consumption -> Lab Testing -> Billet Receiving
//
// All tables are loaded once into an in-memory cache (initStore) and kept fresh
// through Supabase realtime. Reads are synchronous against that cache so pages
// stay simple; every write is async: it goes to Supabase first, then the cache
// is refreshed. Rows are re-assembled into the same record shapes the pages
// have always used (production record with nested `phos` / `consumption` /
// `yield` / `rate` objects, lab and receiving rows with heat info attached).
//
// Heat Number restarts at 1 for every production day, where a production
// day (shift) runs from 08:00 one day until 08:00 the next day.

import { supabase, isSupabaseConfigured } from "./supabase.js"

export const SHIFT_START_HOUR = 8

// Billet Production is done in two subpages per heat:
//   1. Phos Entry:   brand + size + phos per material -> status "consumption_pending"
//   2. Consumption:  MT per material, heat number     -> status "completed"
// (Legacy "phos_pending" status is kept for backwards compatibility.)
export const BRANDS = ["Sarthak", "Essar", "JSW", "Udan/Vidhan"]
export const SIZES = ["500", "500D", "550", "550D"]
export const GRADES = SIZES
export const HEAT_BRAND_PREFIX = "S"
export const HEAT_CODES = ["A", "B", "C", "D"]
export const HEAT_SECTIONS = ["1", "2"]

// Charge materials, in display order. `key` is the JSON property name
// inside a record's `phos` and `consumption` objects.
export const MATERIALS = [
  { key: "drclo", label: "DRCLO" },
  { key: "lumps", label: "Sponge (Lumps)" },
  { key: "pdri", label: "PDRI/Sponge (P)" },
  { key: "scrap", label: "Scrap" },
  { key: "pigIron", label: "Pig Iron" },
  { key: "siMn", label: "SiMn" },
]

export const PRODUCTION_STATUS = {
  phosPending: "phos_pending",
  consumptionPending: "consumption_pending",
  completed: "completed",
}

// Charge mix for one heat, as in the plant's charge-mix sheet:
//   mix      = consumption / total consumption
//   avgPhos  = phos x mix          (per material)
//   total avgPhos = sum of all materials' avgPhos
export function computeChargeMix(phos = {}, consumption = {}) {
  const num = (v) => Number.parseFloat(v) || 0
  const totalMt = MATERIALS.reduce((sum, m) => sum + num(consumption[m.key]), 0)
  const rows = MATERIALS.map((m) => {
    const mt = num(consumption[m.key])
    const mix = totalMt > 0 ? mt / totalMt : 0
    return { ...m, phos: num(phos[m.key]), consumption: mt, mix, avgPhos: num(phos[m.key]) * mix }
  })
  return { rows, totalMt, avgPhos: rows.reduce((sum, r) => sum + r.avgPhos, 0) }
}

export function isMaterialActive(phos, key) {
  const val = phos?.[key]
  if (val === null || val === undefined || val === "") return false
  const num = Number(val)
  return Number.isFinite(num) && num > 0
}

// Parses a form's string inputs into numbers. Blank counts as 0 (or null when emptyAsNull=true) unless required.
// When `activePhos` is provided, materials with empty phos are skipped and set to null/0.
export function parseMaterialValues(values, { required = false, emptyAsNull = false, activePhos = null, max = null } = {}) {
  const parsed = {}
  const invalid = []
  for (const m of MATERIALS) {
    if (activePhos && !isMaterialActive(activePhos, m.key)) {
      parsed[m.key] = emptyAsNull ? null : 0
      continue
    }
    const raw = String(values[m.key] ?? "").trim()
    if (raw === "" && !required) {
      parsed[m.key] = emptyAsNull ? null : 0
      continue
    }
    const n = Number(raw)
    if (raw === "" || !Number.isFinite(n) || n < 0 || (max !== null && n > max)) invalid.push(m.label)
    else parsed[m.key] = n
  }
  return { parsed, invalid }
}

// Plant rules, per heat and per material:
//   liquid qty (MT)  = yield (%) x consumption (MT) / 100
//   liquid amount    = consumption (MT) x rate
// Yield / rate that were not entered yet give null (not 0) so reports can tell.
export function computeLiquid(record) {
  const n = (v) => (v === null || v === undefined || v === "" ? null : Number(v))
  const rows = MATERIALS.map((m) => {
    const consumption = n(record.consumption?.[m.key]) ?? 0
    const yieldPct = n(record.yield?.[m.key])
    const rate = n(record.rate?.[m.key])
    return {
      ...m,
      consumption,
      yieldPct,
      rate,
      liquidQty: yieldPct === null ? null : (yieldPct * consumption) / 100,
      liquidAmount: rate === null ? null : consumption * rate,
    }
  }).filter((r) => r.consumption > 0)
  const sum = (key) => rows.reduce((t, r) => t + (r[key] ?? 0), 0)
  const totalConsumption = sum("consumption")
  const liquidQty = sum("liquidQty")
  return {
    rows,
    totalConsumption,
    liquidQty,
    liquidAmount: sum("liquidAmount"),
    yieldPct: totalConsumption > 0 ? (liquidQty / totalConsumption) * 100 : 0,
    complete: rows.length > 0 && rows.every((r) => r.liquidQty !== null && r.liquidAmount !== null),
  }
}

// Billet Receiving input fields
export const RECEIVING_FIELDS = [
  { key: "time", label: "Time", type: "time" },
  { key: "receivingQtyMt", label: "Receiving Qty (MT)", inputMode: "decimal" },
  { key: "ledel", label: "Ledel" },
  { key: "ccmTotalPieces", label: "CCM Total Pieces", required: true, inputMode: "numeric" },
  { key: "bpMillTo", label: "B.P. Mill TO", required: true },
  { key: "bpCcmTo", label: "B.P. CCM TO", required: true },
  { key: "millToPcs", label: "Mill TO Pcs", required: true, inputMode: "numeric" },
]


const pad = (n, len = 2) => String(n).padStart(len, "0")

const toDateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/* ------------------------------ Supabase cache ----------------------------- */

// Per-material values (phos, consumption, yield_pct, rate) live in the
// `materials` jsonb column of production_records:
//   { drclo: { phos, consumption, yield_pct, rate }, lumps: { ... }, ... }
const TABLES = {
  production: "production_records",
  labTests: "lab_tests",
  receiving: "receiving_records",
}

let raw = { production: [], labTests: [], receiving: [] }
let assembled = null // lazily built from `raw`, reset on every refresh
let initPromise = null

const must = ({ data, error }) => {
  if (error) throw new Error(error.message || "Database request failed")
  return data
}

const notify = () => {
  // Pages already reload on the "storage" event (it used to mean "another tab wrote")
  if (typeof window !== "undefined") window.dispatchEvent(new Event("storage"))
}

export async function refreshStore() {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured (see .env.example)")
  const keys = Object.keys(TABLES)
  const results = await Promise.all(
    keys.map((k) => {
      let q = supabase.from(TABLES[k]).select("*")
      if (k === "production") q = q.order("created_at", { ascending: true })
      if (k === "labTests") q = q.order("tested_at", { ascending: true })
      if (k === "receiving") q = q.order("received_at", { ascending: true })
      return q
    }),
  )
  const next = {}
  keys.forEach((k, i) => (next[k] = must(results[i]) ?? []))
  raw = next
  assembled = null
  notify()
}

// Loads all data and starts the realtime subscription. Safe to call repeatedly.
export function initStore() {
  if (!initPromise) {
    initPromise = refreshStore().then(() => {
      let timer = null
      // Only this module's tables (a shared database has many others); refreshes are debounced
      const onChange = () => {
        clearTimeout(timer)
        timer = setTimeout(() => refreshStore().catch((e) => console.error("Realtime refresh failed:", e)), 300)
      }
      let channel = supabase.channel("billet-tracker-sync")
      for (const table of Object.values(TABLES)) {
        channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, onChange)
      }
      channel.subscribe()
    })
    initPromise.catch(() => (initPromise = null)) // allow retry after a failure
  }
  return initPromise
}

const dayKey = (v) => (v ? String(v).slice(0, 10) : null)
const num = (v) => (v === null || v === undefined ? null : Number(v))

// Builds the nested records the pages expect from the flat tables
function assemble() {
  if (assembled) return assembled

  const group = (rows) => {
    const map = new Map()
    for (const r of rows) {
      if (!map.has(r.production_id)) map.set(r.production_id, [])
      map.get(r.production_id).push(r)
    }
    return map
  }
  const labsBy = group(raw.labTests)
  const recvBy = new Map(raw.receiving.map((r) => [r.production_id, r]))

  const production = raw.production.map((p) => {
    const pick = (col) => Object.fromEntries(MATERIALS.map((m) => [m.key, num(p.materials?.[m.key]?.[col])]))
    const labs = labsBy.get(p.id) || []
    const lastLab = labs[labs.length - 1]
    const labDone = lastLab && !lastLab.need_testing_again
    const consumption = p.status === PRODUCTION_STATUS.completed ? pick("consumption") : null
    if (consumption) for (const k of Object.keys(consumption)) consumption[k] ??= 0

    return {
      id: p.id,
      brand: p.brand,
      size: p.size,
      status: p.status,
      createdAt: p.created_at,
      shiftDate: dayKey(p.shift_date),
      shiftStart: p.shift_start,
      shiftEnd: p.shift_end,
      heatNumber: p.heat_number,
      totalConsumptionMt: num(p.total_consumption_mt),
      avgPhos: num(p.avg_phos),
      timestamp: p.completed_at,
      phosEnteredAt: p.phos_entered_at,
      phos: p.phos_entered_at ? pick("phos") : null,
      consumption,
      yieldRateEnteredAt: p.yield_rate_entered_at,
      yield: p.yield_rate_entered_at ? pick("yield_pct") : undefined,
      rate: p.yield_rate_entered_at ? pick("rate") : undefined,
      receivedAt: recvBy.get(p.id)?.received_at ?? null,
      labTestedAt: labDone ? lastLab.tested_at : null,
      labTestStatus: labDone ? lastLab.status : undefined,
    }
  })
  const byId = new Map(production.map((p) => [p.id, p]))
  const link = (r) => {
    const p = byId.get(r.production_id)
    return {
      productionId: r.production_id,
      heatNumber: p?.heatNumber,
      shiftDate: p?.shiftDate,
    }
  }

  const labTests = raw.labTests.map((t) => ({
    id: t.id,
    ...link(t),
    carbon: num(t.carbon),
    sulfur: num(t.sulfur),
    magnesium: num(t.magnesium),
    phosphorus: num(t.phosphorus),
    status: t.status,
    needTestingAgain: t.need_testing_again ? "Yes" : "No",
    remarks: t.remarks ?? "",
    timestamp: t.tested_at,
  }))

  const receiving = raw.receiving.map((r) => ({
    id: r.id,
    ...link(r),
    time: r.receiving_time ?? "",
    receivingQtyMt: num(r.receiving_qty_mt) ?? "",
    ledel: r.ledel ?? "",
    ccmTotalPieces: r.ccm_total_pieces,
    bpMillTo: r.bp_mill_to,
    bpCcmTo: r.bp_ccm_to,
    millToPcs: r.mill_to_pcs,
    remark: r.remark ?? "",
    timestamp: r.received_at,
  }))

  assembled = { production, labTests, receiving }
  return assembled
}

const toNumber = (value, label, { integer = false, required = false } = {}) => {
  const str = String(value ?? "").trim()
  if (str === "") {
    if (required) throw new Error(`${label} is required`)
    return null
  }
  const n = Number(str)
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) {
    throw new Error(`${label} must be ${integer ? "a whole number" : "a number"}`)
  }
  return n
}

// Returns a copy of a heat's `materials` JSON with `column` set from `values`
// ({ materialKey: number }) for every material; other columns are kept.
const mergeMaterials = (current, values, column) =>
  Object.fromEntries(
    MATERIALS.map((m) => [m.key, { ...(current?.[m.key] || {}), [column]: values?.[m.key] ?? null }]),
  )

const rawProduction = (id) => raw.production.find((p) => p.id === id)

const findProduction = (id) => assemble().production.find((r) => r.id === id)

/* ----------------------------- Shift helpers ----------------------------- */

// Returns the production shift a moment belongs to.
// e.g. 01-Dec 07:59 -> shift "2026-11-30", 01-Dec 08:00 -> shift "2026-12-01"
export function getShiftInfo(date = new Date()) {
  const start = new Date(date)
  if (start.getHours() < SHIFT_START_HOUR) {
    start.setDate(start.getDate() - 1)
  }
  start.setHours(SHIFT_START_HOUR, 0, 0, 0)

  const end = new Date(start)
  end.setDate(end.getDate() + 1)

  return {
    shiftDate: toDateKey(start),
    shiftStart: start.toISOString(),
    shiftEnd: end.toISOString(),
  }
}

/* ---------------------------- Billet Production --------------------------- */

export function getAllProductionRecords() {
  return [...assemble().production]
}

// Heats that have been given a heat number (completed production)
const isCompletedHeat = (r) => r.heatNumber !== undefined && r.heatNumber !== null

export function getCompletedProductionRecords() {
  return getAllProductionRecords().filter(isCompletedHeat)
}

// Heats still in step 1 or 2 (oldest first)
export function getInProgressProductionRecords() {
  return getAllProductionRecords().filter((r) => !isCompletedHeat(r))
}

// Processed phos records waiting for consumption entry (oldest first)
export function getPendingConsumptionRecords() {
  return getAllProductionRecords().filter((r) => r.status === PRODUCTION_STATUS.consumptionPending)
}

// Legacy records still awaiting phos entry (if any exist in the database)
export function getPendingPhosRecords() {
  return getAllProductionRecords().filter((r) => r.status === PRODUCTION_STATUS.phosPending)
}

export function getRecordsForShift(shiftDate = getShiftInfo().shiftDate) {
  return getAllProductionRecords().filter((r) => isCompletedHeat(r) && r.shiftDate === shiftDate)
}

// Extracts the numeric sequence from a record (supports both new formatted
// heat numbers like "S261202/01A1" and legacy numeric heat numbers).
export function extractHeatSequence(record) {
  if (record?.heatSequence !== undefined && record?.heatSequence !== null && Number.isFinite(Number(record.heatSequence))) {
    return Number(record.heatSequence)
  }
  const rawHeat = record?.heatNumber
  if (typeof rawHeat === "number" && Number.isFinite(rawHeat)) return rawHeat
  const str = String(rawHeat ?? "").trim()
  if (/^\d+$/.test(str)) return parseInt(str, 10)
  const match = /\/(\d+)/.exec(str)
  return match ? parseInt(match[1], 10) : 0
}

export function getNextHeatNumber(date = new Date()) {
  const { shiftDate } = getShiftInfo(date)
  const seqs = getRecordsForShift(shiftDate).map(extractHeatSequence)
  return seqs.length ? Math.max(...seqs) + 1 : 1
}

// Formats heat number as: S + YYMMDD + / + 2-digit seq + code (A-D) + suffix (number)
// e.g. S261202/01A1
export function formatHeatNumber({ shiftDate, sequence, code = "", suffix = "" }) {
  const yymmdd = String(shiftDate || "").replace(/-/g, "").slice(2)
  const seqStr = pad(sequence, 2)
  return `${HEAT_BRAND_PREFIX}${yymmdd}/${seqStr}${code}${suffix}`
}

// Phos Entry: save one or more { brand, size, phos } entries in one batch,
// moving each to "consumption_pending" for the Consumption subpage.
export async function createProductionEntriesWithPhos(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error("Please add at least one record before saving")
  }

  const now = new Date()
  const iso = now.toISOString()
  const shift = getShiftInfo(now)

  const clean = entries.map((entry) => {
    const brand = String(entry?.brand ?? "").trim()
    const size = String(entry?.size ?? "").trim()
    if (!BRANDS.includes(brand)) throw new Error("Please select a valid brand")
    if (!SIZES.includes(size)) throw new Error("Please select a valid grade")
    if (!entry?.phos || typeof entry.phos !== "object") throw new Error("Please enter phos values")
    return { brand, size, phos: entry.phos }
  })

  const inserted = must(
    await supabase
      .from(TABLES.production)
      .insert(
        clean.map(({ brand, size, phos }) => ({
          brand,
          size,
          status: PRODUCTION_STATUS.consumptionPending,
          shift_date: shift.shiftDate,
          phos_entered_at: iso,
          materials: mergeMaterials({}, phos, "phos"),
        })),
      )
      .select("id"),
  )

  await refreshStore()
  const ids = new Set(inserted.map((r) => r.id))
  return assemble().production.filter((r) => ids.has(r.id))
}

export async function createProductionWithPhosBatch({ brands, size, phos }) {
  const uniqueBrands = [...new Set((Array.isArray(brands) ? brands : []).map((b) => String(b).trim()).filter(Boolean))]
  if (uniqueBrands.length === 0) throw new Error("Please select at least one brand")
  return createProductionEntriesWithPhos(uniqueBrands.map((brand) => ({ brand, size, phos })))
}

export async function createProductionWithPhos({ brand, size, phos }) {
  return (await createProductionEntriesWithPhos([{ brand, size, phos }]))[0]
}

// Legacy: phos value (%) for a heat created before phos was merged into step 1
export async function saveProductionPhos(id, phos) {
  const record = findProduction(id)
  if (!record) throw new Error("Production record not found")
  if (record.status !== PRODUCTION_STATUS.phosPending) throw new Error("Phos is already entered for this heat")

  must(
    await supabase
      .from(TABLES.production)
      .update({
        materials: mergeMaterials(rawProduction(id)?.materials, phos, "phos"),
        phos_entered_at: new Date().toISOString(),
        status: PRODUCTION_STATUS.consumptionPending,
      })
      .eq("id", id),
  )
  await refreshStore()
  return findProduction(id)
}

// Consumption (MT) per material, plus heat code (A-D) and section (1/2).
// Heat Number and the production shift are assigned here (at save time) so they
// are always current, even if the form was left open across the 08:00 shift change.
// If another user takes the same heat sequence first, the unique index
// rejects the save; we then re-read and retry with the next number.
export async function completeProductionRecord(id, consumption, { heatCode, heatSuffix } = {}) {
  const record = findProduction(id)
  if (!record) throw new Error("Production record not found")
  if (record.status !== PRODUCTION_STATUS.consumptionPending) throw new Error("Enter phos before consumption")

  const code = String(heatCode ?? "").trim().toUpperCase()
  if (!HEAT_CODES.includes(code)) throw new Error("Please select a heat code (A–D)")

  const suffix = String(heatSuffix ?? "").trim()
  if (!HEAT_SECTIONS.includes(suffix)) throw new Error("Please select a section number (1 or 2)")

  const { totalMt, avgPhos } = computeChargeMix(record.phos, consumption)
  if (totalMt <= 0) throw new Error("Total consumption must be more than 0")

  const materials = mergeMaterials(rawProduction(id)?.materials, consumption, "consumption")

  for (let attempt = 0; attempt < 4; attempt++) {
    const now = new Date()
    const shift = getShiftInfo(now)
    const heatSequence = getNextHeatNumber(now)
    const heatNumber = formatHeatNumber({ shiftDate: shift.shiftDate, sequence: heatSequence, code, suffix })

    const { error } = await supabase
      .from(TABLES.production)
      .update({
        materials,
        total_consumption_mt: Number(totalMt.toFixed(3)),
        avg_phos: Number(avgPhos.toFixed(4)),
        heat_number: heatNumber,
        shift_date: shift.shiftDate,
        shift_start: shift.shiftStart,
        shift_end: shift.shiftEnd,
        completed_at: now.toISOString(),
        status: PRODUCTION_STATUS.completed,
      })
      .eq("id", id)
      .eq("status", PRODUCTION_STATUS.consumptionPending)

    if (!error) {
      await refreshStore()
      return findProduction(id)
    }
    if (error.code !== "23505") throw new Error(error.message)
    await refreshStore() // someone else took this heat number
  }
  throw new Error("Could not assign a heat number, please try again")
}

export async function deleteProductionRecord(id) {
  must(await supabase.from(TABLES.production).delete().eq("id", id))
  await refreshStore()
}

/* ---------------------------- Billet Receiving ---------------------------- */

function hasPassedLabTest(production) {
  return Boolean(production?.labTestedAt) && production.labTestStatus === "Pass"
}

// Lab-passed heats that have not been received yet (oldest first)
export function getPendingReceiving() {
  return getCompletedProductionRecords().filter((r) => !r.receivedAt && hasPassedLabTest(r))
}

export function getReceivingRecords() {
  return [...assemble().receiving]
}

export async function addReceivingRecord(productionId, fields) {
  const production = findProduction(productionId)
  if (!production) throw new Error("Production record not found")
  if (!isCompletedHeat(production)) throw new Error("Production for this heat is not completed yet")
  if (!hasPassedLabTest(production)) throw new Error("Heat must pass lab testing before receiving")
  if (production.receivedAt) throw new Error(`Heat ${production.heatNumber} is already received`)

  const row = must(
    await supabase
      .from(TABLES.receiving)
      .insert({
        production_id: productionId,
        receiving_time: fields.time || null,
        receiving_qty_mt: toNumber(fields.receivingQtyMt, "Receiving Qty"),
        ledel: fields.ledel || null,
        ccm_total_pieces: toNumber(fields.ccmTotalPieces, "CCM Total Pieces", { integer: true, required: true }),
        bp_mill_to: String(fields.bpMillTo ?? "").trim(),
        bp_ccm_to: String(fields.bpCcmTo ?? "").trim(),
        mill_to_pcs: toNumber(fields.millToPcs, "Mill TO Pcs", { integer: true, required: true }),
        remark: fields.remark || null,
      })
      .select("id")
      .single(),
  )
  await refreshStore()
  return assemble().receiving.find((r) => r.id === row.id)
}

/* ------------------------------- Lab Testing ------------------------------ */

// Produced heats whose lab testing is not finished yet (oldest first)
export function getPendingLabTesting() {
  return getCompletedProductionRecords().filter((r) => !r.labTestedAt)
}

export function getLabTestingRecords() {
  return [...assemble().labTests]
}

// Most recent lab test for a production record (e.g. a Fail awaiting re-test)
export function getLatestLabTest(productionId) {
  const tests = assemble().labTests.filter((t) => t.productionId === productionId)
  return tests.length ? tests[tests.length - 1] : null
}

// Saves a lab test. If `needTestingAgain` is "Yes", the heat stays pending
// for another test; otherwise it counts as lab tested.
export async function addLabTestingRecord(productionId, fields) {
  const production = findProduction(productionId)
  if (!production) throw new Error("Production record not found")
  if (!isCompletedHeat(production)) throw new Error("Production for this heat is not completed yet")
  if (!["Pass", "Fail"].includes(fields.status)) throw new Error("Test status must be Pass or Fail")

  const row = must(
    await supabase
      .from(TABLES.labTests)
      .insert({
        production_id: productionId,
        carbon: toNumber(fields.carbon, "Carbon", { required: true }),
        sulfur: toNumber(fields.sulfur, "Sulfur", { required: true }),
        magnesium: toNumber(fields.magnesium, "Magnesium", { required: true }),
        phosphorus: toNumber(fields.phosphorus, "Phosphorus", { required: true }),
        status: fields.status,
        need_testing_again: fields.needTestingAgain === "Yes",
        remarks: fields.remarks || null,
      })
      .select("id")
      .single(),
  )
  await refreshStore()
  return assemble().labTests.find((t) => t.id === row.id)
}

/* ------------------------------- Yield & Rate ----------------------------- */

// Heats with yield & rate entered
export function getYieldRateRecords() {
  return getAllProductionRecords().filter((r) => r.yieldRateEnteredAt)
}

// Created phos rows awaiting yield & rate entry (oldest first)
export function getPendingYieldRateRecords() {
  return getAllProductionRecords().filter((r) => r.phos && !r.yieldRateEnteredAt)
}

// Created phos rows that already have yield & rate entered (oldest first)
export function getCompletedYieldRateRecords() {
  return getAllProductionRecords().filter((r) => Boolean(r.yieldRateEnteredAt))
}

// Legacy alias kept for compatibility
export function getPendingYieldRatePhosEntries() {
  return getPendingYieldRateRecords()
}

// Update an already-created phos row with yield & rate values for its active materials
export async function saveProductionYieldRate(id, { yield: yieldValues, rate: rateValues }) {
  const record = findProduction(id)
  if (!record) throw new Error("Phos record not found")
  if (!record.phos) throw new Error("Phos must be entered before Yield & Rate")
  if (!yieldValues || typeof yieldValues !== "object") throw new Error("Please enter yield values")
  if (!rateValues || typeof rateValues !== "object") throw new Error("Please enter rate values")

  let materials = mergeMaterials(rawProduction(id)?.materials, yieldValues, "yield_pct")
  materials = mergeMaterials(materials, rateValues, "rate")
  must(
    await supabase
      .from(TABLES.production)
      .update({ materials, yield_rate_entered_at: new Date().toISOString() })
      .eq("id", id),
  )
  await refreshStore()
  return findProduction(id)
}

/* --------------------------------- Export --------------------------------- */

export function exportAllRecordsJson() {
  return JSON.stringify(
    {
      production: getAllProductionRecords(),
      yieldRate: getYieldRateRecords(),
      receiving: getReceivingRecords(),
      labTesting: getLabTestingRecords(),
    },
    null,
    2,
  )
}

export function downloadJson(filename, json) {
  const blob = new Blob([json], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
