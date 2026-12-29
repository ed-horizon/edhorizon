import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getEpochMs(dateInput: string | Date | null | undefined): number {
  if (!dateInput) return 0;
  if (dateInput instanceof Date) return dateInput.getTime();
  let str = String(dateInput).trim();
  if (!str) return 0;
  str = str.replace(' ', 'T');
  const hasTimezone = str.includes('Z') || str.includes('+') || (str.lastIndexOf('-') > 10);
  if (!hasTimezone) {
    str += '+05:30';
  }
  const ms = new Date(str).getTime();
  return isNaN(ms) ? 0 : ms;
}

export function formatTime12Hour(timeStr: string | null | undefined): string {
  if (!timeStr) return "";
  const parts = timeStr.split(":");
  if (parts.length < 2) return timeStr;
  const hoursStr = parts[0];
  const minutesStr = parts[1];
  const hours = parseInt(hoursStr, 10);
  const minutes = parseInt(minutesStr, 10);
  if (isNaN(hours) || isNaN(minutes)) return timeStr;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  const displayMinutes = minutesStr.padStart(2, '0');
  return `${displayHours}:${displayMinutes} ${ampm}`;
}

export function ensureAbsoluteUrl(url: string | null | undefined): string {
  if (!url) return "";
  const cleanUrl = url.trim();
  if (/^https?:\/\//i.test(cleanUrl)) {
    return cleanUrl;
  }
  return `https://${cleanUrl}`;
}

export function getRoleDisplayName(role: string | null | undefined, name?: string | null): string {
  if (name) return name;
  if (!role) return "Staff";
  const mapping: Record<string, string> = {
    teacher: "Tutor",
    operations: "Operations",
    hr: "HR",
    admin: "Admin",
    super_admin: "Super Admin",
    student: "Student",
    parent: "Parent"
  };
  return mapping[role.toLowerCase()] || role;
}

export function formatClassTitle(title: string | null | undefined): { title: string; isCompensation: boolean } {
  if (!title) return { title: "", isCompensation: false };
  const isCompensation = title.includes("[Compensation]");
  const cleanTitle = title.replace(/\s*\[Compensation\]\s*/g, " ").replace(/\s+$/, "").trim();
  return { title: cleanTitle, isCompensation };
}

export function parseStudentIdAndMobile(customIdStr: string | null | undefined): { studentId: string; mobileNumber: string } {
  if (!customIdStr) return { studentId: "", mobileNumber: "" };
  const str = customIdStr.trim();
  if (str.startsWith("{")) {
    try {
      const parsed = JSON.parse(str);
      return {
        studentId: parsed.id || "",
        mobileNumber: parsed.mobile || ""
      };
    } catch (e) {
      // Fallback if parsing fails
    }
  }
  if (str.includes("|")) {
    const parts = str.split("|");
    return {
      studentId: parts[0] || "",
      mobileNumber: parts[1] || ""
    };
  }
  return { studentId: str, mobileNumber: "" };
}

export function formatStudentIdAndMobile(studentId: string | null | undefined, mobileNumber: string | null | undefined): string {
  return JSON.stringify({
    id: (studentId || "").trim(),
    mobile: (mobileNumber || "").trim()
  });
}

export function parseDescription(description: string | null | undefined): { studentId: string; cleanDescription: string } {
  if (!description) return { studentId: "", cleanDescription: "" };
  const str = description.trim();
  const match = str.match(/^\[student_id:([^\]]+)\]\s*([\s\S]*)/);
  if (match) {
    return {
      studentId: match[1].trim(),
      cleanDescription: match[2].trim()
    };
  }
  return { studentId: "", cleanDescription: str };
}

export function formatDescription(studentId: string | null | undefined, description: string | null | undefined): string {
  return `[student_id:${(studentId || "").trim()}] ${(description || "").trim()}`;
}

