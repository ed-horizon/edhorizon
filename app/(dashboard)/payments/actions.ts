'use server';

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getIstDateTimeParts, getLocalDateKey, parseStudentIdAndMobile } from "@/lib/utils";
import { parseReceiptDateYearMonth, resolveManualPaymentPeriod } from "@/lib/payment-date";

async function fetchStudentPaymentSnapshot(studentId: string) {
    const adminClient = createAdminClient();
    const [{ data: profile }, { data: details }] = await Promise.all([
        adminClient.from('profiles').select('id, full_name').eq('id', studentId).maybeSingle(),
        adminClient.from('student_details').select(`
            custom_student_id,
            subject_name_1, classes_per_month,
            subject_name_2, classes_per_month_2,
            subject_name_3, classes_per_month_3,
            subject_name_4, classes_per_month_4,
            subject_name_5, classes_per_month_5
        `).eq('id', studentId).maybeSingle(),
    ]);

    if (!profile) return null;

    const registerId = parseStudentIdAndMobile(details?.custom_student_id).studentId.trim() || null;
    const subjects: string[] = [];
    const primary = (details?.subject_name_1 || "").trim();
    if (primary) subjects.push(primary);
    const extras: [string | null | undefined, number | null | undefined][] = [
        [details?.subject_name_2, details?.classes_per_month_2],
        [details?.subject_name_3, details?.classes_per_month_3],
        [details?.subject_name_4, details?.classes_per_month_4],
        [details?.subject_name_5, details?.classes_per_month_5],
    ];
    for (const [name, classesPerMo] of extras) {
        const clean = (name || "").trim();
        if (clean && Number(classesPerMo) > 0) subjects.push(clean);
    }

    return {
        studentName: profile.full_name?.trim() || null,
        studentRegisterId: registerId,
        defaultSubject: subjects[0] || "Maths",
        combinedSubjects: subjects.length > 0 ? subjects.join(", ") : null,
    };
}

type TeacherRelation = {
    staff_details?: { status?: string } | Array<{ status?: string }>;
};

function isLockedTeacherRelation(teacher: unknown) {
    const relation = Array.isArray(teacher) ? teacher[0] : teacher;
    if (!relation || typeof relation !== "object") return false;

    const typedRelation = relation as TeacherRelation;
    const staffDetails = Array.isArray(typedRelation.staff_details)
        ? typedRelation.staff_details[0]
        : typedRelation.staff_details;
    return staffDetails?.status === "locked";
}

function hasLockedAssignedTeacher(studentDetails: unknown) {
    if (!studentDetails || typeof studentDetails !== "object") return false;
    const assignments = studentDetails as Record<string, unknown>;

    return [
        assignments.assigned_teacher,
        assignments.assigned_teacher_2,
        assignments.assigned_teacher_3,
        assignments.assigned_teacher_4,
        assignments.assigned_teacher_5,
    ].some(isLockedTeacherRelation);
}

// Helper to check if user has Operations or Super Admin role
async function checkManagerRole() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { isManager: false, userId: null };

    const adminClient = createAdminClient();
    const { data: profile } = await adminClient
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

    const isManager = profile?.role === 'operations' || profile?.role === 'super_admin';
    return { isManager, userId: user.id };
}

// Helper: Generate chronological sequential receipt number starting at EDH400
export async function generateNextReceiptNumber() {
    const adminClient = createAdminClient();
    const { data, error } = await adminClient
        .from('payments')
        .select('receipt_number')
        .like('receipt_number', 'EDH%');

    if (error) {
        console.error("Error fetching receipt numbers for sequential generation:", error);
        return 'EDH400';
    }

    let maxNum = 399; // So the first generated one is EDH400
    if (data && data.length > 0) {
        for (const row of data) {
            const receipt = row.receipt_number;
            if (receipt && receipt.startsWith('EDH')) {
                const numStr = receipt.substring(3);
                if (/^\d+$/.test(numStr)) {
                    const num = parseInt(numStr, 10);
                    if (num > maxNum) {
                        maxNum = num;
                    }
                }
            }
        }
    }

    return `EDH${maxNum + 1}`;
}

