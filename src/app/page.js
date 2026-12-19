import { cookies } from 'next/headers';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { getStudioSettingsData } from '@/lib/studioDefaults';
import { loadLivePortfolioData } from '@/lib/portfolioSettings';
import PortfolioHome from '@/components/PortfolioHome';

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const isAdmin = await verifyAdminToken(token);

  let rawPortfolio = null;
  try {
    const db = getAdminDb();
    const settings = await getStudioSettingsData(db);
    rawPortfolio = settings?.portfolio || null;
  } catch {
    rawPortfolio = null;
  }

  const portfolio = await loadLivePortfolioData(rawPortfolio);
  return <PortfolioHome isAdmin={isAdmin} portfolio={portfolio} />;
}
