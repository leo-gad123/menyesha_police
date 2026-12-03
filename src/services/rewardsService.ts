import { IS_MOCK_MODE } from '@/constants/config';
import type {
  RewardRedemptionResult,
  RewardTransaction,
  RewardWallet,
} from '@/types';
import { normalizeError } from '@/utils/errors';

import { http, unwrap } from './http';
import {
  mockGetTransactions,
  mockGetWallet,
  mockRequestRedemption,
} from './mock/mockBackend';

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

export const rewardsService = {
  getWallet(): Promise<RewardWallet> {
    return apiCall(() =>
      IS_MOCK_MODE ? mockGetWallet() : unwrap<RewardWallet>(http.get('/rewards/wallet')),
    );
  },

  getTransactions(): Promise<RewardTransaction[]> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockGetTransactions()
        : unwrap<RewardTransaction[]>(http.get('/rewards/transactions')),
    );
  },

  requestRedemption(credits: number): Promise<RewardRedemptionResult> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockRequestRedemption(credits)
        : unwrap<RewardRedemptionResult>(http.post('/rewards/redemptions', { credits })),
    );
  },
};
