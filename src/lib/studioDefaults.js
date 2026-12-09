export const DEFAULT_BANK_INFO = {
  bankName: 'Bank Syariah Indonesia (BSI)',
  bankAccountNumber: '7198894383',
  bankAccountHolder: 'Farhan Hilmy',
};

export async function getStudioBankDefaults(db) {
  try {
    const snap = await db.collection('settings').doc('studio').get();
    if (!snap.exists) return { ...DEFAULT_BANK_INFO };
    const data = snap.data() || {};
    return {
      bankName: data.bankName || DEFAULT_BANK_INFO.bankName,
      bankAccountNumber: data.bankAccountNumber || DEFAULT_BANK_INFO.bankAccountNumber,
      bankAccountHolder: data.bankAccountHolder || DEFAULT_BANK_INFO.bankAccountHolder,
    };
  } catch {
    return { ...DEFAULT_BANK_INFO };
  }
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
