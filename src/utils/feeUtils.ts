/**
 * Fee utility functions
 * Helper functions for fee calculations and status checks
 */

import type { FeeRecord, FeeStatus, Student } from '../types';

/**
 * Status text shown to people. An unpaid fee that is not yet overdue reads "Due".
 */
export function feeStatusLabel(status: FeeStatus): string {
  return status === 'PENDING' ? 'DUE' : status;
}

/**
 * Check if a fee record is overdue
 */
export function isOverdue(fee: FeeRecord): boolean {
  if (fee.status === 'PAID' || fee.status === 'WAIVED') {
    return false;
  }
  
  // Compare calendar days: a fee is not overdue on its due date itself.
  const today = new Date().setHours(0, 0, 0, 0);
  const dueDate = new Date(fee.dueDate).setHours(0, 0, 0, 0);
  return today > dueDate;
}

/**
 * Compute the correct status for all fee records
 * Auto-detects OVERDUE status when due date has passed
 * Preserves finalized statuses (PAID, WAIVED)
 */
export function computeAllFeeStatuses(fees: FeeRecord[]): FeeRecord[] {
  return fees.map((fee) => {
    // Keep finalized statuses as-is
    if (fee.status === 'PAID' || fee.status === 'WAIVED') {
      return fee;
    }

    // Check if the fee is overdue
    if (isOverdue(fee)) {
      return { ...fee, status: 'OVERDUE' as const };
    }

    // Default to PENDING
    return { ...fee, status: 'PENDING' as const };
  });
}

/**
 * Get all overdue fees
 */
export function getOverdueFees(fees: FeeRecord[]): FeeRecord[] {
  return fees.filter((fee) => 
    fee.status === 'OVERDUE' || 
    (fee.status === 'PENDING' && isOverdue(fee))
  );
}

/**
 * Get overdue fees grouped by student
 */
export function getOverdueFeesByStudent(
  fees: FeeRecord[],
  students: Student[]
): Array<{ student: Student; overdueFees: FeeRecord[]; totalOverdue: number }> {
  const overdueFees = getOverdueFees(fees);
  
  // Group fees by student
  const feesByStudent = new Map<string, FeeRecord[]>();
  overdueFees.forEach((fee) => {
    const existing = feesByStudent.get(fee.studentId) || [];
    feesByStudent.set(fee.studentId, [...existing, fee]);
  });
  
  // Map to student objects with totals
  const result: Array<{ student: Student; overdueFees: FeeRecord[]; totalOverdue: number }> = [];
  
  feesByStudent.forEach((fees, studentId) => {
    const student = students.find((s) => s.id === studentId);
    if (student) {
      const totalOverdue = fees.reduce((sum, fee) => sum + fee.amount, 0);
      result.push({
        student,
        overdueFees: fees,
        totalOverdue,
      });
    }
  });
  
  // Sort by total overdue amount (descending)
  return result.sort((a, b) => b.totalOverdue - a.totalOverdue);
}

/**
 * Count overdue fees
 */
export function countOverdueFees(fees: FeeRecord[]): number {
  return getOverdueFees(fees).length;
}
