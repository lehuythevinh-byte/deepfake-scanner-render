export interface SafeCspViolationReport {
  directive: string | null;
  disposition: string | null;
  blockedSource: string | null;
  documentOrigin: string | null;
  sourceOrigin: string | null;
  statusCode: number | null;
}
export function normalizeCspReport(value: unknown): SafeCspViolationReport;
export function normalizeCspReportBatch(payload: unknown): SafeCspViolationReport[];
