/**
 * GET  /api/bookings — List all bookings (admin use, requires WEBHOOK_SECRET header)
 * POST /api/bookings — Not used (bookings are created by the bot)
 */
export const runtime = 'edge';

import { getSupabaseAdmin } from '@/lib/supabase/admin';

function isAuthorized(request: Request): boolean {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return false;
  return request.headers.get('x-admin-secret') === secret;
}

export async function GET(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const status = url.searchParams.get('status');
  const dateFrom = url.searchParams.get('from');
  const dateTo = url.searchParams.get('to');
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50'), 100);
  const offset = parseInt(url.searchParams.get('offset') ?? '0');

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('bookings')
    .select(`
      *,
      customers (name, phone_number, email)
    `)
    .order('event_date', { ascending: true })
    .range(offset, offset + limit - 1);

  if (status) query = query.eq('status', status);
  if (dateFrom) query = query.gte('event_date', dateFrom);
  if (dateTo) query = query.lte('event_date', dateTo);

  const { data, error, count } = await query;

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ bookings: data, total: count, limit, offset });
}
