import { DEFAULT_PORTFOLIO_SETTINGS, normalizePortfolioSettings } from '@/lib/portfolioSettings';

export const DEFAULT_BANK_INFO = {
  bankName: 'Bank Syariah Indonesia (BSI)',
  bankAccountNumber: '7198894383',
  bankAccountHolder: 'Farhan Hilmy',
};

export function normalizeBankAccounts(rawAccounts, fallbackSingle = DEFAULT_BANK_INFO) {
  const list = Array.isArray(rawAccounts)
    ? rawAccounts
        .filter((acc) => acc && (acc.bankName?.trim() || acc.bankAccountNumber?.trim()))
        .map((acc, idx) => ({
          id: acc.id || `bank-${idx + 1}`,
          bankName: (acc.bankName || '').trim() || DEFAULT_BANK_INFO.bankName,
          bankAccountNumber: (acc.bankAccountNumber || '').trim(),
          bankAccountHolder: (acc.bankAccountHolder || '').trim() || DEFAULT_BANK_INFO.bankAccountHolder,
          isDefault: Boolean(acc.isDefault),
        }))
    : [];

  if (list.length === 0) {
    return [
      {
        id: 'default',
        bankName: fallbackSingle.bankName || DEFAULT_BANK_INFO.bankName,
        bankAccountNumber: fallbackSingle.bankAccountNumber || DEFAULT_BANK_INFO.bankAccountNumber,
        bankAccountHolder: fallbackSingle.bankAccountHolder || DEFAULT_BANK_INFO.bankAccountHolder,
        isDefault: true,
      },
    ];
  }

  const defaultIndex = list.findIndex((acc) => acc.isDefault);
  const resolvedIndex = defaultIndex >= 0 ? defaultIndex : 0;
  return list.map((acc, idx) => ({ ...acc, isDefault: idx === resolvedIndex }));
}

export async function getStudioSettingsData(db) {
  try {
    const snap = await db.collection('settings').doc('studio').get();
    const data = snap.exists ? snap.data() || {} : {};
    const fallbackSingle = {
      bankName: data.bankName || DEFAULT_BANK_INFO.bankName,
      bankAccountNumber: data.bankAccountNumber || DEFAULT_BANK_INFO.bankAccountNumber,
      bankAccountHolder: data.bankAccountHolder || DEFAULT_BANK_INFO.bankAccountHolder,
    };
    const bankAccounts = normalizeBankAccounts(data.bankAccounts, fallbackSingle);
    const defaultAccount = bankAccounts.find((acc) => acc.isDefault) || bankAccounts[0];
    return {
      bankName: defaultAccount.bankName,
      bankAccountNumber: defaultAccount.bankAccountNumber,
      bankAccountHolder: defaultAccount.bankAccountHolder,
      bankAccounts,
      portfolio: normalizePortfolioSettings(data.portfolio),
    };
  } catch {
    return {
      ...DEFAULT_BANK_INFO,
      bankAccounts: [{ id: 'default', ...DEFAULT_BANK_INFO, isDefault: true }],
      portfolio: DEFAULT_PORTFOLIO_SETTINGS,
    };
  }
}

export async function getStudioBankDefaults(db) {
  const settings = await getStudioSettingsData(db);
  return {
    bankName: settings.bankName,
    bankAccountNumber: settings.bankAccountNumber,
    bankAccountHolder: settings.bankAccountHolder,
  };
}

export async function attachBankDefaultsIfMissing(db, project) {
  if (!project) return project;
  if (project.bankAccountNumber) return project;
  const defaults = await getStudioBankDefaults(db);
  return {
    ...project,
    bankName: project.bankName || defaults.bankName,
    bankAccountNumber: defaults.bankAccountNumber,
    bankAccountHolder: project.bankAccountHolder || defaults.bankAccountHolder,
  };
}

export function formatInvoiceNumber(project) {
  const seqStr = String(project?.invoiceSeq || 1).padStart(3, '0');
  return project?.invoiceYear ? `INV-${project.invoiceYear}-${seqStr}` : `INV-${seqStr}`;
}
