import { IS_MOCK_MODE } from '@/constants/config';
import type { Report } from '@/types';
import { AppError, normalizeError } from '@/utils/errors';

import { mockDemoAdvanceReport, mockDemoRejectReport } from './mock/mockBackend';

function assertDemoMode(): void {
  if (!IS_MOCK_MODE) {
    throw new AppError('The demo console is only available in development mock mode.');
  }
}

export async function advanceDemoReport(reportId: string): Promise<Report> {
  assertDemoMode();
  try {
    return await mockDemoAdvanceReport(reportId);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function rejectDemoReport(reportId: string, reason?: string): Promise<Report> {
  assertDemoMode();
  try {
    return await mockDemoRejectReport(reportId, reason);
  } catch (error) {
    throw normalizeError(error);
  }
}