export const IST_TIMEZONE = 'Asia/Kolkata';
export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export interface ZonedDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  monthShort: string;
  monthLong: string;
  weekdayShort: string;
  weekdayLong: string;
  hour12: string;
  minuteStr: string;
  dayPeriod: string;
  dateKey: string;
  timeHHMM: string;
}

export function getDateTimePartsInZone(
  dateInput: string | Date = new Date(),
  timeZone?: string
): ZonedDateTimeParts | null {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return null;

  const opts24: Intl.DateTimeFormatOptions = {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  };
  const optsDisplay: Intl.DateTimeFormatOptions = {
    ...(timeZone ? { timeZone } : {}),
    month: 'short',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  };
  const optsLong: Intl.DateTimeFormatOptions = {
    ...(timeZone ? { timeZone } : {}),
    month: 'long',
    weekday: 'long'
  };

  const p24 = Object.fromEntries(new Intl.DateTimeFormat('en-US', opts24).formatToParts(date).map(p => [p.type, p.value]));
  const pDisp = Object.fromEntries(new Intl.DateTimeFormat('en-US', optsDisplay).formatToParts(date).map(p => [p.type, p.value]));
  const pLong = Object.fromEntries(new Intl.DateTimeFormat('en-US', optsLong).formatToParts(date).map(p => [p.type, p.value]));

  const year = Number(p24.year);
  const month = Number(p24.month);
  const day = Number(p24.day);
  const hour = (Number(p24.hour) || 0) % 24;
  const minute = Number(p24.minute) || 0;
  const dateKey = `${p24.year}-${p24.month}-${p24.day}`;
  const timeHHMM = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    monthShort: pDisp.month || "",
    monthLong: pLong.month || pDisp.month || "",
    weekdayShort: pDisp.weekday || "",
    weekdayLong: pLong.weekday || pDisp.weekday || "",
    hour12: pDisp.hour || "12",
    minuteStr: pDisp.minute || String(minute).padStart(2, '0'),
    dayPeriod: (pDisp.dayPeriod || "").toUpperCase(),
    dateKey,
    timeHHMM
  };
}

export function getIstDateTimeParts(dateInput: string | Date = new Date()): ZonedDateTimeParts {
  return (
    getDateTimePartsInZone(dateInput, IST_TIMEZONE) || {
      year: 1970,
      month: 1,
      day: 1,
      hour: 0,
      minute: 0,
      monthShort: "Jan",
      monthLong: "January",
      weekdayShort: "Thu",
      weekdayLong: "Thursday",
      hour12: "12",
      minuteStr: "00",
      dayPeriod: "AM",
      dateKey: "",
      timeHHMM: "00:00"
    }
  );
}

/**
 * Exact UTC boundaries for a calendar month in IST (1st 00:00:00.000 IST to next 1st 00:00:00.000 IST).
 */
