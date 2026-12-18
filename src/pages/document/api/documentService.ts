import { supabase } from '../lib/supabase';

// Base interface and category-specific interfaces to match SQL
export interface CalibrationCertificate {
  id_no: string;
  instrument_name: string;
  document_view: string;
  brand_name: string;
  id_sr_no: string;
  location: string;
  certificate_number: string;
  renewable: string;
  renewable_date: string;
  calibration_date: string;
  status_of_document: string;
  validity_period: string;
}

export interface ProjectApproval {
  id_no: string;
  document_name: string;
  document_view: string;
  renewable: string;
  renewable_date: string;
  status_of_document: string;
  validity_period: string;
}

export interface ComplianceDocument {
  id_no: string;
  document_name: string;
  document_view: string;
  renewable: string;
  renewable_date: string;
  status_of_document: string;
  validity_period: string;
  document_type: string;
}

export type DocumentType = 'calibration_certificate' | 'project_approval' | 'company_documents' | 'compliance_documents' | 'subscription';

export type DocumentCategory = 'company' | 'calibration' | 'project' | 'compliance';

export interface RecentRenewal {
  key: string;
  category: DocumentCategory;
  docId: string;
  name: string;
  renewedOn: string | null; // when the renewal was logged
  nextDue: string | null; // next renewal date set by that renewal (null = not renewable again)
  file: string | null;
}

// Renewal history table per document category (written by the Renewals pages)
const RENEWAL_HISTORY_TABLES: { table: string; category: DocumentCategory }[] = [
  { table: 'renew_company_doc', category: 'company' },
  { table: 'renew_calibration_certi', category: 'calibration' },
  { table: 'renew_project', category: 'project' },
  { table: 'renew_compliance_doc', category: 'compliance' },
];

export const documentService = {
  async getAll(type: DocumentType): Promise<any[]> {
    const { data, error } = await supabase
      .from(type)
      .select('*')
      .order('id_no', { ascending: false });

    if (error) {
      return [];
    }

    return data || [];
  },

  async create(type: DocumentType, item: any): Promise<boolean> {
    const { error } = await supabase
      .from(type)
      .insert([item]);

    if (error) {
      return false;
    }
    return true;
  },

  async update(type: DocumentType, id_no: string, updates: any): Promise<boolean> {
    const { error } = await supabase
      .from(type)
      .update(updates)
      .eq('id_no', id_no);

    if (error) {
      return false;
    }
    return true;
  },

  async logRenewal(table: string, data: any): Promise<boolean> {
    const { error } = await supabase
      .from(table)
      .insert([data]);

    if (error) {
      console.error(`Error logging renewal to ${table}:`, error);
      return false;
    }
    return true;
  },

  async getRenewalHistory(table: string, doc_id: string): Promise<any[]> {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('doc_id', doc_id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error(`Error fetching renewal history from ${table}:`, error);
      return [];
    }
    return data || [];
  },

  // Latest renewals across all document categories, newest first. One category failing (missing table,
  // permissions) never hides the others.
  async getRecentRenewals(limit = 8): Promise<RecentRenewal[]> {
    const results = await Promise.allSettled(
      RENEWAL_HISTORY_TABLES.map(async ({ table, category }) => {
        const { data, error } = await supabase
          .from(table)
          .select('*')
          .order('created_at', { ascending: false })
          .limit(limit);
        if (error) throw error;
        return (data || []).map((r: any): RecentRenewal => ({
          key: `${table}:${r.id ?? r.id_no ?? r.doc_id}:${r.created_at}`,
          category,
          docId: String(r.doc_id ?? ''),
          name: r.document_name || r.instrument_name || '',
          renewedOn: r.created_at || null,
          nextDue: r.renewable_date || null,
          file: r.document_view || null,
        }));
      })
    );

    const rows: RecentRenewal[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled') rows.push(...result.value);
      else console.error('Could not load renewal history:', result.reason);
    }
    return rows
      .sort((a, b) => (Date.parse(b.renewedOn || '') || 0) - (Date.parse(a.renewedOn || '') || 0))
      .slice(0, limit);
  },

  async delete(type: DocumentType, id_no: string): Promise<boolean> {
    // 1. Delete related records from history tables first due to foreign key constraints
    const renewalTableMap: Record<string, string> = {
      'project_approval': 'renew_project',
      'calibration_certificate': 'renew_calibration_certi',
      'compliance_documents': 'renew_compliance_doc',
      'company_documents': 'renew_company_doc',
      'subscription': 'renew_subscription'
    };

    const historyTable = renewalTableMap[type];
    if (historyTable) {
      const { error: historyError } = await supabase
        .from(historyTable)
        .delete()
        .eq('doc_id', id_no);
      
      if (historyError) {
        console.error(`Error deleting history from ${historyTable}:`, historyError);
        // We continue anyway, as the main delete might still succeed if no history existed
      }
    }

    // 2. Delete the main record
    const { error } = await supabase
      .from(type)
      .delete()
      .eq('id_no', id_no);

    if (error) {
      console.error(`Error deleting from ${type}:`, error);
      return false;
    }
    return true;
  }
};
