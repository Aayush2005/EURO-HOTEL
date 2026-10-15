import { proxyToBackend } from '@/lib/backend';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxyToBackend(`/admin/bookings/${id}/status`, { method: 'POST', body: await req.json() });
}