export function getIstMonthUtcBounds(year: number, month: number): { startUtcIso: string; endUtcIso: string } {
  const startUtcMs = Date.UTC(year, month - 1, 1, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(year, month, 1, 0, 0, 0, 0) - IST_OFFSET_MS;
  return {
    startUtcIso: new Date(startUtcMs).toISOString(),
    endUtcIso: new Date(endUtcMs).toISOString()
  };
}

/**
 * Parse a YYYY-MM-DD date and HH:mm[:ss] wall time explicitly in IST (+05:30) and return a UTC ISO string.
 */
export function parseIstDateTimeToUtcIso(dateStr: string, timeStr: string = "00:00"): string {
  const cleanDate = (dateStr || "").trim();
  const rawParts = (timeStr || "00:00").trim().split(':');
  const hh = (rawParts[0] || "00").padStart(2, '0');
  const mm = (rawParts[1] || "00").padStart(2, '0');
  const ss = (rawParts[2] || "00").padStart(2, '0');
  const d = new Date(`${cleanDate}T${hh}:${mm}:${ss}+05:30`);
  if (isNaN(d.getTime())) return "";
  return d.toISOString();
}

/**
 * Format an ISO/Date value as YYYY-MM-DDTHH:mm in IST for datetime-local inputs.
 */
export function toIstDateTimeLocalInput(dateInput: string | Date): string {
  const parts = getDateTimePartsInZone(dateInput, IST_TIMEZONE);
  if (!parts || !parts.dateKey) return "";
  return `${parts.dateKey}T${parts.timeHHMM}`;
}

export function formatDateTimeInZone(
  dateInput: string | Date | null | undefined,
  formatStr: string = 'MMM dd, hh:mm a',
  timeZone: string | undefined = IST_TIMEZONE
): string {
  if (!dateInput) return "";
  const p = getDateTimePartsInZone(dateInput, timeZone);
  if (!p) return "";
  const dayPadded = String(p.day).padStart(2, '0');
  const time12 = `${p.hour12}:${p.minuteStr} ${p.dayPeriod}`;

  switch (formatStr) {
    case 'hh:mm a':
      return time12;
    case 'MMM dd':
      return `${p.monthShort} ${dayPadded}`;
    case 'MMM dd, yyyy':
    case 'PPP':
      return `${p.monthShort} ${dayPadded}, ${p.year}`;
    case 'EEE, MMM dd':
      return `${p.weekdayShort}, ${p.monthShort} ${dayPadded}`;
    case 'EEEE, MMM dd':
      return `${p.weekdayLong}, ${p.monthShort} ${dayPadded}`;
    case 'd MMM, EEE':
      return `${p.day} ${p.monthShort}, ${p.weekdayShort}`;
    case 'MMM yyyy':
      return `${p.monthShort} ${p.year}`;
    case 'MMMM yyyy':
      return `${p.monthLong} ${p.year}`;
    case 'MMM dd, yyyy hh:mm a':
      return `${p.monthShort} ${dayPadded}, ${p.year} ${time12}`;
    case 'MMM dd, hh:mm a':
    default:
      return `${p.monthShort} ${dayPadded}, ${time12}`;
  }
}

export function formatInIST(dateInput: string | Date | null | undefined, formatStr?: string): string {
  if (!dateInput) return "";
  if (formatStr && formatStr !== 'hh:mm a') {
    return formatDateTimeInZone(dateInput, formatStr, IST_TIMEZONE);
  }
  const p = getDateTimePartsInZone(dateInput, IST_TIMEZONE);
  if (!p) return "";
  const dayPadded = String(p.day).padStart(2, '0');
  const timeLower = `${p.hour12}:${p.minuteStr} ${p.dayPeriod.toLowerCase()}`;
  if (formatStr === 'hh:mm a') return timeLower;
  return `${p.monthShort} ${dayPadded}, ${timeLower}`;
}

export function isViewerInIst(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return true;
  } catch {
    // Fallback to offset check
  }
  return new Date().getTimezoneOffset() === -330;
}

/**
 * Option 2 display formatter for student/parent views:
 * - In India (IST): renders canonical IST time/date.
 * - Outside India (e.g. USA): renders browser local time/date alongside the IST reference.
 */
export function formatStudentDisplayDateTime(
  dateInput: string | Date | null | undefined,
  showDualTimezone: boolean,
  formatStr: 'hh:mm a' | 'MMM dd' | 'MMM dd, hh:mm a' | 'MMM dd, yyyy' = 'hh:mm a',
  viewerTimeZone?: string
): string {
  if (!dateInput) return "";
  const istLabel = formatDateTimeInZone(dateInput, formatStr, IST_TIMEZONE);
  if (!showDualTimezone) return istLabel;

  const localParts = getDateTimePartsInZone(dateInput, viewerTimeZone);
  const istParts = getDateTimePartsInZone(dateInput, IST_TIMEZONE);
  if (!localParts || !istParts) return istLabel;

  const localLabel = formatDateTimeInZone(dateInput, formatStr, viewerTimeZone);
  const sameDay = localParts.dateKey === istParts.dateKey;

  if (formatStr === 'hh:mm a') {
    const localDate = formatDateTimeInZone(dateInput, 'MMM dd', viewerTimeZone);
    const istDate = formatDateTimeInZone(dateInput, 'MMM dd', IST_TIMEZONE);
    return sameDay
      ? `${localLabel} (${istLabel} IST)`
      : `${localLabel}, ${localDate} (${istLabel} IST, ${istDate})`;
  }

  return `${localLabel} (${istLabel} IST)`;
}

