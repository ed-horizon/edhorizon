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

export function formatInIST(dateInput: string | Date | null | undefined, formatStr?: string): string {
  if (!dateInput) return "";
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "";
  
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  
  const parts = formatter.formatToParts(date);
  const partMap = Object.fromEntries(parts.map(p => [p.type, p.value]));
  
  const month = partMap.month || "";
  const day = partMap.day || "";
  const hour = partMap.hour || "";
  const minute = partMap.minute || "";
  const dayPeriod = (partMap.dayPeriod || "").toLowerCase();
  
  if (formatStr === 'hh:mm a') {
    return `${hour}:${minute} ${dayPeriod}`;
  }
  
  return `${month} ${day}, ${hour}:${minute} ${dayPeriod}`;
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
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return "";
    
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
    
    const parts = formatter.formatToParts(d);
    const partMap = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return `${partMap.year}-${partMap.month}-${partMap.day}`;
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
    billing_month?: number | null;
    billing_year?: number | null;
    receipt_date?: string | null;
    created_at: string;
    subject_name?: string | null;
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
}

function getPreviousMonthYear(year: number, month: number): { year: number; month: number } {
    return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

function hasRenewalPaymentForCycle(
    subjectPayments: FeeAlertPaymentRecord[],
    thresholdDateStr: string,
    cycleEndYear: number,
    cycleEndMonth: number
): boolean {
    return subjectPayments.some(p => {
        const pDateStr = p.receipt_date
            ? String(p.receipt_date).slice(0, 10)
            : getLocalDateKey(p.created_at);

        if (thresholdDateStr && pDateStr && pDateStr >= thresholdDateStr) {
            return true;
        }

        const pYear = Number(p.billing_year);
        const pMonth = Number(p.billing_month);
        if (pYear && pMonth && cycleEndYear && cycleEndMonth) {
            if (pYear > cycleEndYear || (pYear === cycleEndYear && pMonth > cycleEndMonth)) {
                return true;
            }
        }
        return false;
    });
}

/**
 * Evaluate per-subject fee renewal alerts for a student based on the active
 * schedule/monthly cycle rather than all-time cumulative class vs payment counts.
 */
export function computeStudentFeeAlerts(
    student: FeeAlertStudentInput,
    completedPayments: FeeAlertPaymentRecord[],
    dismissedAlerts: string[],
    referenceDate: Date = new Date()
): AlertingSubjectSummary[] {
    const activeSubjects: FeeAlertSubjectConfig[] = [];
    const details = student.details;
    if (details) {
        activeSubjects.push({
            name: details.subject_name_1 || "Maths",
            classesPerMonth: Number(details.classes_per_month) || 12,
            fee: Number(details.monthly_fee) || Number(student.monthly_fee) || 4500
        });
        const extraSlots: [string | null | undefined, number | null | undefined, number | null | undefined][] = [
            [details.subject_name_2, details.classes_per_month_2, details.monthly_fee_2],
            [details.subject_name_3, details.classes_per_month_3, details.monthly_fee_3],
            [details.subject_name_4, details.classes_per_month_4, details.monthly_fee_4],
            [details.subject_name_5, details.classes_per_month_5, details.monthly_fee_5],
        ];
        for (const [name, classesPerMo, fee] of extraSlots) {
            if (name && Number(classesPerMo) > 0) {
                activeSubjects.push({
                    name,
                    classesPerMonth: Number(classesPerMo),
                    fee: Number(fee) || 0
                });
            }
        }
    } else {
        activeSubjects.push({
            name: "Maths",
            classesPerMonth: Number(student.classes_per_month) || 12,
            fee: Number(student.monthly_fee) || 4500
        });
    }

    const studentPayments = completedPayments.filter(p => p.student_id === student.id);
    const studentClasses = student.classes || [];

    const todayKey = getLocalDateKey(referenceDate);
    const [refYearStr, refMonthStr] = todayKey.split('-');
    const refYear = Number(refYearStr) || referenceDate.getFullYear();
    const refMonth = Number(refMonthStr) || (referenceDate.getMonth() + 1);
    const currMonthPrefix = `${refYear}-${String(refMonth).padStart(2, '0')}`;
    const prev = getPreviousMonthYear(refYear, refMonth);
    const prevMonthPrefix = `${prev.year}-${String(prev.month).padStart(2, '0')}`;

    const alertingSubjects: AlertingSubjectSummary[] = [];

    for (const sub of activeSubjects) {
        if (sub.classesPerMonth <= 0) continue;

        const matchingSchedule = (student.active_schedules || []).find(sch =>
            isSubjectMatch(sch.title || sch.subject || "", sub.name)
        ) || (activeSubjects.length === 1 ? student.active_schedule || null : null);

        const completedClassesForSub = studentClasses
            .filter(c => {
                if (c.status !== 'completed' || c.verification_status === 'rejected') return false;
                if (isSubjectMatch(c.title || "", sub.name)) return true;
                if (c.schedule_id && matchingSchedule && c.schedule_id === matchingSchedule.id) {
                    const isOtherSub = activeSubjects.some(
                        o => o.name !== sub.name && isSubjectMatch(c.title || "", o.name)
                    );
                    return !isOtherSub;
                }
                return activeSubjects.length === 1;
            })
            .sort((a, b) => getEpochMs(a.scheduled_at) - getEpochMs(b.scheduled_at));

        const subjectPayments = studentPayments.filter(p => {
            if (!p.subject_name) return true;
            return isSubjectMatch(p.subject_name, sub.name) || activeSubjects.length === 1;
        });

        const paymentsCount = subjectPayments.length;
        const totalPaidClasses = paymentsCount * sub.classesPerMonth;

        // Safeguard for unpaid students: alert as soon as >= 1 completed class is logged
        if (paymentsCount === 0) {
            if (completedClassesForSub.length >= 1) {
                const cycleKey = `${student.id}-${sub.name}-${matchingSchedule?.id || 'no-schedule'}-0`;
                if (dismissedAlerts.includes(cycleKey)) continue;

                const countInWindow = matchingSchedule?.start_date && matchingSchedule?.end_date
                    ? completedClassesForSub.filter(c => {
                        const d = getLocalDateKey(c.scheduled_at);
                        return d >= matchingSchedule.start_date! && d <= matchingSchedule.end_date!;
                    }).length
                    : completedClassesForSub.length;

                alertingSubjects.push({
                    name: sub.name,
                    completed: Math.max(1, countInWindow || completedClassesForSub.length),
                    limit: sub.classesPerMonth,
                    isLimitReached: true,
                    isNearLimit: false,
                    totalPaidClasses: 0,
                    paymentsCount: 0,
                    cycleKey,
                    subFee: sub.fee
                });
            }
            continue;
        }

        // Build candidate cycle windows (active schedule first, then current month / previous month for ad-hoc or unrenewed rollover)
        const candidateCycles: {
            classes: FeeAlertClassRecord[];
            endYear: number;
            endMonth: number;
            windowKey: string;
        }[] = [];

        let scheduleStartDate = "";
        let scheduleEndDate = "";
        if (matchingSchedule?.start_date && matchingSchedule?.end_date) {
            const startStr = matchingSchedule.start_date;
            const endStr = matchingSchedule.end_date;
            scheduleStartDate = startStr;
            scheduleEndDate = endStr;
            const [endY, endM] = endStr.split('-').map(Number);
            candidateCycles.push({
                classes: completedClassesForSub.filter(c => {
                    const d = getLocalDateKey(c.scheduled_at);
                    return d >= startStr && d <= endStr;
                }),
                endYear: endY || refYear,
                endMonth: endM || refMonth,
                windowKey: matchingSchedule.id || `${startStr}_${endStr}`
            });
        }

        const outsideScheduleMonthFilter = (c: FeeAlertClassRecord, prefix: string) => {
            const d = getLocalDateKey(c.scheduled_at);
            if (!d.startsWith(prefix)) return false;
            if (scheduleStartDate && scheduleEndDate) {
                return !(d >= scheduleStartDate && d <= scheduleEndDate);
            }
            return true;
        };

        candidateCycles.push({
            classes: completedClassesForSub.filter(c => outsideScheduleMonthFilter(c, currMonthPrefix)),
            endYear: refYear,
            endMonth: refMonth,
            windowKey: currMonthPrefix
        });

        candidateCycles.push({
            classes: completedClassesForSub.filter(c => outsideScheduleMonthFilter(c, prevMonthPrefix)),
            endYear: prev.year,
            endMonth: prev.month,
            windowKey: prevMonthPrefix
        });

        for (const cycle of candidateCycles) {
            const cycleCompleted = cycle.classes.length;
            if (cycleCompleted < sub.classesPerMonth - 1) continue;

            const thresholdIdx = Math.max(0, sub.classesPerMonth - 2);
            const thresholdClass = cycle.classes[thresholdIdx];
            const thresholdDateStr = thresholdClass ? getLocalDateKey(thresholdClass.scheduled_at) : "";

            if (hasRenewalPaymentForCycle(subjectPayments, thresholdDateStr, cycle.endYear, cycle.endMonth)) {
                continue;
            }

            const cycleKey = `${student.id}-${sub.name}-${cycle.windowKey}-${paymentsCount}`;
            if (dismissedAlerts.includes(cycleKey)) {
                break;
            }

            const isLimitReached = cycleCompleted >= sub.classesPerMonth;
            alertingSubjects.push({
                name: sub.name,
                completed: cycleCompleted,
                limit: sub.classesPerMonth,
                isLimitReached,
                isNearLimit: !isLimitReached,
                totalPaidClasses,
                paymentsCount,
                cycleKey,
                subFee: sub.fee
            });
            break;
        }
    }

    return alertingSubjects;
}
