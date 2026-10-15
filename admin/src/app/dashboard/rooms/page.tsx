import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import RoomsClient, { RoomType } from '@/components/RoomsClient';

async function fetchRooms(token: string, backendUrl: string): Promise<RoomType[]> {
  try {
    const res = await fetch(`${backendUrl}/admin/rooms`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export default async function RoomsPage() {
  const token = (await cookies()).get('admin_token')?.value;
  if (!token) redirect('/login');

  const backendUrl = process.env.BACKEND_URL ?? 'http://localhost:8000';
  return <RoomsClient initialTypes={await fetchRooms(token, backendUrl)} />;
}
