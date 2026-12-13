import { supabase } from './supabase';

export interface VerifiedDonation {
  id: string;
  donor_name: string | null;
  donor_message: string | null;
  amount_bdt: number | null;
  created_at: string;
}

function withTimeout<T>(promise: PromiseLike<T>, ms = 12000, label = 'Request timed out.'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(label));
    }, ms);

    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function normalizeDonationRow(row: Record<string, unknown>): VerifiedDonation {
  const rawAmount = row.amount_bdt;
  const parsedAmount =
    rawAmount !== null && rawAmount !== undefined && rawAmount !== ''
      ? Number(rawAmount)
      : null;

  return {
    id: String(row.id ?? ''),
    donor_name: typeof row.donor_name === 'string' ? row.donor_name : null,
    donor_message: typeof row.donor_message === 'string' ? row.donor_message : null,
    amount_bdt:
      parsedAmount !== null && Number.isFinite(parsedAmount) && parsedAmount > 0
        ? parsedAmount
        : null,
    created_at: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

/**
 * Fetch verified supporter rows from public.donations, newest first.
 */
export async function fetchVerifiedDonations(): Promise<VerifiedDonation[]> {
  const { data, error } = await withTimeout(
    supabase
      .from('donations')
      .select('id, donor_name, donor_message, amount_bdt, created_at')
      .eq('is_verified', true)
      .order('created_at', { ascending: false }),
    12000,
    'Timed out while loading supporter messages.'
  );

  if (error) {
    throw new Error(error.message);
  }

  const rows = Array.isArray(data) ? data : [];
  return rows.map((row) => normalizeDonationRow(row as Record<string, unknown>));
}