export function isSubjectMatch(classTitle: string, subjectName: string): boolean {
  const title = (classTitle || "").toLowerCase().trim();
  const subject = (subjectName || "").toLowerCase().trim();
  if (!title || !subject) return false;
  if (title.includes(subject) || subject.includes(title)) return true;
  
  // Math variations
  const isMathTitle = title.includes("math") || title.includes("algebra") || title.includes("geometry") || title.includes("mathematics");
  const isMathSubject = subject.includes("math") || subject.includes("mathematics");
  if (isMathTitle && isMathSubject) return true;

  // Science variations
  const isScienceTitle = title.includes("science") || title.includes("physics") || title.includes("chemistry") || title.includes("biology") || title.includes("evs");
  const isScienceSubject = subject.includes("science") || subject.includes("physics") || subject.includes("chemistry") || subject.includes("biology") || subject.includes("evs");
  if (isScienceTitle && isScienceSubject) return true;

  // Hindi variations
  const isHindiTitle = title.includes("hindi");
  const isHindiSubject = subject.includes("hindi");
  if (isHindiTitle && isHindiSubject) return true;

  // English variations
  const isEnglishTitle = title.includes("english");
  const isEnglishSubject = subject.includes("english");
  if (isEnglishTitle && isEnglishSubject) return true;

  // Coding/AI variations
  const isCodingTitle = title.includes("ai") || title.includes("coding") || title.includes("python") || title.includes("scratch") || title.includes("java");
  const isCodingSubject = subject.includes("ai") || subject.includes("coding");
  if (isCodingTitle && isCodingSubject) return true;

  return false;
}

export function getLocalDateKey(dateInput: string | Date): string {
    return getDateTimePartsInZone(dateInput, IST_TIMEZONE)?.dateKey || "";
}

const registerCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: 'base'
});

/** Compare student register numbers (e.g. edh200, edh201) in natural numeric order, placing missing IDs last. */
export function compareRegisterNumbers(
    aCustomId: string | null | undefined,
    bCustomId: string | null | undefined,
    direction: 'asc' | 'desc' = 'asc',
    fallbackNameA?: string | null,
    fallbackNameB?: string | null
): number {
    const idA = parseStudentIdAndMobile(aCustomId).studentId.trim();
    const idB = parseStudentIdAndMobile(bCustomId).studentId.trim();

    if (!idA && !idB) {
        return (fallbackNameA || "").localeCompare(fallbackNameB || "", undefined, { sensitivity: 'base' });
    }
    if (!idA) return 1;
    if (!idB) return -1;

    const normA = idA.replace(/[\s_-]+/g, '');
    const normB = idB.replace(/[\s_-]+/g, '');

    const cmp = registerCollator.compare(normA, normB);
    if (cmp !== 0) {
        return direction === 'asc' ? cmp : -cmp;
    }

    return (fallbackNameA || "").localeCompare(fallbackNameB || "", undefined, { sensitivity: 'base' });
}

export interface FeeAlertSubjectConfig {
    name: string;
    classesPerMonth: number;
    fee: number;
}

export interface FeeAlertClassRecord {
    status?: string | null;
    verification_status?: string | null;
    schedule_id?: string | null;
    title?: string | null;
    scheduled_at: string;
}

export interface FeeAlertScheduleRecord {
    id: string;
    title?: string | null;
    subject?: string | null;
    start_date?: string | null;
    end_date?: string | null;
}

export interface FeeAlertPaymentRecord {
    student_id: string;
    amount?: number | string | null;
    billing_month?: number | null;
    billing_year?: number | null;
    receipt_date?: string | null;
    created_at: string;
    subject_name?: string | null;
    receipt_number?: string | null;
    status?: string | null;
}

