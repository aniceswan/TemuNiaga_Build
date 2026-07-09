import { StateTransitionError } from '../../lib/errors';

const STOK_TRANSITIONS: Record<string, string[]> = {
  'reported': ['received', 'graded'],
  'received': ['graded'],
  'graded': ['paid'],
  'paid': ['in_warehouse'],
  'in_warehouse': ['allocated', 'expired'],
  'allocated': ['shipped_out'],
  'shipped_out': [],
  'expired': [],
};

const PO_TRANSITIONS: Record<string, string[]> = {
  'draft': ['confirmed', 'cancelled'],
  'confirmed': ['in_preparation', 'cancelled'],
  'cancelled': [],
  'in_preparation': ['shipped'],
  'shipped': ['delivered', 'disputed'],
  'delivered': ['completed'],
  'completed': [],
  'disputed': ['negotiating'],
  'negotiating': ['resolved', 'escalated'],
  'resolved': ['delivered'],
  'escalated': ['resolved'],
};

export function validateTransition(current: string, next: string, entity: 'stok' | 'po'): StateTransitionError | null {
  const transitions = entity === 'stok' ? STOK_TRANSITIONS : PO_TRANSITIONS;
  const allowed = transitions[current];
  if (!allowed || !allowed.includes(next)) {
    return new StateTransitionError(current, next);
  }
  return null;
}

export function getStokTransitionError(current: string, next: string): string | null {
  const err = validateTransition(current, next, 'stok');
  return err ? err.message : null;
}

export function getPoTransitionError(current: string, next: string): string | null {
  const err = validateTransition(current, next, 'po');
  return err ? err.message : null;
}
