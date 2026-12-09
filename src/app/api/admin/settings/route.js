import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { DEFAULT_BANK_INFO, getStudioSettingsData, normalizeBankAccounts } from '@/lib/studioDefaults';

async function isAuthorized(request) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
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
    let bankAccounts;

    if (Array.isArray(body?.bankAccounts)) {
      bankAccounts = normalizeBankAccounts(body.bankAccounts, DEFAULT_BANK_INFO);
    } else {
      const existing = await getStudioSettingsData(db);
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
    await db.collection('settings').doc('studio').set(
      {
        bankName: defaultAccount.bankName,
        bankAccountNumber: defaultAccount.bankAccountNumber,
        bankAccountHolder: defaultAccount.bankAccountHolder,
        bankAccounts,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({
      success: true,
      settings: {
        bankName: defaultAccount.bankName,
        bankAccountNumber: defaultAccount.bankAccountNumber,
        bankAccountHolder: defaultAccount.bankAccountHolder,
        bankAccounts,
      },
    });
  } catch (error) {
    console.error('Error saving studio settings:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
