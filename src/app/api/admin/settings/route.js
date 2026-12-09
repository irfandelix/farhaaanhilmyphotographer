import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { DEFAULT_BANK_INFO, getStudioBankDefaults } from '@/lib/studioDefaults';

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
    const settings = await getStudioBankDefaults(db);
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
    const bankName = (body?.bankName || '').trim() || DEFAULT_BANK_INFO.bankName;
    const bankAccountNumber = (body?.bankAccountNumber || '').trim() || DEFAULT_BANK_INFO.bankAccountNumber;
    const bankAccountHolder = (body?.bankAccountHolder || '').trim() || DEFAULT_BANK_INFO.bankAccountHolder;

    const db = getAdminDb();
    await db.collection('settings').doc('studio').set(
      {
        bankName,
        bankAccountNumber,
        bankAccountHolder,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({
      success: true,
      settings: { bankName, bankAccountNumber, bankAccountHolder },
    });
  } catch (error) {
    console.error('Error saving studio settings:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
