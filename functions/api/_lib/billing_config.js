/**
 * Centralized Billing Configuration, Cancellation/No-Show Fee Calculator,
 * Deterministic Student Balance Ledger, and Schema Safety Helpers
 */

export const SUPPORTED_CURRENCIES = {
  USD: { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  ILS: { code: 'ILS', symbol: '₪', label: 'Israeli Shekel (₪)' },
  GBP: { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  EUR: { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  CAD: { code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar (CA$)' }
};

export const VALID_SESSION_STATUSES = new Set([
  'scheduled',
  'completed',
  'canceled',
  'late_canceled',
  'no_show'
]);

const ensuredDbSet = new WeakSet();

export async function getPlatformSettings(db) {
  const defaults = {
    default_trial_days: 35,
    global_ai_enabled: true,
    default_ai_daily_limit: 25,
    default_ai_pro_daily_limit: 3,
    announcement_banner: '',
    parent_subscription_price_cents: 500,
    parent_trial_days: 7,
    tutor_subscription_price_cents: 1500,
    tutor_waiver_min_paying_students: 5,
    tutor_share_per_student_cents: 100,
    lesson_platform_fee_bps: 0
  };
  if (!db) return defaults;
  try {
    const rows = await db.prepare('SELECT key, value_json FROM platform_settings').all();
    const list = (rows && rows.results) || [];
    for (const row of list) {
      try {
        defaults[row.key] = JSON.parse(row.value_json);
      } catch (_) {}
    }
  } catch (_) {}
  return defaults;
}

export function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

export function getBillingConfig(env = {}, platformSettings = {}) {
  const num = (envKey, settingKey, fallback) => {
    if (platformSettings && platformSettings[settingKey] !== undefined && platformSettings[settingKey] !== null && platformSettings[settingKey] !== '') {
      const n = Number(platformSettings[settingKey]);
      if (!Number.isNaN(n) && n >= 0) return Math.trunc(n);
    }
    if (env && env[envKey] !== undefined && env[envKey] !== null && env[envKey] !== '') {
      const n = Number(env[envKey]);
      if (!Number.isNaN(n) && n >= 0) return Math.trunc(n);
    }
    return fallback;
  };

  return {
    parentSubscriptionPriceCents: num('PARENT_SUBSCRIPTION_PRICE_CENTS', 'parent_subscription_price_cents', 500),
    parentTrialDays: Math.max(1, num('PARENT_TRIAL_DAYS', 'parent_trial_days', 7)),
    tutorSubscriptionPriceCents: num('TUTOR_SUBSCRIPTION_PRICE_CENTS', 'tutor_subscription_price_cents', 1500),
    tutorTrialDays: Math.max(1, num('TUTOR_TRIAL_DAYS', 'default_trial_days', 35)),
    tutorWaiverMinPayingStudents: Math.max(1, num('TUTOR_WAIVER_MIN_PAYING_STUDENTS', 'tutor_waiver_min_paying_students', 5)),
    tutorSharePerStudentCents: num('TUTOR_SHARE_PER_STUDENT_CENTS', 'tutor_share_per_student_cents', 100),
    lessonPlatformFeeBps: num('LESSON_PLATFORM_FEE_BPS', 'lesson_platform_fee_bps', 0)
  };
}

export function parseRateStringToCents(rawStr, fallbackCurrency = 'USD') {
  const s = String(rawStr || '').trim();
  if (!s) return { rateCents: 0, currency: fallbackCurrency || 'USD' };

  let currency = fallbackCurrency || 'USD';
  if (s.includes('₪') || /\bils\b/i.test(s) || /\bnis\b/i.test(s)) currency = 'ILS';
  else if (s.includes('£') || /\bgbp\b/i.test(s)) currency = 'GBP';
  else if (s.includes('€') || /\beur\b/i.test(s)) currency = 'EUR';
  else if (/\bcad\b/i.test(s) || s.toUpperCase().includes('CA$')) currency = 'CAD';
  else if (s.includes('$') || /\busd\b/i.test(s)) currency = 'USD';

  const m = s.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  if (!m) return { rateCents: 0, currency };
  const cleaned = Number(m[1].replace(/,/g, ''));
  if (Number.isNaN(cleaned) || cleaned < 0) return { rateCents: 0, currency };
  return { rateCents: Math.round(cleaned * 100), currency };
}

export function formatMoneyCents(cents, currency = 'USD') {
  const sym = (SUPPORTED_CURRENCIES[currency] && SUPPORTED_CURRENCIES[currency].symbol) || '$';
  const val = (Number(cents || 0) / 100);
  const fixed = Math.abs(val % 1) < 0.001 ? String(Math.round(val)) : val.toFixed(2);
  return `${sym}${fixed}`;
}

export function normalizeRuleEntry(rawRule, defaultMode = 'free', defaultValue = 0) {
  const r = rawRule && typeof rawRule === 'object' ? rawRule : {};
  const mode = (r.mode === 'percent' || r.mode === 'flat' || r.mode === 'free') ? r.mode : defaultMode;
  let value = Number(r.value);
  if (Number.isNaN(value) || value < 0) value = defaultValue;
  if (mode === 'free') value = 0;
  if (mode === 'percent') value = Math.min(200, Math.round(value));
  if (mode === 'flat') value = Math.round(value);
  return { mode, value };
}

export function normalizeTutorBillingPolicy(rawPolicy) {
  const p = safeJsonParse(rawPolicy, {});
  const obj = (p && typeof p === 'object') ? p : {};
  const currency = SUPPORTED_CURRENCIES[String(obj.currency || 'USD').toUpperCase()] ? String(obj.currency || 'USD').toUpperCase() : 'USD';
  const defaultRateCents = Math.max(0, Math.round(Number(obj.defaultRateCents) || 0));
  const defaultDurationMins = Math.min(240, Math.max(15, Math.round(Number(obj.defaultDurationMins) || 60)));
  return {
    defaultRateCents,
    currency,
    defaultDurationMins,
    cancelRule: normalizeRuleEntry(obj.cancelRule, 'free', 0),
    lateCancelRule: normalizeRuleEntry(obj.lateCancelRule, 'free', 0),
    noShowRule: normalizeRuleEntry(obj.noShowRule, 'free', 0)
  };
}

export function normalizePayoutMethods(rawMethods) {
  const p = safeJsonParse(rawMethods, {});
  const obj = (p && typeof p === 'object') ? p : {};
  const zelle = String(obj.zelle || '').trim().slice(0, 140);
  const venmo = String(obj.venmo || '').trim().slice(0, 140);
  const cashapp = String(obj.cashapp || '').trim().slice(0, 140);
  const paypal = String(obj.paypal || '').trim().slice(0, 140);
  const cash = String(obj.cash || '').trim().slice(0, 240);
  const bankInstructions = String(obj.bankInstructions || '').trim().slice(0, 400);
  const rawEnabled = (obj.enabled && typeof obj.enabled === 'object') ? obj.enabled : null;
  const enabled = rawEnabled
    ? {
        venmo: Boolean(rawEnabled.venmo),
        zelle: Boolean(rawEnabled.zelle),
        cashapp: Boolean(rawEnabled.cashapp),
        paypal: Boolean(rawEnabled.paypal),
        cash: Boolean(rawEnabled.cash)
      }
    : {
        venmo: Boolean(venmo),
        zelle: Boolean(zelle),
        cashapp: Boolean(cashapp),
        paypal: Boolean(paypal),
        cash: Boolean(cash || /cash/i.test(bankInstructions))
      };
  return {
    zelle,
    venmo,
    cashapp,
    paypal,
    cash,
    bankInstructions,
    customPaymentUrl: String(obj.customPaymentUrl || '').trim().slice(0, 300),
    enabled
  };
}

export function normalizeSessionStatus(rawStatus) {
  const s = String(rawStatus || 'scheduled').trim().toLowerCase().replace(/-/g, '_');
  if (s === 'cancelled' || s === 'cancel' || s === 'canceled') return 'canceled';
  if (s === 'late_cancelled' || s === 'late_cancel' || s === 'late_canceled') return 'late_canceled';
  if (s === 'no_show' || s === 'noshow' || s === 'missed') return 'no_show';
  if (s === 'completed' || s === 'done' || s === 'taught') return 'completed';
  return 'scheduled';
}

function parseSessionTimeParts(rawTime) {
  let s = String(rawTime || '').trim();
  if (!s) return null;
  const rangeMatch = s.match(/^(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)\s*(?:-|–|—|\bto\b)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)$/i);
  let inheritedMeridiem = '';
  if (rangeMatch) {
    s = rangeMatch[1].trim();
    const endPart = rangeMatch[2].trim();
    const endMer = endPart.match(/(am|pm|a\.?m\.?|p\.?m\.?)/i);
    if (endMer && !/(am|pm|a\.?m\.?|p\.?m\.?)/i.test(s)) {
      inheritedMeridiem = endMer[1].replace(/\./g, '').toLowerCase();
    }
  }
  const clean = s.toLowerCase().replace(/\./g, '').replace(/\s+/g, '');
  let h = NaN;
  let m = 0;
  let mer = inheritedMeridiem;
  let hasExplicitLeadingZero = false;

  const ampmMatch = clean.match(/^(\d{1,4})(?::(\d{2}))?(am|pm)$/);
  if (ampmMatch) {
    const dig = ampmMatch[1];
    mer = ampmMatch[3];
    if (ampmMatch[2] !== undefined) {
      h = parseInt(dig, 10);
      m = parseInt(ampmMatch[2], 10);
    } else if (dig.length >= 3) {
      m = parseInt(dig.slice(-2), 10);
      h = parseInt(dig.slice(0, -2), 10);
    } else {
      h = parseInt(dig, 10);
    }
  } else {
    const plainMatch = clean.match(/^(\d{1,4})(?::(\d{2}))?$/);
    if (!plainMatch) return null;
    const dig = plainMatch[1];
    hasExplicitLeadingZero = dig.length === 2 && dig.startsWith('0');
    if (plainMatch[2] !== undefined) {
      h = parseInt(dig, 10);
      m = parseInt(plainMatch[2], 10);
    } else if (dig.length >= 3) {
      m = parseInt(dig.slice(-2), 10);
      h = parseInt(dig.slice(0, -2), 10);
    } else {
      h = parseInt(dig, 10);
    }
  }

  if (!Number.isFinite(h) || !Number.isFinite(m) || m < 0 || m > 59 || h < 0 || h > 23) return null;
  let h24 = h;
  if (mer === 'pm') {
    if (h > 12) return null;
    h24 = h < 12 ? h + 12 : 12;
  } else if (mer === 'am') {
    if (h > 12) return null;
    h24 = h === 12 ? 0 : h;
  } else if (h >= 1 && h <= 7 && !hasExplicitLeadingZero) {
    h24 = h + 12;
  }
  return { h24, m };
}

export function normalizeSessionTimeKey(rawTime) {
  const s = String(rawTime || '').trim();
  if (!s) return '';
  const parts = parseSessionTimeParts(s);
  if (!parts) return s.toLowerCase().replace(/\s+/g, ' ');
  return `${String(parts.h24).padStart(2, '0')}:${String(parts.m).padStart(2, '0')}`;
}

export function formatCanonicalStartTime(rawTime) {
  const s = String(rawTime || '').trim();
  if (!s) return '';
  const parts = parseSessionTimeParts(s);
  if (!parts) return s;
  const ampm = parts.h24 >= 12 ? 'PM' : 'AM';
  const h12 = parts.h24 % 12 === 0 ? 12 : parts.h24 % 12;
  return `${h12}:${String(parts.m).padStart(2, '0')} ${ampm}`;
}

export function applyRuleToRate(rule, rateCents) {
  const base = Math.max(0, Math.round(Number(rateCents) || 0));
  if (!rule || rule.mode === 'free') return 0;
  if (rule.mode === 'percent') return Math.round((base * Math.max(0, Number(rule.value) || 0)) / 100);
  if (rule.mode === 'flat') return Math.max(0, Math.round(Number(rule.value) || 0));
  return 0;
}

export function computeSessionChargeCents({
  status,
  studentRateCents = 0,
  tutorPolicy = {},
  studentCustomPolicy = {},
  overrideChargeCents = null
}) {
  const normStatus = normalizeSessionStatus(status);
  const countsAsTaught = normStatus === 'completed' ? 1 : 0;

  if (normStatus === 'scheduled' || normStatus === 'canceled') {
    return { status: normStatus, countsAsTaught: 0, chargeCents: 0, chargeOverridden: 0 };
  }
  if (overrideChargeCents !== undefined && overrideChargeCents !== null && overrideChargeCents !== '') {
    const num = Number(overrideChargeCents);
    if (!Number.isNaN(num) && num >= 0) {
      return {
        status: normStatus,
        countsAsTaught,
        chargeCents: Math.round(num),
        chargeOverridden: 1
      };
    }
  }

  const tp = normalizeTutorBillingPolicy(tutorPolicy);
  const scp = safeJsonParse(studentCustomPolicy, {});
  const effectiveRate = Math.max(0, Math.round(Number(studentRateCents) || tp.defaultRateCents || 0));

  if (normStatus === 'completed') {
    return { status: normStatus, countsAsTaught: 1, chargeCents: effectiveRate, chargeOverridden: 0 };
  }

  const pickRule = (key) => {
    if (scp && scp[key] && typeof scp[key] === 'object' && scp[key].mode && scp[key].mode !== 'inherit') {
      return normalizeRuleEntry(scp[key], 'free', 0);
    }
    return normalizeRuleEntry(tp[key], 'free', 0);
  };

  let chargeCents = 0;
  if (normStatus === 'late_canceled') chargeCents = applyRuleToRate(pickRule('lateCancelRule'), effectiveRate);
  else if (normStatus === 'no_show') chargeCents = applyRuleToRate(pickRule('noShowRule'), effectiveRate);

  return { status: normStatus, countsAsTaught: 0, chargeCents, chargeOverridden: 0 };
}

export function computeFifoSessionLedger({
  sessions = [],
  payments = [],
  effectiveRateCents = 0,
  openingBalanceCents = 0
}) {
  let totalConfirmedPaidCents = 0;
  for (const p of (Array.isArray(payments) ? payments : [])) {
    if (p && p.confirmed_by_tutor !== 0) {
      totalConfirmedPaidCents += Math.max(0, Math.round(Number(p.amount_cents ?? p.amountCents ?? 0) || 0));
    }
  }

  let remainingPool = totalConfirmedPaidCents;
  const openingBal = Math.max(0, Math.round(Number(openingBalanceCents || 0)));
  const openingPaidCents = Math.min(remainingPool, openingBal);
  remainingPool -= openingPaidCents;
  const openingUnpaidCents = Math.max(0, openingBal - openingPaidCents);

  const sorted = (Array.isArray(sessions) ? sessions : [])
    .filter(Boolean)
    .slice()
    .sort((a, b) => {
      const da = String(a.session_date || a.sessionDate || '');
      const db = String(b.session_date || b.sessionDate || '');
      if (da !== db) return da.localeCompare(db);
      const ta = String(a.start_time || a.startTime || '');
      const tb = String(b.start_time || b.startTime || '');
      if (ta !== tb) return ta.localeCompare(tb);
      const ca = String(a.created_at || a.createdAt || '');
      const cb = String(b.created_at || b.createdAt || '');
      if (ca !== cb) return ca.localeCompare(cb);
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

  const sessionPaymentMap = {};
  const sessionsWithPayment = [];
  let paidLessonsCount = 0;
  let unpaidLessonsCount = 0;
  let partialLessonsCount = 0;
  let noChargeSessionsCount = 0;
  let billableSessionsCount = 0;
  let sessionChargesCents = 0;

  for (const s of sorted) {
    const st = normalizeSessionStatus(s.status);
    const sid = String(s.id || '');
    const slotKey = (s.session_date || s.sessionDate || '') + '|' + String(s.series_schedule_id || s.schedule_slot_id || s.scheduleSlotId || '');
    const rawCharge = Math.max(0, Math.round(Number(s.charge_cents ?? s.chargeCents ?? 0) || 0));
    const isOverridden = Number(s.charge_overridden ?? s.chargeOverridden ?? 0) === 1;

    let effectiveChargeCents = 0;
    let paymentStatus = 'scheduled';
    let paidCents = 0;
    let unpaidCents = 0;
    let waived = false;

    if (st === 'scheduled') {
      effectiveChargeCents = 0;
      paymentStatus = 'scheduled';
    } else if (st === 'canceled') {
      effectiveChargeCents = 0;
      paymentStatus = 'no_charge';
      noChargeSessionsCount += 1;
    } else {
      if (st === 'completed' && rawCharge === 0 && !isOverridden && effectiveRateCents > 0) {
        effectiveChargeCents = effectiveRateCents;
      } else {
        effectiveChargeCents = rawCharge;
      }
      waived = isOverridden && effectiveChargeCents === 0;
      sessionChargesCents += effectiveChargeCents;
      if (effectiveChargeCents <= 0) {
        paymentStatus = 'no_charge';
        noChargeSessionsCount += 1;
      } else {
        billableSessionsCount += 1;
        if (remainingPool >= effectiveChargeCents) {
          paymentStatus = 'paid';
          paidCents = effectiveChargeCents;
          unpaidCents = 0;
          remainingPool -= effectiveChargeCents;
          paidLessonsCount += 1;
        } else if (remainingPool > 0) {
          paymentStatus = 'partial';
          paidCents = remainingPool;
          unpaidCents = effectiveChargeCents - remainingPool;
          remainingPool = 0;
          partialLessonsCount += 1;
          unpaidLessonsCount += 1;
        } else {
          paymentStatus = 'unpaid';
          paidCents = 0;
          unpaidCents = effectiveChargeCents;
          unpaidLessonsCount += 1;
        }
      }
    }

    const entry = {
      id: sid,
      status: st,
      effectiveChargeCents,
      paymentStatus,
      paidCents,
      unpaidCents,
      waived
    };
    if (sid) sessionPaymentMap[sid] = entry;
    if (slotKey && slotKey !== '|') sessionPaymentMap[slotKey] = entry;
    sessionsWithPayment.push({
      ...s,
      effectiveChargeCents,
      paymentStatus,
      paidCents,
      unpaidCents,
      waived
    });
  }

  return {
    totalConfirmedPaidCents,
    openingPaidCents,
    openingUnpaidCents,
    sessionChargesCents,
    creditCents: remainingPool,
    paidLessonsCount,
    unpaidLessonsCount,
    partialLessonsCount,
    noChargeSessionsCount,
    billableSessionsCount,
    sessionPaymentMap,
    sessionsWithPayment
  };
}

export function computeStudentLedgerSummary({
  studentRow = {},
  sessions = [],
  payments = [],
  paymentRequests = [],
  tutorPolicy = {}
}) {
  const tp = normalizeTutorBillingPolicy(tutorPolicy);
  const profile = safeJsonParse(studentRow.profile_json, {});
  const parsedFromProfile = parseRateStringToCents(profile.hourlyRate || '', tp.currency);
  const effectiveRateCents = Number(studentRow.lesson_rate_cents || 0) || parsedFromProfile.rateCents || tp.defaultRateCents || 0;
  const currency = String(studentRow.lesson_currency || parsedFromProfile.currency || tp.currency || 'USD').toUpperCase();

  let completedSessionsCount = 0;
  let canceledSessionsCount = 0;
  let noShowSessionsCount = 0;

  for (const s of (Array.isArray(sessions) ? sessions : [])) {
    if (!s) continue;
    const st = normalizeSessionStatus(s.status);
    if (st === 'completed') {
      completedSessionsCount += 1;
    } else if (st === 'canceled' || st === 'late_canceled') {
      canceledSessionsCount += 1;
    } else if (st === 'no_show') {
      noShowSessionsCount += 1;
    }
  }

  const openingTaught = Math.max(0, Math.round(Number(studentRow.opening_lessons_taught || 0)));
  const openingBalanceCents = Math.max(0, Math.round(Number(studentRow.opening_balance_cents || 0)));
  const fifo = computeFifoSessionLedger({
    sessions,
    payments,
    effectiveRateCents,
    openingBalanceCents
  });
  const lessonsTaught = openingTaught + completedSessionsCount;
  const totalChargesCents = openingBalanceCents + fifo.sessionChargesCents;
  const totalConfirmedPaidCents = fifo.totalConfirmedPaidCents;

  const balanceOwedCents = Math.max(0, totalChargesCents - totalConfirmedPaidCents);
  const lessonsOwed = effectiveRateCents > 0
    ? Math.round((balanceOwedCents / effectiveRateCents) * 100) / 100
    : 0;

  const normalizedReqs = (Array.isArray(paymentRequests) ? paymentRequests : []).map(r => ({
    id: r.id,
    studentId: r.student_id,
    lessonsCount: Number(r.lessons_count || 0),
    amountCents: Math.round(Number(r.amount_cents || 0)),
    currency: r.currency || currency,
    description: r.description || '',
    lineItems: safeJsonParse(r.line_items_json, []),
    coveredSessionIds: safeJsonParse(r.covered_session_ids_json, []),
    status: r.status || 'open',
    reportedMethod: r.reported_method || '',
    reportedByRole: r.reported_by_role || '',
    reportedNote: r.reported_note || '',
    reportedAt: r.reported_at || '',
    paidAt: r.paid_at || '',
    createdAt: r.created_at || ''
  }));

  const pendingConfirmationRequests = normalizedReqs.filter(r => r.status === 'pending_confirmation');
  const openRequests = normalizedReqs.filter(r => r.status === 'open');

  return {
    lessonsTaught,
    completedSessionsCount,
    canceledSessionsCount,
    noShowSessionsCount,
    effectiveRateCents,
    currency,
    totalChargesCents,
    totalConfirmedPaidCents,
    balanceOwedCents,
    creditCents: fifo.creditCents,
    paidLessonsCount: fifo.paidLessonsCount,
    unpaidLessonsCount: fifo.unpaidLessonsCount,
    partialLessonsCount: fifo.partialLessonsCount,
    noChargeSessionsCount: fifo.noChargeSessionsCount,
    billableSessionsCount: fifo.billableSessionsCount,
    sessionPaymentMap: fifo.sessionPaymentMap,
    lessonsOwed,
    openRequests,
    pendingConfirmationRequests,
    allRequests: normalizedReqs
  };
}

/**
 * Schema is managed via Wrangler D1 migrations (0001..0006+).
 * Keep export as a fast no-op so hot request paths never execute runtime DDL loops (C10).
 */
export async function ensureM142Schema(db) {
  if (!db || ensuredDbSet.has(db)) return;
  ensuredDbSet.add(db);
}
