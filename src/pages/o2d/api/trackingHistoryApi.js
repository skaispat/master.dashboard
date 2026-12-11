import { supabase, fetchAllRows } from './client';

/**
 * Display name of the party visited: the dealer for dealer visits, otherwise the distributor.
 * Falls back to the legacy deler_distributer_site_name field for older rows.
 */
export const getVisitPartyName = (v) => {
  if (!v) return '';
  const isDistributor = String(v.select_value || '').toLowerCase() === 'distributor';
  return (
    (isDistributor ? v.distributor_name || v.dealer_name : v.dealer_name || v.distributor_name) ||
    v.deler_distributer_site_name ||
    ''
  );
};

export const trackingHistoryApi = {
  /**
   * Fetch sales visits / tracking history records with optional filters
   */
  async getVisits(filters = {}) {
    const buildQuery = () => {
      let query = supabase.from('tracking_history').select('*', { count: 'exact' });

      if (filters.salesPersonName && filters.salesPersonName !== 'all') {
        query = query.ilike('sales_person_name', `%${filters.salesPersonName.trim()}%`);
      }

      if (filters.stage && filters.stage !== 'all') {
        query = query.ilike('stage', `%${filters.stage.trim()}%`);
      }

      if (filters.status && filters.status !== 'all') {
        query = query.ilike('status', `%${filters.status.trim()}%`);
      }

      if (filters.selectValue && filters.selectValue !== 'all') {
        query = query.ilike('select_value', `%${filters.selectValue.trim()}%`);
      }

      if (filters.search && filters.search.trim()) {
        const term = filters.search.trim();
        query = query.or(
          `dealer_name.ilike.%${term}%,distributor_name.ilike.%${term}%,area_name.ilike.%${term}%,dealer_code.ilike.%${term}%,what_did_customer_says.ilike.%${term}%`
        );
      }

      if (filters.date) {
        // filters.date is YYYY-MM-DD
        const parts = String(filters.date).split('-').map(Number);
        if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
          const [y, m, d] = parts;
          const start = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
          const end = new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
          query = query.gte('created_at', start).lte('created_at', end);
        } else {
          query = query
            .gte('created_at', `${filters.date}T00:00:00.000Z`)
            .lte('created_at', `${filters.date}T23:59:59.999Z`);
        }
      } else if (filters.month && filters.month !== 'all') {
        // filters.month is YYYY-MM
        const parts = String(filters.month).split('-').map(Number);
        if (parts.length === 2 && parts[0] && parts[1]) {
          const [y, m] = parts;
          const start = new Date(y, m - 1, 1, 0, 0, 0, 0).toISOString();
          const end = new Date(y, m, 0, 23, 59, 59, 999).toISOString();
          query = query.gte('created_at', start).lte('created_at', end);
        }
      }

      return query.order('id', { ascending: false });
    };

    if (filters.limit) {
      const { data, error } = await buildQuery().limit(filters.limit);
      if (error) {
        console.error('[trackingHistoryApi] getVisits error:', error.message);
        throw error;
      }
      return data || [];
    }

    try {
      const data = await fetchAllRows(buildQuery);
      return data || [];
    } catch (error) {
      console.error('[trackingHistoryApi] getVisits error:', error.message);
      throw error;
    }
  },

  /**
   * Create a new sales visit report
   */
  async createVisit(payload) {
    // Trimmed text, or null when the value is missing / blank
    const text = (v) => {
      if (v === undefined || v === null) return null;
      const s = String(v).trim();
      return s ? s : null;
    };

    // Columns of public.tracking_history (id and created_at are set by the database).
    // last_date_of_call is also filled by the trg_set_last_date_of_call trigger when null.
    const dbPayload = {
      dealer_code: text(payload.dealer_code),
      stage: text(payload.stage),
      status: text(payload.status),
      last_date_of_call: text(payload.last_date_of_call),
      what_did_customer_says: text(payload.what_did_customer_says),
      next_action: text(payload.next_action),
      next_date_of_call: text(payload.next_date_of_call),
      order_qty: text(payload.order_qty),
      order_products: text(payload.order_products),
      value_of_order: text(payload.value_of_order),
      sales_person_name: text(payload.sales_person_name),
      payment_yes_no: text(payload.payment_yes_no),
      dealer_name: text(payload.dealer_name),
      area_name: text(payload.area_name),
      select_value: text(payload.select_value),
      longitude: text(payload.longitude),
      latitude: text(payload.latitude),
      sales_person_id: payload.sales_person_id ? parseInt(payload.sales_person_id, 10) || null : null,
      distributor_name: text(payload.distributor_name),
    };

    const { data, error } = await supabase
      .from('tracking_history')
      .insert([dbPayload])
      .select();

    if (error) {
      console.error('[trackingHistoryApi] createVisit error:', error.message);
      throw error;
    }

    return data?.[0];
  },

  /**
   * Fetch distinct sales person names who have logged visits
   */
  async getSalesPersonsList() {
    try {
      const data = await fetchAllRows(() =>
        supabase.from('tracking_history').select('sales_person_name', { count: 'exact' }).not('sales_person_name', 'is', null)
      );
      const names = [...new Set((data || []).map((d) => d.sales_person_name?.trim()).filter(Boolean))];
      names.sort();
      return names;
    } catch {
      return [];
    }
  },
};
