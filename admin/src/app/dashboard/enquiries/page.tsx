import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface TableReservation {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  guests: number;
  reserve_date: string;
  reserve_time: string;
  special_requests: string | null;
  status: string;
  created_at: string;
}

interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  created_at: string;
}

type Enquiries = { table_reservations: TableReservation[]; contact_messages: ContactMessage[] };

async function fetchEnquiries(token: string, backendUrl: string): Promise<Enquiries> {
  try {
    const res = await fetch(`${backendUrl}/admin/enquiries`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (res.ok) return await res.json();
  } catch {}
  return { table_reservations: [], contact_messages: [] };
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const TH = 'px-5 py-3 font-semibold';
const TD = 'px-5 py-3 align-top';

export default async function EnquiriesPage() {
  const token = (await cookies()).get('admin_token')?.value;
  if (!token) redirect('/login');

  const backendUrl = process.env.BACKEND_URL ?? 'http://localhost:8000';
  const { table_reservations, contact_messages } = await fetchEnquiries(token, backendUrl);
  // Hotel is in India; compare reservation dates in IST, not server time.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar active="enquiries" />

      <main className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white/90 backdrop-blur-sm border-b border-slate-200 px-8 py-4">
          <h1 className="text-xl font-serif font-semibold text-navy-900">Enquiries</h1>
          <p className="text-charcoal-400 text-xs mt-0.5">
            Table reservations and contact form messages from the website · reload to refresh
          </p>
        </div>

        <div className="px-8 py-6 space-y-8">
          <section>
            <h2 className="text-sm font-semibold text-navy-900 mb-3">
              Table reservations ({table_reservations.length})
            </h2>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-charcoal-400 text-xs uppercase tracking-wider">
                    <th className={TH}>Date &amp; time</th>
                    <th className={TH}>Guest</th>
                    <th className={TH}>Party</th>
                    <th className={TH}>Requests</th>
                    <th className={TH}>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {table_reservations.length === 0 && (
                    <tr><td colSpan={5} className="px-5 py-10 text-center text-charcoal-400">No table reservations yet</td></tr>
                  )}
                  {table_reservations.map((r) => {
                    const past = r.reserve_date < today;
                    return (
                      <tr key={r.id} className={`border-b border-slate-100 last:border-0 ${past ? 'opacity-50' : ''}`}>
                        <td className={`${TD} whitespace-nowrap font-medium text-navy-900`}>
                          {fmtDate(r.reserve_date)} · {r.reserve_time.slice(0, 5)}
                          {r.reserve_date === today && (
                            <span className="ml-2 text-[10px] font-semibold bg-gold-100 text-gold-700 px-1.5 py-0.5 rounded">TODAY</span>
                          )}
                        </td>
                        <td className={TD}>
                          <div className="font-medium text-charcoal-700">{r.name}</div>
                          <a href={`tel:${r.phone}`} className="text-xs text-charcoal-400 hover:underline block">{r.phone}</a>
                          {r.email && (
                            <a href={`mailto:${r.email}`} className="text-xs text-charcoal-400 hover:underline block">{r.email}</a>
                          )}
                        </td>
                        <td className={TD}>{r.guests}</td>
                        <td className={`${TD} text-charcoal-500 text-xs max-w-xs whitespace-pre-wrap`}>
                          {r.special_requests || '—'}
                        </td>
                        <td className={`${TD} text-charcoal-400 text-xs whitespace-nowrap`}>{fmtDateTime(r.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-navy-900 mb-3">
              Contact messages ({contact_messages.length})
            </h2>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-charcoal-400 text-xs uppercase tracking-wider">
                    <th className={TH}>From</th>
                    <th className={TH}>Message</th>
                    <th className={TH}>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {contact_messages.length === 0 && (
                    <tr><td colSpan={3} className="px-5 py-10 text-center text-charcoal-400">No messages yet</td></tr>
                  )}
                  {contact_messages.map((m) => (
                    <tr key={m.id} className="border-b border-slate-100 last:border-0">
                      <td className={`${TD} whitespace-nowrap`}>
                        <div className="font-medium text-charcoal-700">{m.name}</div>
                        <a href={`mailto:${m.email}`} className="text-xs text-charcoal-400 hover:underline block">{m.email}</a>
                        {m.phone && (
                          <a href={`tel:${m.phone}`} className="text-xs text-charcoal-400 hover:underline block">{m.phone}</a>
                        )}
                      </td>
                      <td className={`${TD} text-charcoal-600 whitespace-pre-wrap`}>{m.message}</td>
                      <td className={`${TD} text-charcoal-400 text-xs whitespace-nowrap`}>{fmtDateTime(m.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