// 1. Create a payment record (triggered by student)
export async function createPaymentRecord(payload: {
    amount: number;
    month: number;
    year: number;
    method: 'razorpay' | 'upi_qr';
    transactionId?: string;
    subjectName?: string;
    notes?: string;
    receiptDate?: string;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const isCompleted = payload.method === 'razorpay';
    const status = isCompleted ? 'completed' : 'pending';
    const istToday = getIstDateTimeParts();
    const { billingMonth, billingYear, receiptDate } = resolveManualPaymentPeriod(
        payload.receiptDate || istToday.dateKey,
        payload.month,
        payload.year,
        istToday
    );

    const snapshot = await fetchStudentPaymentSnapshot(user.id);
    const resolvedSubject = payload.subjectName?.trim()
        || snapshot?.combinedSubjects
        || snapshot?.defaultSubject
        || null;
    
    // Generate a unique receipt number for completed payments
    let receiptNumber = null;
    if (isCompleted) {
        receiptNumber = await generateNextReceiptNumber();
    }

    const { data: payment, error } = await supabase
        .from('payments')
        .insert({
            student_id: user.id,
            amount: payload.amount,
            billing_month: billingMonth,
            billing_year: billingYear,
            payment_method: payload.method,
            transaction_id: payload.transactionId || null,
            status,
            receipt_number: receiptNumber,
            subject_name: resolvedSubject,
            receipt_date: receiptDate,
            student_name: snapshot?.studentName || null,
            student_register_id: snapshot?.studentRegisterId || null,
            notes: payload.notes?.trim() || (payload.method === 'upi_qr' ? 'Student-submitted UPI receipt' : 'Online Razorpay payment'),
        })
        .select()
        .single();

    if (error) {
        console.error("Error creating payment record:", error);
        return { success: false, error: error.message };
    }

    // If Razorpay payment is completed immediately, activate student classes
    if (isCompleted) {
        const activateRes = await activateStudentClasses(user.id);
        if (!activateRes.success) {
            return { success: true, warning: "Payment recorded, but failed to update class scheduling details automatically.", payment };
        }
    }

    revalidatePath('/(dashboard)/student');
    return { success: true, payment };
}

// 2. Fetch payments for current student
export async function getStudentPayments() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('student_id', user.id)
        .order('created_at', { ascending: false });

    if (error) {
        console.error("Error fetching student payments:", error);
        return [];
    }

    return data || [];
}

