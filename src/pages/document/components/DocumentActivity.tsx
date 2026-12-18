import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FilePlus2, AlarmClock, RefreshCcw, ArrowRight, Inbox, AlertTriangle } from 'lucide-react';
import type { DocumentCategory, RecentRenewal } from '../api/documentService';

/**
 * Dashboard activity panels: Recently Added, Expiring Soon and Recently Renewed documents.
 * Pure presentation: every list is derived from the rows the dashboard has already loaded, and all
 * dates / names / files are treated as possibly missing so a bad row can never break the page.
 */

export interface DashboardDocs {
    company: any[];
    calibration: any[];
    project: any[];
    compliance: any[];
}

interface Props {
    docs: DashboardDocs;
    renewals: RecentRenewal[];
    loading: boolean;
    renewalsFailed?: boolean;
    onPreview: (fileLink: string | null, name: string) => void;
}

const CATEGORY_META: Record<DocumentCategory, { label: string; chip: string }> = {
    company: { label: 'Company', chip: 'bg-blue-50 text-blue-700 ring-blue-100' },
    calibration: { label: 'Calibration', chip: 'bg-purple-50 text-purple-700 ring-purple-100' },
    project: { label: 'Project', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
    compliance: { label: 'Compliance', chip: 'bg-rose-50 text-rose-700 ring-rose-100' },
};

const LIST_SIZE = 6;
const EXPIRY_WINDOW_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

// 'YYYY-MM-DD' (or a full timestamp) -> local date at midnight; null when missing / invalid
const parseDay = (value?: string | null): Date | null => {
    if (!value) return null;
    const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

const startOfToday = () => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};

const fmtDate = (value?: string | null) => {
    const d = parseDay(value);
    return d ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
};

const docName = (category: DocumentCategory, row: any): string =>
    String((category === 'calibration' ? row.instrument_name || row.document_name : row.document_name) || '').trim() || 'Untitled document';

interface Item {
    key: string;
    category: DocumentCategory;
    name: string;
    docId: string;
    file: string | null;
    sortTime: number;
    date: string | null;
    daysLeft?: number;
}

const CATEGORIES = Object.keys(CATEGORY_META) as DocumentCategory[];

const flatten = (docs: DashboardDocs): Item[] =>
    CATEGORIES.flatMap((category) =>
        (docs[category] || []).map((row: any): Item => ({
            key: `${category}:${row.id_no}`,
            category,
            name: docName(category, row),
            docId: String(row.id_no ?? ''),
            file: row.document_view || null,
            sortTime: Date.parse(row.created_at || '') || 0,
            date: row.created_at || null,
        }))
    );

const CategoryChip = ({ category }: { category: DocumentCategory }) => (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${CATEGORY_META[category].chip}`}>
        {CATEGORY_META[category].label}
    </span>
);

const Panel = ({ title, subtitle, icon: Icon, tone, action, children }: any) => (
    <section className="flex min-h-[320px] flex-col rounded-2xl border border-gray-100 bg-white shadow-sm">
        <header className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                    <Icon size={16} />
                </span>
                <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-gray-900">{title}</h2>
                    <p className="truncate text-xs text-gray-500">{subtitle}</p>
                </div>
            </div>
            {action}
        </header>
        <div className="flex-1">{children}</div>
    </section>
);

const ViewAll = ({ to }: { to: string }) => (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700">
        View all <ArrowRight size={12} />
    </Link>
);

const SkeletonRows = () => (
    <ul className="divide-y divide-gray-50" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="h-9 w-9 animate-pulse rounded-lg bg-gray-100" />
                <div className="flex-1 space-y-2">
                    <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
                    <div className="h-2.5 w-1/3 animate-pulse rounded bg-gray-100" />
                </div>
            </li>
        ))}
    </ul>
);

const Empty = ({ title, hint, error = false }: { title: string; hint: string; error?: boolean }) => (
    <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 px-6 text-center">
        <span className={`flex h-10 w-10 items-center justify-center rounded-full ${error ? 'bg-amber-50 text-amber-600' : 'bg-gray-50 text-gray-400'}`}>
            {error ? <AlertTriangle size={18} /> : <Inbox size={18} />}
        </span>
        <p className="text-sm font-semibold text-gray-700">{title}</p>
        <p className="text-xs text-gray-500">{hint}</p>
    </div>
);

const Row = ({ category, name, meta, right, file, onPreview }: {
    category: DocumentCategory; name: string; meta: string; right?: React.ReactNode; file: string | null;
    onPreview: (file: string | null, name: string) => void;
}) => (
    <li className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-gray-50/70">
        <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-gray-900" title={name}>{name}</p>
            <div className="mt-1 flex items-center gap-2">
                <CategoryChip category={category} />
                <span className="truncate text-xs text-gray-500">{meta}</span>
            </div>
        </div>
        {right}
        <button
            type="button"
            disabled={!file}
            onClick={() => onPreview(file, name)}
            title={file ? 'Preview document' : 'No file attached'}
            aria-label={`Preview ${name}`}
            className="shrink-0 rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-400"
        >
            <Eye size={16} />
        </button>
    </li>
);

const DocumentActivity = ({ docs, renewals, loading, renewalsFailed = false, onPreview }: Props) => {
    const recentlyAdded = useMemo(
        () => flatten(docs).sort((a, b) => b.sortTime - a.sortTime).slice(0, LIST_SIZE),
        [docs]
    );

    const { expiring, expiringTotal } = useMemo(() => {
        const today = startOfToday().getTime();
        const all: Item[] = [];
        for (const category of CATEGORIES) {
            for (const row of docs[category] || []) {
                if (String(row.renewable).toLowerCase() !== 'yes') continue;
                const due = parseDay(row.renewable_date);
                if (!due) continue;
                const daysLeft = Math.round((due.getTime() - today) / DAY_MS);
                if (daysLeft > EXPIRY_WINDOW_DAYS) continue;
                all.push({
                    key: `${category}:${row.id_no}`,
                    category,
                    name: docName(category, row),
                    docId: String(row.id_no ?? ''),
                    file: row.document_view || null,
                    sortTime: due.getTime(),
                    date: row.renewable_date,
                    daysLeft,
                });
            }
        }
        all.sort((a, b) => a.sortTime - b.sortTime); // most overdue / soonest first
        return { expiring: all.slice(0, LIST_SIZE), expiringTotal: all.length };
    }, [docs]);

    // Fall back to the live document name when a history row has none
    const nameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const category of CATEGORIES) {
            for (const row of docs[category] || []) map.set(`${category}:${row.id_no}`, docName(category, row));
        }
        return map;
    }, [docs]);

    const dueBadge = (daysLeft: number) => {
        if (daysLeft < 0) return { text: `Overdue ${Math.abs(daysLeft)}d`, cls: 'bg-red-50 text-red-700 ring-red-100' };
        if (daysLeft === 0) return { text: 'Due today', cls: 'bg-red-50 text-red-700 ring-red-100' };
        if (daysLeft <= 15) return { text: `${daysLeft}d left`, cls: 'bg-orange-50 text-orange-700 ring-orange-100' };
        return { text: `${daysLeft}d left`, cls: 'bg-amber-50 text-amber-700 ring-amber-100' };
    };

    return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            <Panel
                title="Recently Added"
                subtitle="Latest documents uploaded"
                icon={FilePlus2}
                tone="bg-blue-50 text-blue-600"
                action={<ViewAll to="/documents/app/document" />}
            >
                {loading ? <SkeletonRows /> : recentlyAdded.length === 0 ? (
                    <Empty title="No documents yet" hint="Documents you add will show up here." />
                ) : (
                    <ul className="divide-y divide-gray-50">
                        {recentlyAdded.map((d) => (
                            <Row
                                key={d.key}
                                category={d.category}
                                name={d.name}
                                meta={d.date ? `Added ${fmtDate(d.date)}` : `ID ${d.docId}`}
                                file={d.file}
                                onPreview={onPreview}
                            />
                        ))}
                    </ul>
                )}
            </Panel>

            <Panel
                title="Expiring Soon"
                subtitle={`Overdue or due within ${EXPIRY_WINDOW_DAYS} days${expiringTotal > LIST_SIZE ? ` · ${expiringTotal} total` : ''}`}
                icon={AlarmClock}
                tone="bg-red-50 text-red-600"
                action={<ViewAll to="/documents/app/renewal" />}
            >
                {loading ? <SkeletonRows /> : expiring.length === 0 ? (
                    <Empty title="Nothing expiring soon" hint={`No document is due for renewal in the next ${EXPIRY_WINDOW_DAYS} days.`} />
                ) : (
                    <ul className="divide-y divide-gray-50">
                        {expiring.map((d) => {
                            const badge = dueBadge(d.daysLeft ?? 0);
                            return (
                                <Row
                                    key={d.key}
                                    category={d.category}
                                    name={d.name}
                                    meta={`Due ${fmtDate(d.date)}`}
                                    file={d.file}
                                    onPreview={onPreview}
                                    right={
                                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${badge.cls}`}>
                                            {badge.text}
                                        </span>
                                    }
                                />
                            );
                        })}
                    </ul>
                )}
            </Panel>

            <Panel
                title="Recently Renewed"
                subtitle="Latest renewals logged"
                icon={RefreshCcw}
                tone="bg-emerald-50 text-emerald-600"
                action={<ViewAll to="/documents/app/renewal" />}
            >
                {loading ? <SkeletonRows /> : renewals.length === 0 ? (
                    renewalsFailed
                        ? <Empty error title="Renewal history unavailable" hint="Could not load renewals. Refresh to try again." />
                        : <Empty title="No renewals yet" hint="Renewed documents will show up here." />
                ) : (
                    <ul className="divide-y divide-gray-50">
                        {renewals.slice(0, LIST_SIZE).map((r) => (
                            <Row
                                key={r.key}
                                category={r.category}
                                name={r.name || nameById.get(`${r.category}:${r.docId}`) || 'Untitled document'}
                                meta={`Renewed ${fmtDate(r.renewedOn)}`}
                                file={r.file}
                                onPreview={onPreview}
                                right={
                                    <span className="shrink-0 text-right text-[11px] leading-tight text-gray-500">
                                        {r.nextDue ? <>Next due<br /><span className="font-semibold text-gray-700">{fmtDate(r.nextDue)}</span></> : 'No further renewal'}
                                    </span>
                                }
                            />
                        ))}
                    </ul>
                )}
            </Panel>
        </div>
    );
};

export default DocumentActivity;
