'use client';

import { useState } from 'react';
import Sidebar from '@/components/Sidebar';
import { Toggle } from '@/components/MenuClient';

export interface Room {
  id: number;
  room_number: string;
  floor_number: number | null;
  status: string;
  upcoming_bookings: number;
}

export interface RoomType {
  id: number;
  name: string;
  base_price: number;
  tax_percent: number;
  is_active: boolean;
  rooms: Room[];
}

export default function RoomsClient({ initialTypes }: { initialTypes: RoomType[] }) {
  const [types, setTypes] = useState<RoomType[]>(initialTypes);
  const [error, setError] = useState('');

  /** Paint the change, send it, roll back if the server refuses. */
  async function send(next: RoomType[], url: string, body: object) {
    const previous = types;
    setTypes(next);
    setError('');
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) {
      setTypes(previous);
      setError((await res?.json().catch(() => ({})))?.error ?? 'Update failed');
    }
  }

  function updateType(t: RoomType, changes: Partial<Pick<RoomType, 'base_price' | 'is_active'>>) {
    return send(
      types.map((x) => (x.id === t.id ? { ...x, ...changes } : x)),
      `/api/rooms/types/${t.id}`,
      changes,
    );
  }

  function toggleRoom(t: RoomType, r: Room) {
    const status = r.status === 'out_of_service' ? 'available' : 'out_of_service';
    if (
      status === 'out_of_service' &&
      r.upcoming_bookings > 0 &&
      !confirm(
        `Room ${r.room_number} has ${r.upcoming_bookings} upcoming booking(s) assigned to it. ` +
          'Taking it out of service will NOT move them — reassign them from the Bookings page. Continue?',
      )
    )
      return;
    return send(
      types.map((x) =>
        x.id === t.id ? { ...x, rooms: x.rooms.map((y) => (y.id === r.id ? { ...y, status } : y)) } : x,
      ),
      `/api/rooms/${r.id}`,
      { status },
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar active="rooms" />

      <main className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white/90 backdrop-blur-sm border-b border-slate-200 px-8 py-4">
          <h1 className="text-xl font-serif font-semibold text-navy-900">Rooms</h1>
          <p className="text-charcoal-400 text-xs mt-0.5">
            Changes go live immediately · price changes apply to new bookings only
          </p>
        </div>

        <div className="px-8 py-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {types.map((t) => (
            <div key={t.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-navy-900">{t.name}</div>
                  <div className="text-charcoal-400 text-xs mt-0.5">
                    {t.is_active ? 'Bookable on website' : 'Hidden from website'}
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 text-sm text-charcoal-600">
                    ₹
                    <input
                      // Re-mount on server-confirmed price so a rollback resets the field.
                      key={t.base_price}
                      type="number"
                      min={1}
                      step="0.01"
                      defaultValue={t.base_price}
                      onBlur={(e) => {
                        const price = Number(e.target.value);
                        if (price > 0 && price !== t.base_price) updateType(t, { base_price: price });
                        else e.target.value = String(t.base_price);
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      className="w-28 px-2 py-1.5 border border-slate-200 rounded-lg text-navy-900 font-semibold"
                    />
                    <span className="text-xs text-charcoal-400">
                      / night + {t.tax_percent}% tax = ₹
                      {(t.base_price * (1 + t.tax_percent / 100)).toFixed(2)}
                    </span>
                  </label>
                  <Toggle on={t.is_active} onClick={() => updateType(t, { is_active: !t.is_active })} />
                </div>
              </div>

              {t.rooms.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-100">
                  {t.rooms.map((r) => {
                    const off = r.status === 'out_of_service';
                    return (
                      <button
                        key={r.id}
                        onClick={() => toggleRoom(t, r)}
                        title={off ? 'Out of service — click to make available' : 'Click to take out of service'}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          off
                            ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {r.room_number}
                        {r.upcoming_bookings > 0 && (
                          <span className="ml-1.5 text-gold-600" title="Upcoming bookings assigned">
                            · {r.upcoming_bookings}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
