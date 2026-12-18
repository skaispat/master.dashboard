import { useEffect, useState } from 'react';
import {
    FileText,
    CreditCard,
    CheckCircle,
    RotateCcw,
    RefreshCw
} from 'lucide-react';
import useDataStore from '../store/dataStore';
import useHeaderStore from '../store/headerStore';
import { documentService, type RecentRenewal } from '../api/documentService';
import { subscriptionService } from '../api/subscriptionService';
import { toast } from 'react-hot-toast';
import PreviewModal from '../components/PreviewModal';
import DocumentActivity from '../components/DocumentActivity';

const STAT_TONES: Record<string, { tile: string; bar: string }> = {
    blue: { tile: 'bg-blue-100 text-blue-700', bar: 'bg-blue-500' },
    purple: { tile: 'bg-purple-100 text-purple-700', bar: 'bg-purple-500' },
    red: { tile: 'bg-red-100 text-red-700', bar: 'bg-red-500' },
    indigo: { tile: 'bg-indigo-100 text-indigo-700', bar: 'bg-indigo-500' },
};

const StatCard = ({ title, value, hint, icon: Icon, tone = 'blue' }: any) => {
    const t = STAT_TONES[tone] || STAT_TONES.blue;
    return (
        <div className="relative flex w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <span className={`absolute inset-x-0 top-0 h-1 ${t.bar}`} aria-hidden="true" />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-500">{title}</p>
                    <p className="mt-2 text-3xl font-bold leading-none tracking-tight text-gray-900 tabular-nums">{value}</p>
                </div>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.tile}`}>
                    <Icon size={22} />
                </span>
            </div>
            <p className="mt-3 truncate text-xs text-gray-500">{hint}</p>
        </div>
    );
};

const Dashboard = () => {
    const { setTitle } = useHeaderStore();
    const { documents, subscriptions, setSubscriptions, setDocuments } = useDataStore();

    const [isLoading, setIsLoading] = useState(false);

    // Preview state
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ files: string[], name: string }>({ files: [], name: '' });

    // Raw data store for accordion view
    const [rawStats, setRawStats] = useState({
        company: [] as any[],
        calibration: [] as any[],
        project: [] as any[],
        compliance: [] as any[],
    });

    const [recentRenewals, setRecentRenewals] = useState<RecentRenewal[]>([]);
    const [renewalsFailed, setRenewalsFailed] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);

    const [stats, setStats] = useState({
        company: 0,
        calibration: 0,
        project: 0,
        compliance: 0,
        subscription: 0
    });

    const fetchData = async (showToast = false) => {
        setIsLoading(true);
        try {
            const [companyDocs, calibrationDocs, projectDocs, complianceDocs, allSubs, renewals] = await Promise.all([
                documentService.getAll('company_documents'),
                documentService.getAll('calibration_certificate'),
                documentService.getAll('project_approval'),
                documentService.getAll('compliance_documents'),
                subscriptionService.getAll(),
                documentService.getRecentRenewals(8).catch((e) => {
                    console.error('Recent renewals failed:', e);
                    return null; // the other panels still render
                }),
            ]);
            setRecentRenewals(renewals || []);
            setRenewalsFailed(renewals === null);

            setRawStats({
                company: companyDocs,
                calibration: calibrationDocs,
                project: projectDocs,
                compliance: complianceDocs,
            });

            // Update global store so data is available on all devices/sessions
            setSubscriptions(allSubs);
            setDocuments([...companyDocs, ...calibrationDocs, ...projectDocs, ...complianceDocs] as any);

            setStats({
                company: companyDocs.length,
                calibration: calibrationDocs.length,
                project: projectDocs.length,
                compliance: complianceDocs.length,
                subscription: allSubs.length
            });

            if (showToast) toast.success("Dashboard metrics synchronized");
        } catch (error) {
            console.error("Sync error:", error);
            if (showToast) toast.error("Failed to sync inventory");
        } finally {
            setIsLoading(false);
            setHasLoaded(true);
        }
    };

    useEffect(() => {
        setTitle('Overview');
        fetchData();
    }, [setTitle]);

    // Derived counts
    const totalDocuments = stats.company + stats.calibration + stats.project + stats.compliance;
    const totalSubscriptions = stats.subscription;

    const totalRenewals = documents.filter(doc => doc.needsRenewal).length;
    const pendingApprovals = subscriptions.filter(sub => !sub.status || sub.status === 'Pending').length;

    const handlePreview = (fileLink: string | null, name: string) => {
        if (!fileLink) {
            toast.error("No file available");
            return;
        }
        const files = fileLink.split(',').filter(f => f.trim() !== '');
        setPreviewData({ files, name });
        setIsPreviewOpen(true);
    };

    return (
        <div className="space-y-6 pb-6 relative font-sans">
            <div className="flex flex-col justify-between gap-4 border-b border-gray-100 pb-4 sm:flex-row sm:items-center md:pb-6">
                <div className="space-y-1">
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">Documents Dashboard</h1>
                    <p className="text-sm text-gray-500">Overview of company documents, renewals and subscriptions.</p>
                </div>
                <button
                    type="button"
                    onClick={() => fetchData(true)}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
                >
                    <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
                    Refresh
                </button>
            </div>

            {/* Four stat cards: one row on desktop (two sections side by side), 2x2 on phones */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
                <h2 className="text-md font-black text-gray-900 mb-4 px-1  flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-red-600 rounded-full"></div>
                    Documents & Subscriptions
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <StatCard
                        title="Total Document"
                        value={totalDocuments}
                        icon={FileText}
                        tone="blue"
                        hint="All document categories"
                    />
                    <StatCard
                        title="Active Subscriptions"
                        value={totalSubscriptions}
                        icon={CreditCard}
                        tone="purple"
                        hint="Software & services"
                    />
                </div>
            </div>

            {/* Operational Metrics */}
            <div>
                <h2 className="text-md font-black text-gray-900 mb-4 px-1 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full"></div>
                    Operation Status
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <StatCard
                        title="Renewal Reminders"
                        value={totalRenewals}
                        icon={RotateCcw}
                        tone="red"
                        hint="Overdue or due soon"
                    />
                    <StatCard
                        title="Pending Requests"
                        value={pendingApprovals}
                        icon={CheckCircle}
                        tone="indigo"
                        hint="Awaiting approval"
                    />
                </div>
            </div>
            </div>

            {/* Document activity: recently added, expiring soon, recently renewed */}
            <DocumentActivity
                docs={rawStats}
                renewals={recentRenewals}
                loading={!hasLoaded}
                renewalsFailed={renewalsFailed}
                onPreview={handlePreview}
            />

            <PreviewModal
                isOpen={isPreviewOpen}
                onClose={() => setIsPreviewOpen(false)}
                files={previewData.files}
                documentName={previewData.name}
            />
        </div>
    );
};

export default Dashboard;
