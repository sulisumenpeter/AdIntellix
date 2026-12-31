import { getSessionUser } from '@/lib/authorization';
import { redirect } from 'next/navigation';
import OrganicReach from './organic-reach';
import {storageEnabled} from '@/lib/organic/storage';

export default async function OrganicReachPage() {
  let userId: string;
  try {
    userId = (await getSessionUser()).user.id;
  } catch {
    redirect('/login');
  }
  return <OrganicReach storageScope={userId} cloudAvailable={storageEnabled()} />;
}
