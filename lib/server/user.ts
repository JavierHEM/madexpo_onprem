import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function getSessionUserId(): Promise<string | null> {
  const s = await getServerSession(authOptions)
  return (s?.user?.id as string | undefined) ?? null
}