export interface FeeAlertStudentInput {
    id: string;
    monthly_fee?: number | null;
    classes_per_month?: number | null;
    active_schedule?: FeeAlertScheduleRecord | null;
    active_schedules?: FeeAlertScheduleRecord[] | null;
    classes?: FeeAlertClassRecord[] | null;
    details?: {
        subject_name_1?: string | null;
        classes_per_month?: number | null;
        monthly_fee?: number | null;
        subject_name_2?: string | null;
        classes_per_month_2?: number | null;
        monthly_fee_2?: number | null;
        subject_name_3?: string | null;
        classes_per_month_3?: number | null;
        monthly_fee_3?: number | null;
        subject_name_4?: string | null;
        classes_per_month_4?: number | null;
        monthly_fee_4?: number | null;
        subject_name_5?: string | null;
        classes_per_month_5?: number | null;
        monthly_fee_5?: number | null;
    } | null;
}

export interface AlertingSubjectSummary {
    name: string;
    completed: number;
    limit: number;
    isLimitReached: boolean;
    isNearLimit: boolean;
    totalPaidClasses: number;
    paymentsCount: number;
    cycleKey: string;
    subFee: number;
    anchorDate?: string | null;
    lastPaymentDate?: string | null;
    lastPaymentAmount?: number | null;
    lastPaymentBillingMonth?: number | null;
    lastPaymentBillingYear?: number | null;
    lastPaymentReceiptNumber?: string | null;
    lastPaymentSubject?: string | null;
    pendingPaymentCount?: number;
}

const KNOWN_SUBJECT_PATTERNS: RegExp[] = [
    /\b(math|maths|mathematics|algebra|geometry|arithmetic)\b/i,
    /\b(science|physics|chemistry|biology|evs)\b/i,
    /\b(hindi)\b/i,
    /\b(english)\b/i,
    /\b(tamil)\b/i,
    /\b(kannada)\b/i,
    /\b(telugu)\b/i,
    /\b(malayalam)\b/i,
    /\b(sanskrit)\b/i,
    /\b(french|german|spanish)\b/i,
    /\b(social|history|geography|civics)\b/i,
    /\b(coding|python|scratch|java|ai)\b/i,
    /\b(abacus|guitar|piano|music)\b/i,
];

function isKnownDifferentSubject(classTitle: string, subjectName: string): boolean {
    if (!classTitle || isSubjectMatch(classTitle, subjectName)) return false;
    return KNOWN_SUBJECT_PATTERNS.some((re) => re.test(classTitle) && !re.test(subjectName));
}

export function getStudentEnrolledSubjects(student: {
    monthly_fee?: number | null;
    classes_per_month?: number | null;
    details?: FeeAlertStudentInput["details"];
}): FeeAlertSubjectConfig[] {
    const activeSubjects: FeeAlertSubjectConfig[] = [];
    const details = student.details;
    if (details) {
        const primaryName = (details.subject_name_1 || "Maths").trim() || "Maths";
        activeSubjects.push({
            name: primaryName,
            classesPerMonth: Number(details.classes_per_month) || 12,
            fee: Number(details.monthly_fee) || Number(student.monthly_fee) || 4500,
        });
        const extraSlots: [string | null | undefined, number | null | undefined, number | null | undefined][] = [
            [details.subject_name_2, details.classes_per_month_2, details.monthly_fee_2],
            [details.subject_name_3, details.classes_per_month_3, details.monthly_fee_3],
            [details.subject_name_4, details.classes_per_month_4, details.monthly_fee_4],
            [details.subject_name_5, details.classes_per_month_5, details.monthly_fee_5],
        ];
        for (const [name, classesPerMo, fee] of extraSlots) {
            const cleanName = (name || "").trim();
            if (cleanName && Number(classesPerMo) > 0) {
                activeSubjects.push({
                    name: cleanName,
                    classesPerMonth: Number(classesPerMo),
                    fee: Number(fee) || 0,
                });
            }
        }
    } else {
        activeSubjects.push({
            name: "Maths",
            classesPerMonth: Number(student.classes_per_month) || 12,
            fee: Number(student.monthly_fee) || 4500,
        });
    }
    return activeSubjects;
}

