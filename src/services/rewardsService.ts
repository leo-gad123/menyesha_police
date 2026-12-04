import type {
  RewardPolicy,
  RewardRedemptionResult,
  RewardTransaction,
  RewardTransactionStatus,
  RewardTransactionType,
  RewardWallet,
} from '@/types';
import { normalizeError } from '@/utils/errors';

import { getSupabaseClient } from './supabase';

function isTransactionType(value: string): value is RewardTransactionType {
  return ['report_reward', 'redemption', 'adjustment', 'monthly_reward'].some(
    (type) => type === value,
  );
}

function isTransactionStatus(value: string): value is RewardTransactionStatus {
  return ['pending', 'credited', 'redeemed', 'paid', 'rejected'].some(
    (status) => status === value,
  );
}

function mapTransaction(row: {
  id: string;
  type: string;
  credits: number;
  status: string;
  report_id: string | null;
  description: string;
  amount_rwf: number | null;
  created_at: string;
}): RewardTransaction {
  if (!isTransactionType(row.type) || !isTransactionStatus(row.status)) {
    throw new Error('Supabase returned a reward transaction with an unsupported type or status.');
  }
  return {
    id: row.id,
    type: row.type,
    credits: row.credits,
    status: row.status,
    reportId: row.report_id,
    description: row.description,
    amountRwf: row.amount_rwf,
    createdAt: row.created_at,
  };
}

function mapPolicy(row: {
  conversion_rate: number | null;
  minimum_redemption: number;
  policy: unknown;
  monthly_processing_note: string;
  updated_at: string;
}): {
  conversionRate: number | null;
  minimumRedemption: number;
  policy: RewardPolicy;
  note: string;
  updatedAt: string;
} {
  const policy =
    row.policy && typeof row.policy === 'object' && !Array.isArray(row.policy)
      ? row.policy
      : {};
  const readCredits = (key: keyof RewardPolicy): number => {
    const value = Reflect.get(policy, key);
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Reward policy is missing a valid "${key}" credit amount.`);
    }
    return value;
  };

  return {
    conversionRate: row.conversion_rate,
    minimumRedemption: row.minimum_redemption,
    policy: {
      minor: readCredits('minor'),
      important: readCredits('important'),
      high: readCredits('high'),
      duplicate: readCredits('duplicate'),
    },
    note: row.monthly_processing_note,
    updatedAt: row.updated_at,
  };
}

function buildWallet(
  transactions: RewardTransaction[],
  config: ReturnType<typeof mapPolicy>,
): RewardWallet {
  const currentMonth = new Date();
  const activeTransactions = transactions.filter((transaction) => transaction.status !== 'rejected');
  const totalCreditsEarned = activeTransactions
    .filter((transaction) => transaction.credits > 0)
    .reduce((total, transaction) => total + transaction.credits, 0);
  const pendingCredits = activeTransactions
    .filter((transaction) => transaction.credits > 0 && transaction.status === 'pending')
    .reduce((total, transaction) => total + transaction.credits, 0);
  const availableCredits = transactions.reduce((total, transaction) => {
    if (transaction.credits > 0 && ['credited', 'paid'].includes(transaction.status)) {
      return total + transaction.credits;
    }
    if (
      transaction.credits < 0 &&
      ['pending', 'credited', 'paid', 'redeemed'].includes(transaction.status)
    ) {
      return total + transaction.credits;
    }
    return total;
  }, 0);
  const redeemedCredits = activeTransactions
    .filter((transaction) => transaction.type === 'redemption' && transaction.credits < 0)
    .reduce((total, transaction) => total + Math.abs(transaction.credits), 0);
  const monthlyCredits = transactions
    .filter((transaction) => {
      const created = new Date(transaction.createdAt);
      return (
        transaction.credits > 0 &&
        transaction.status === 'credited' &&
        created.getMonth() === currentMonth.getMonth() &&
        created.getFullYear() === currentMonth.getFullYear()
      );
    })
    .reduce((total, transaction) => total + transaction.credits, 0);

  return {
    totalCreditsEarned,
    availableCredits,
    pendingCredits,
    redeemedCredits,
    monthlyCredits,
    currency: 'RWF',
    conversionRate: config.conversionRate,
    minimumRedemption: config.minimumRedemption,
    conversionUpdatedAt: config.updatedAt,
    policy: config.policy,
    monthlyProcessingNote: config.note,
  };
}

async function loadWalletData() {
  const client = getSupabaseClient();
  const [policyResult, transactionsResult] = await Promise.all([
    client.from('reward_policy').select('*').eq('id', 1).single(),
    client.from('reward_transactions').select('*').order('created_at', { ascending: false }),
  ]);
  if (policyResult.error) {
    throw policyResult.error;
  }
  if (transactionsResult.error) {
    throw transactionsResult.error;
  }
  const config = mapPolicy(policyResult.data);
  const transactions = transactionsResult.data.map(mapTransaction);
  return { config, transactions, wallet: buildWallet(transactions, config) };
}

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

export const rewardsService = {
  getWallet(): Promise<RewardWallet> {
    return apiCall(async () => (await loadWalletData()).wallet);
  },

  getTransactions(): Promise<RewardTransaction[]> {
    return apiCall(async () => (await loadWalletData()).transactions);
  },

  requestRedemption(credits: number): Promise<RewardRedemptionResult> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const { data: transactionData, error } = await client.rpc(
        'request_reward_redemption',
        { p_credits: credits },
      );
      if (error) {
        throw error;
      }
      if (!transactionData || typeof transactionData !== 'object' || Array.isArray(transactionData)) {
        throw new Error('Supabase returned an invalid reward redemption response.');
      }
      const reportId = transactionData.report_id;
      const amountRwf = transactionData.amount_rwf;
      const transaction = mapTransaction({
        id: String(transactionData.id),
        type: String(transactionData.type),
        credits: Number(transactionData.credits),
        status: String(transactionData.status),
        report_id: typeof reportId === 'string' ? reportId : null,
        description: String(transactionData.description),
        amount_rwf: typeof amountRwf === 'number' ? amountRwf : null,
        created_at: String(transactionData.created_at),
      });
      const { wallet } = await loadWalletData();
      return { transaction, wallet };
    });
  },
};
