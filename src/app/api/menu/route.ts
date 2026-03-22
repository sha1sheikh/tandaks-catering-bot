/**
 * GET  /api/menu — Public menu endpoint
 * POST /api/menu — Add menu item (admin)
 */
export const runtime = 'edge';

import { getSupabaseAdmin } from '@/lib/supabase/admin';

function isAuthorized(request: Request): boolean {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return false;
  return request.headers.get('x-admin-secret') === secret;
}

export async function GET(): Promise<Response> {
  const supabase = getSupabaseAdmin();

  const [itemsResult, packagesResult] = await Promise.all([
    supabase
      .from('menu_items')
      .select('*')
      .eq('is_available', true)
      .order('category')
      .order('sort_order'),
    supabase
      .from('menu_packages')
      .select('*')
      .eq('is_available', true)
      .order('sort_order'),
  ]);

  return Response.json({
    items: itemsResult.data ?? [],
    packages: packagesResult.data ?? [],
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json() as Record<string, unknown>;

  const required = ['name', 'category', 'price_per_head'];
  for (const field of required) {
    if (!body[field]) {
      return Response.json({ error: `Missing field: ${field}` }, { status: 400 });
    }
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('menu_items')
    .insert(body)
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data, { status: 201 });
}