export function doesPaymentMatchSubject(
    payment: Pick<FeeAlertPaymentRecord, "subject_name">,
    subjectName: string,
    activeSubjectsCount: number
): boolean {
    const raw = (payment.subject_name || "").trim();
    if (!raw) return true;

    const lower = raw.toLowerCase();
    if (lower === "all" || lower === "all subjects" || lower.includes("all subjects")) {
        return true;
    }

    if (isSubjectMatch(raw, subjectName)) {
        return true;
    }

    const tokens = raw.split(/[,&/+;]+/).map((t) => t.trim()).filter(Boolean);
    if (tokens.some((token) => isSubjectMatch(token, subjectName))) {
        return true;
    }

    // Legacy fallback: single-subject students whose older receipt was saved under a wrong default subject
    return activeSubjectsCount === 1;
}

function getPaymentEffectiveDateKey(payment: FeeAlertPaymentRecord): string {
    return payment.receipt_date
        ? String(payment.receipt_date).slice(0, 10)
        : getLocalDateKey(payment.created_at);
}

/**
 * Evaluate per-subject fee renewal alerts using a payment-anchored cycle ledger:
 * completed, non-rejected classes for a subject are counted strictly from the
 * effective date of the latest completed payment (or start of a consecutive
 * prepaid block with zero classes between receipts).
 */
