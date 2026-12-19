import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { DEFAULT_BANK_INFO, getStudioSettingsData, normalizeBankAccounts } from '@/lib/studioDefaults';
import {
  extractDriveFolderId,
  extractInstagramReel,
  normalizePortfolioSettings,
} from '@/lib/portfolioSettings';

async function isAuthorized(request) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
}

function validatePortfolioPayload(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawWorks = src.worksFolders && typeof src.worksFolders === 'object' ? src.worksFolders : {};

  const folderChecks = [
    ['Folder Hero', src.heroSlidesFolder],
    ['Folder Wedding', rawWorks.Wedding],
    ['Folder Prewedding', rawWorks.Prewedding],
    ['Folder Graduation', rawWorks.Graduation],
    ['Folder Studio', rawWorks.Studio],
    ['Folder Rol Film 35mm', src.filmRollFolder],
  ];

  for (const [label, value] of folderChecks) {
    const trimmed = String(value || '').trim();
    if (trimmed && !extractDriveFolderId(trimmed)) {
      return `${label} harus berupa link folder Google Drive atau ID folder yang valid.`;
    }
  }

  const reelLines = Array.isArray(src.instagramReels)
    ? src.instagramReels
    : typeof src.instagramReels === 'string'
      ? src.instagramReels.split(/\r?\n/)
      : [];

  for (const line of reelLines) {
    const trimmed = String(line || '').trim();
    if (trimmed && !extractInstagramReel(trimmed)) {
      return `Link Instagram Reels tidak valid: "${trimmed}". Gunakan format https://www.instagram.com/reel/...`;
    }
  }

  return null;
}

export async function GET(request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = getAdminDb();
    const settings = await getStudioSettingsData(db);
    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error('Error fetching studio settings:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const db = getAdminDb();
    const existing = await getStudioSettingsData(db);
    const updatePayload = { updatedAt: FieldValue.serverTimestamp() };

    let bankAccounts = existing.bankAccounts;
    let portfolio = existing.portfolio;

    if (body?.portfolio !== undefined) {
      const validationError = validatePortfolioPayload(body.portfolio);
      if (validationError) {
        return NextResponse.json({ success: false, error: validationError }, { status: 400 });
      }
      portfolio = normalizePortfolioSettings(body.portfolio);
      updatePayload.portfolio = portfolio;
    }

    const hasBankUpdate =
      Array.isArray(body?.bankAccounts) ||
      body?.bankName !== undefined ||
      body?.bankAccountNumber !== undefined ||
      body?.bankAccountHolder !== undefined;

    if (hasBankUpdate) {
      if (Array.isArray(body?.bankAccounts)) {
        bankAccounts = normalizeBankAccounts(body.bankAccounts, DEFAULT_BANK_INFO);
      } else {
        const bankName = (body?.bankName || '').trim() || DEFAULT_BANK_INFO.bankName;
        const bankAccountNumber = (body?.bankAccountNumber || '').trim() || DEFAULT_BANK_INFO.bankAccountNumber;
        const bankAccountHolder = (body?.bankAccountHolder || '').trim() || DEFAULT_BANK_INFO.bankAccountHolder;

        const matchIdx = existing.bankAccounts.findIndex(
          (acc) => acc.bankName === bankName && acc.bankAccountNumber === bankAccountNumber
        );

        if (matchIdx >= 0) {
          bankAccounts = existing.bankAccounts.map((acc, idx) => ({
            ...acc,
            bankAccountHolder: idx === matchIdx ? bankAccountHolder : acc.bankAccountHolder,
            isDefault: idx === matchIdx,
          }));
        } else {
          bankAccounts = [
            ...existing.bankAccounts.map((acc) => ({ ...acc, isDefault: false })),
            {
              id: `bank-${Date.now()}`,
              bankName,
              bankAccountNumber,
              bankAccountHolder,
              isDefault: true,
            },
          ];
        }
      }

      const defaultAccount = bankAccounts.find((acc) => acc.isDefault) || bankAccounts[0];
      updatePayload.bankName = defaultAccount.bankName;
      updatePayload.bankAccountNumber = defaultAccount.bankAccountNumber;
      updatePayload.bankAccountHolder = defaultAccount.bankAccountHolder;
      updatePayload.bankAccounts = bankAccounts;
    }

    await db.collection('settings').doc('studio').set(updatePayload, { merge: true });

    if (body?.portfolio !== undefined) {
      revalidatePath('/');
    }

    const defaultAccount = bankAccounts.find((acc) => acc.isDefault) || bankAccounts[0];
    return NextResponse.json({
      success: true,
      settings: {
        bankName: defaultAccount.bankName,
        bankAccountNumber: defaultAccount.bankAccountNumber,
        bankAccountHolder: defaultAccount.bankAccountHolder,
        bankAccounts,
        portfolio,
      },
    });
  } catch (error) {
    console.error('Error saving studio settings:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
