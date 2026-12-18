import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { getRecheckWarning, type ScholarshipAward } from '../lib/scholarship-import';

export function RecheckNotice({ award, compact = false }: { award: ScholarshipAward; compact?: boolean }) {
  const message = getRecheckWarning(award);
  if (!message) return null;

  return compact
    ? <span className="recheck-pill" role="note" title={message}><AlertTriangle size={12}/> Recheck details</span>
    : <div className="recheck-warning" role="note"><AlertTriangle size={16}/><span>{message}</span></div>;
}