export function computeStudentFeeAlerts(
    student: FeeAlertStudentInput,
    completedPayments: FeeAlertPaymentRecord[],
    dismissedAlerts: string[],
    _referenceDate: Date = new Date(),
    pendingPayments: FeeAlertPaymentRecord[] = []
): AlertingSubjectSummary[] {
    void _referenceDate;
    const activeSubjects = getStudentEnrolledSubjects(student);
    const studentPayments = completedPayments.filter((p) => p.student_id === student.id);
    const studentPendingPayments = pendingPayments.filter((p) => p.student_id === student.id);
    const studentClasses = student.classes || [];

    const alertingSubjects: AlertingSubjectSummary[] = [];

    for (const sub of activeSubjects) {
        if (sub.classesPerMonth <= 0) continue;

        const matchingSchedule = (student.active_schedules || []).find((sch) =>
            isSubjectMatch(sch.title || sch.subject || "", sub.name)
        ) || (activeSubjects.length === 1 ? student.active_schedule || null : null);

        const completedClassesForSub = studentClasses
            .filter((c) => {
                if (c.status !== "completed" || c.verification_status === "rejected") return false;
                if (isSubjectMatch(c.title || "", sub.name)) return true;
                if (c.schedule_id && matchingSchedule && c.schedule_id === matchingSchedule.id) {
                    const isOtherSub = activeSubjects.some(
                        (o) => o.name !== sub.name && isSubjectMatch(c.title || "", o.name)
                    );
                    return !isOtherSub;
                }
                return activeSubjects.length === 1 && !isKnownDifferentSubject(c.title || "", sub.name);
            })
            .sort((a, b) => getEpochMs(a.scheduled_at) - getEpochMs(b.scheduled_at));

        const subjectPayments = studentPayments
            .filter((p) => doesPaymentMatchSubject(p, sub.name, activeSubjects.length))
            .sort((a, b) => {
                const dateCmp = getPaymentEffectiveDateKey(a).localeCompare(getPaymentEffectiveDateKey(b));
                if (dateCmp !== 0) return dateCmp;
                return getEpochMs(a.created_at) - getEpochMs(b.created_at);
            });

        const pendingForSub = studentPendingPayments.filter((p) =>
            doesPaymentMatchSubject(p, sub.name, activeSubjects.length)
        );

        const paymentsCount = subjectPayments.length;
        const totalPaidClasses = paymentsCount * sub.classesPerMonth;

        // No completed payment yet: alert only when approaching or reaching the class limit
        // (avoids falsely labeling early classes like 1/12 or 4/20 as "Completed all classes").
        if (paymentsCount === 0) {
            const count = completedClassesForSub.length;
            const threshold = Math.max(1, sub.classesPerMonth - 1);
            if (count < threshold) continue;

            const cycleKey = `${student.id}-${sub.name}-unpaid-${sub.classesPerMonth}`;
            if (dismissedAlerts.includes(cycleKey)) continue;

            const isLimitReached = count >= sub.classesPerMonth;
            alertingSubjects.push({
                name: sub.name,
                completed: count,
                limit: sub.classesPerMonth,
                isLimitReached,
                isNearLimit: !isLimitReached,
                totalPaidClasses: 0,
                paymentsCount: 0,
                cycleKey,
                subFee: sub.fee,
                anchorDate: null,
                lastPaymentDate: null,
                lastPaymentAmount: null,
                lastPaymentBillingMonth: null,
                lastPaymentBillingYear: null,
                lastPaymentReceiptNumber: null,
                lastPaymentSubject: null,
                pendingPaymentCount: pendingForSub.length,
            });
            continue;
        }

        // Group consecutive tail payments with zero completed classes between them
        // (within 45 days) as a single prepaid multi-cycle block.
        let tailIdx = subjectPayments.length - 1;
        const latestPayment = subjectPayments[tailIdx];
        let anchorDate = getPaymentEffectiveDateKey(latestPayment);
        let prepaidCycles = 1;

        while (tailIdx > 0) {
            const prevPayment = subjectPayments[tailIdx - 1];
            const prevDate = getPaymentEffectiveDateKey(prevPayment);
            if (!prevDate || !anchorDate) break;

            const classesBetween = completedClassesForSub.filter((c) => {
                const classKey = getLocalDateKey(c.scheduled_at);
                return classKey >= prevDate && classKey < anchorDate;
            }).length;

            const diffDays = (Date.parse(`${anchorDate}T00:00:00Z`) - Date.parse(`${prevDate}T00:00:00Z`)) / (24 * 60 * 60 * 1000);
            if (classesBetween === 0 && diffDays >= 0 && diffDays <= 45) {
                prepaidCycles += 1;
                anchorDate = prevDate;
                tailIdx -= 1;
            } else {
                break;
            }
        }

        const cycleLimit = prepaidCycles * sub.classesPerMonth;
        const completedSinceAnchor = anchorDate
            ? completedClassesForSub.filter((c) => getLocalDateKey(c.scheduled_at) >= anchorDate).length
            : completedClassesForSub.length;

        const alertThreshold = Math.max(1, cycleLimit - 1);
        if (completedSinceAnchor < alertThreshold) continue;

        const cycleKey = `${student.id}-${sub.name}-${anchorDate || "no-date"}-${paymentsCount}`;
        if (dismissedAlerts.includes(cycleKey)) continue;

        const isLimitReached = completedSinceAnchor >= cycleLimit;
        alertingSubjects.push({
            name: sub.name,
            completed: completedSinceAnchor,
            limit: cycleLimit,
            isLimitReached,
            isNearLimit: !isLimitReached,
            totalPaidClasses,
            paymentsCount,
            cycleKey,
            subFee: sub.fee,
            anchorDate: anchorDate || null,
            lastPaymentDate: getPaymentEffectiveDateKey(latestPayment) || null,
            lastPaymentAmount: latestPayment.amount !== undefined && latestPayment.amount !== null ? Number(latestPayment.amount) : null,
            lastPaymentBillingMonth: latestPayment.billing_month ?? null,
            lastPaymentBillingYear: latestPayment.billing_year ?? null,
            lastPaymentReceiptNumber: latestPayment.receipt_number ?? null,
            lastPaymentSubject: latestPayment.subject_name ?? null,
            pendingPaymentCount: pendingForSub.length,
        });
    }

    return alertingSubjects;
}