// 3. Fetch pending payments for Operations / Super Admin
export async function getPendingPayments() {
    const { isManager, userId } = await checkManagerRole();
    if (!isManager) {
        throw new Error("Unauthorized: Only Operations and Super Admin can view pending payments.");
    }

    const supabase = await createClient();
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId || '')
        .single();
    const currentUserRole = profile?.role || 'student';

    const { data, error } = await supabase
        .from('payments')
        .select(`
            *,
            student:profiles!student_id(
                full_name, 
                email,
                student_details!student_details_id_fkey(
                    status,
                    custom_student_id,
                    assigned_teacher:profiles!student_details_assigned_teacher_id_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_2:profiles!student_details_assigned_teacher_id_2_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_3:profiles!student_details_assigned_teacher_id_3_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_4:profiles!student_details_assigned_teacher_id_4_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_5:profiles!student_details_assigned_teacher_id_5_fkey(
                        staff_details (status)
                    )
                )
            )
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

    if (error) {
        console.error("Error fetching pending payments:", error);
        return [];
    }

    const filtered = (data || []).filter((p: any) => {
        const details = Array.isArray(p.student?.student_details) ? p.student?.student_details[0] : p.student?.student_details;
        
        // Hide inactive students
        if (details?.status === 'inactive') return false;

        if (currentUserRole === 'super_admin') return true;
        return !hasLockedAssignedTeacher(details);
    });

    return filtered;
}

// 3b. Fetch all payments (completed, pending, failed) for Operations / Super Admin
export async function getAllPayments() {
    const { isManager, userId } = await checkManagerRole();
    if (!isManager) {
        throw new Error("Unauthorized: Only Operations and Super Admin can view all payments.");
    }

    const supabase = await createClient();
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId || '')
        .single();
    const currentUserRole = profile?.role || 'student';

    const { data, error } = await supabase
        .from('payments')
        .select(`
            *,
            student:profiles!student_id(
                full_name, 
                email,
                student_details!student_details_id_fkey(
                    status,
                    custom_student_id,
                    assigned_teacher:profiles!student_details_assigned_teacher_id_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_2:profiles!student_details_assigned_teacher_id_2_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_3:profiles!student_details_assigned_teacher_id_3_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_4:profiles!student_details_assigned_teacher_id_4_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_5:profiles!student_details_assigned_teacher_id_5_fkey(
                        staff_details (status)
                    )
                )
            )
        `)
        .order('created_at', { ascending: false });

    if (error) {
        console.error("Error fetching all payments:", error);
        return [];
    }

    const filtered = (data || []).filter((p: any) => {
        const details = Array.isArray(p.student?.student_details) ? p.student?.student_details[0] : p.student?.student_details;
        
        // Hide inactive students
        if (details?.status === 'inactive') return false;

        if (currentUserRole === 'super_admin') return true;
        return !hasLockedAssignedTeacher(details);
    });

    return filtered;
}

// 4. Process Payment Approval (Operations / Super Admin only)
export async function processPaymentApproval(paymentId: string, status: 'completed' | 'failed') {
    const { isManager } = await checkManagerRole();
    if (!isManager) {
        return { success: false, error: "Unauthorized: Only Operations and Super Admin can approve payments." };
    }

    const supabase = await createClient();

    // Fetch the payment record to get the student_id and teacher lock status
    const { data: payment, error: fetchError } = await supabase
        .from('payments')
        .select(`
            *,
            student:profiles!student_id(
                student_details!student_details_id_fkey(
                    assigned_teacher:profiles!student_details_assigned_teacher_id_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_2:profiles!student_details_assigned_teacher_id_2_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_3:profiles!student_details_assigned_teacher_id_3_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_4:profiles!student_details_assigned_teacher_id_4_fkey(
                        staff_details (status)
                    ),
                    assigned_teacher_5:profiles!student_details_assigned_teacher_id_5_fkey(
                        staff_details (status)
                    )
                )
            )
        `)
        .eq('id', paymentId)
        .single();

    if (fetchError || !payment) {
        return { success: false, error: "Payment record not found." };
    }

    // Check teacher lock status
    const { data: { user } } = await supabase.auth.getUser();
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user?.id || '')
        .single();
    const currentUserRole = profile?.role || 'student';

    const details = Array.isArray(payment.student?.student_details)
        ? payment.student?.student_details[0]
        : payment.student?.student_details;
    
    if (hasLockedAssignedTeacher(details) && currentUserRole !== 'super_admin') {
        return { success: false, error: "Unauthorized: Only Super Admin can approve payments for private students." };
    }

    // Generate unique receipt number and backfill metadata if approved
    let receiptNumber = payment.receipt_number;
    const approvalUpdates: Record<string, string | number | null> = {
        status,
        updated_at: new Date().toISOString()
    };
    if (status === 'completed') {
        if (!receiptNumber) {
            receiptNumber = await generateNextReceiptNumber();
        }
        approvalUpdates.receipt_number = receiptNumber;

        const snapshot = await fetchStudentPaymentSnapshot(payment.student_id);
        if (!payment.student_name && snapshot?.studentName) {
            approvalUpdates.student_name = snapshot.studentName;
        }
        if (!payment.student_register_id && snapshot?.studentRegisterId) {
            approvalUpdates.student_register_id = snapshot.studentRegisterId;
        }
        if (!payment.subject_name && snapshot?.combinedSubjects) {
            approvalUpdates.subject_name = snapshot.combinedSubjects;
        }
        if (!payment.receipt_date) {
            const fallbackDateKey = payment.created_at
                ? getLocalDateKey(payment.created_at)
                : getIstDateTimeParts().dateKey;
            const parsed = parseReceiptDateYearMonth(fallbackDateKey);
            if (parsed) {
                approvalUpdates.receipt_date = parsed.dateKey;
                approvalUpdates.billing_month = parsed.month;
                approvalUpdates.billing_year = parsed.year;
            }
        }
    }

    const { error: updateError } = await supabase
        .from('payments')
        .update(approvalUpdates)
        .eq('id', paymentId);

    if (updateError) {
        console.error("Error updating payment status:", updateError);
        return { success: false, error: updateError.message };
    }

    // If approved, activate classes for the student
    if (status === 'completed') {
        const activateRes = await activateStudentClasses(payment.student_id);
        if (!activateRes.success) {
            return { success: true, warning: "Payment approved, but student class schedule limit failed to auto-update.", receiptNumber };
        }
    }

    revalidatePath('/(dashboard)/operations');
    return { success: true, receiptNumber };
}

// 5. Record Manual/Offline Payment (Operations / Super Admin only)
export async function recordManualPayment(payload: {
    studentId: string;
    amount: number;
    month: number;
    year: number;
    method: 'bank_transfer' | 'cash' | 'other';
    transactionId?: string;
    subjectName?: string;
    receiptDate?: string;
    notes?: string;
}) {
    const { isManager } = await checkManagerRole();
    if (!isManager) {
        return { success: false, error: "Unauthorized: Only Operations and Super Admin can record manual payments." };
    }

    const supabase = await createClient();

    if (payload.receiptDate && !parseReceiptDateYearMonth(payload.receiptDate)) {
        return { success: false, error: "Invalid receipt date format. Please select a valid calendar date." };
    }

    const snapshot = await fetchStudentPaymentSnapshot(payload.studentId);
    if (!snapshot) {
        return { success: false, error: "Selected student profile was not found." };
    }

    // Rule: Billing month & year strictly follow the receipt date's month & year whenever a receipt date is provided
    const istToday = getIstDateTimeParts();
    const { billingMonth, billingYear, receiptDate } = resolveManualPaymentPeriod(
        payload.receiptDate,
        payload.month,
        payload.year,
        istToday
    );

    const resolvedSubject = payload.subjectName?.trim() || snapshot.defaultSubject || 'Maths';

    // Generate a unique receipt number
    const receiptNumber = await generateNextReceiptNumber();

    const { data: payment, error } = await supabase
        .from('payments')
        .insert({
            student_id: payload.studentId,
            amount: payload.amount,
            billing_month: billingMonth,
            billing_year: billingYear,
            payment_method: payload.method,
            transaction_id: payload.transactionId?.trim() || null,
            status: 'completed',
            receipt_number: receiptNumber,
            subject_name: resolvedSubject,
            receipt_date: receiptDate,
            student_name: snapshot.studentName,
            student_register_id: snapshot.studentRegisterId,
            notes: payload.notes?.trim() || null,
        })
        .select()
        .single();

    if (error) {
        console.error("Error creating manual payment record:", error);
        return { success: false, error: error.message };
    }

    // Activate classes for the student
    const activateRes = await activateStudentClasses(payload.studentId);
    if (!activateRes.success) {
        return { success: true, warning: "Payment recorded, but student status update failed.", payment };
    }

    revalidatePath('/(dashboard)/operations');
    revalidatePath('/(dashboard)/operations/fee-ledger');
    revalidatePath('/(dashboard)/super-admin');
    revalidatePath('/(dashboard)/super-admin/monthly-report');
    return { success: true, payment };
}

// Helper: Activate student status and ensure class limits are configured
async function activateStudentClasses(studentId: string) {
    const supabase = await createClient();
    
    // Fetch current details
    const { data: details, error: fetchError } = await supabase
        .from('student_details')
        .select('*')
        .eq('id', studentId)
        .maybeSingle();

    if (fetchError) {
        console.error("Error fetching student details for activation:", fetchError);
        return { success: false, error: fetchError.message };
    }

    // Reset status to active and ensure classes_per_month is at least 12 (or keeps current if set)
    const currentClasses = details?.classes_per_month || 12;
    
    const { error: updateError } = await supabase
        .from('student_details')
        .update({
            status: 'active',
            classes_per_month: currentClasses === 0 ? 12 : currentClasses,
            updated_at: new Date().toISOString()
        })
        .eq('id', studentId);

    if (updateError) {
        console.error("Error activating student details:", updateError);
        return { success: false, error: updateError.message };
    }

    return { success: true };
}

export async function deletePaymentRecord(paymentId: string) {
    const { isManager } = await checkManagerRole();
    if (!isManager) {
        return { success: false, error: "Unauthorized: Only super admins and operations can delete payment records." };
    }

    const adminClient = createAdminClient();
    const { error } = await adminClient
        .from('payments')
        .delete()
        .eq('id', paymentId);

    if (error) {
        console.error("deletePaymentRecord error:", error);
        return { success: false, error: error.message };
    }

    revalidatePath('/(dashboard)', 'layout');
    return { success: true };
}

export async function getLastCompletedPayments() {
    const { isManager } = await checkManagerRole();
    if (!isManager) {
        throw new Error("Unauthorized");
    }

    const supabase = await createClient();
    const fetchPage = (from: number, to: number) =>
        supabase
            .from('payments')
            .select('id, student_id, amount, billing_month, billing_year, payment_method, created_at, receipt_date, subject_name, receipt_number, student_name, student_register_id, notes, status')
            .eq('status', 'completed')
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to);

    type PaymentRow = NonNullable<Awaited<ReturnType<typeof fetchPage>>['data']>[number];
    const PAGE_SIZE = 1000;
    const allPayments: PaymentRow[] = [];

    for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
        if (error) {
            console.error("Error fetching last completed payments:", error);
            if (from === 0) return [];
            break;
        }
        if (!data || data.length === 0) break;
        allPayments.push(...data);
        if (data.length < PAGE_SIZE) break;
    }

    return allPayments;
}
