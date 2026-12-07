import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Dialog, Icon, Portal, SegmentedButtons, TextInput } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { rewardsService } from '@/services/rewardsService';
import type { PayoutMethod, RewardPayout, RewardTransaction, RewardWallet } from '@/types';
import { getErrorMessage } from '@/utils/errors';
import { formatCredits, formatDateTime, formatRwf } from '@/utils/format';

const transactionIcon: Record<RewardTransaction['type'], 'star-four-points-outline' | 'bank-transfer-out' | 'tune-variant' | 'calendar-month-outline'> = {
  report_reward: 'star-four-points-outline',
  redemption: 'bank-transfer-out',
  adjustment: 'tune-variant',
  monthly_reward: 'calendar-month-outline',
};

const statusColor: Record<RewardTransaction['status'], string> = {
  pending: colors.warning,
  credited: colors.success,
  redeemed: colors.secondary,
  paid: colors.success,
  rejected: colors.danger,
};

export default function RewardsScreen() {
  const { user } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [wallet, setWallet] = useState<RewardWallet | null>(null);
  const [transactions, setTransactions] = useState<RewardTransaction[]>([]);
  const [payouts, setPayouts] = useState<RewardPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [creditInput, setCreditInput] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>('mtn');
  const [payoutPhone, setPayoutPhone] = useState('');

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setRefreshing(true);
      }
      const [walletResult, transactionsResult, payoutsResult] = await Promise.allSettled([
        rewardsService.getWallet(),
        rewardsService.getTransactions(),
        rewardsService.getPayouts(),
      ]);
      if (walletResult.status === 'fulfilled') {
        setWallet(walletResult.value);
      } else {
        showToast(getErrorMessage(walletResult.reason), 'error');
      }
      if (transactionsResult.status === 'fulfilled') {
        setTransactions(transactionsResult.value);
      } else {
        showToast(getErrorMessage(transactionsResult.reason), 'error');
      }
      if (payoutsResult.status === 'fulfilled') {
        setPayouts(payoutsResult.value);
      } else {
        showToast(getErrorMessage(payoutsResult.reason), 'error');
      }
      setLoading(false);
      setRefreshing(false);
    },
    [showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openDialog = () => {
    setCreditInput('');
    setDialogError(null);
    setPayoutPhone(user?.phone ?? '');
    setPayoutMethod(wallet?.supportedPayoutMethods[0] ?? 'mtn');
    setDialogVisible(true);
  };

  const requestRedemption = async () => {
    if (!wallet) {
      return;
    }
    const credits = Number(creditInput);
    if (!Number.isInteger(credits) || credits <= 0) {
      setDialogError('Enter a whole number of credits.');
      return;
    }
    if (credits < wallet.minimumRedemption) {
      setDialogError(`Minimum redemption is ${wallet.minimumRedemption} credits.`);
      return;
    }
    if (credits > wallet.availableCredits) {
      setDialogError('You do not have enough available credits.');
      return;
    }
    if (!payoutPhone.trim()) {
      setDialogError(t('payoutPhoneRequired'));
      return;
    }
    if (!wallet.supportedPayoutMethods.includes(payoutMethod)) {
      setDialogError(t('payoutMethodUnavailable'));
      return;
    }
    setRequesting(true);
    setDialogError(null);
    try {
      const result = await rewardsService.requestRedemption(credits, payoutMethod, payoutPhone.trim());
      setWallet(result.wallet);
      setTransactions((current) => [result.transaction, ...current]);
      setPayouts(await rewardsService.getPayouts());
      setDialogVisible(false);
      showToast(t('requestSubmitted'), 'success');
    } catch (caught) {
      setDialogError(getErrorMessage(caught));
    } finally {
      setRequesting(false);
    }
  };

  const canRequest =
    Boolean(wallet) &&
    wallet!.conversionRate !== null &&
    wallet!.availableCredits >= wallet!.minimumRedemption &&
    wallet!.supportedPayoutMethods.length > 0;

  const payoutOptions = (wallet?.supportedPayoutMethods ?? []).map((method) => ({
    value: method,
    label: method === 'mtn' ? 'MTN Mobile Money' : 'Airtel Money',
  }));

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      contentContainerStyle={styles.content}
    >
      <ScreenHeader
        title={t('tabsRewards')}
        subtitle={t('creditPolicyNote')}
        rightIcon="information-outline"
        onRightPress={() => showToast(t('creditPolicyNote'))}
        rightAccessibilityLabel={t('rewardPolicy')}
      />
      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : (
        <>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroIcon}>
                <Icon source="star-four-points" size={25} color={colors.primaryDeep} />
              </View>
              <AppText variant="caption" color={colors.accent} style={styles.heroLabel}>
                {t('availableCreditsLabel')}
              </AppText>
            </View>
            <AppText variant="display" color={colors.white} style={styles.heroValue}>
              {formatCredits(wallet?.availableCredits ?? 0)}
            </AppText>
            <AppText variant="small" color="rgba(255,255,255,0.72)">
              {wallet?.conversionRate
                ? `${t('conversionRate')}: 1 credit = ${formatRwf(wallet.conversionRate)}`
                : t('conversionNotConfigured')}
            </AppText>
            {wallet?.moneyValueRwf !== null && wallet?.moneyValueRwf !== undefined ? (
              <AppText variant="small" color="rgba(255,255,255,0.82)">
                {t('walletValue')}: {formatRwf(wallet.moneyValueRwf)}
              </AppText>
            ) : null}
            <AppButton
              tone="accent"
              compact
              onPress={openDialog}
              disabled={!canRequest}
              icon="bank-transfer-out"
              style={styles.requestButton}
            >
              {t('requestReward')}
            </AppButton>
            {wallet && wallet.availableCredits < wallet.minimumRedemption ? (
              <AppText variant="caption" color="rgba(255,255,255,0.66)">
                {t('minimumRedemption')}: {wallet.minimumRedemption} {t('credits')}
              </AppText>
            ) : null}
          </View>

          <View style={styles.summaryGrid}>
            <SummaryTile
              label={t('totalEarned')}
              value={formatCredits(wallet?.totalCreditsEarned ?? 0)}
              icon="chart-line"
            />
            <SummaryTile
              label={t('pendingCredits')}
              value={formatCredits(wallet?.pendingCredits ?? 0)}
              icon="clock-outline"
            />
            <SummaryTile
              label={t('approvedCredits')}
              value={formatCredits(wallet?.approvedCredits ?? 0)}
              icon="check-circle-outline"
            />
            <SummaryTile
              label={t('redeemedCredits')}
              value={formatCredits(wallet?.redeemedCredits ?? 0)}
              icon="bank-check"
            />
            <SummaryTile
              label={t('thisMonth')}
              value={formatCredits(wallet?.monthlyCredits ?? 0)}
              icon="calendar-month-outline"
            />
          </View>

          <View style={styles.policyCard}>
            <View style={styles.policyHeader}>
              <Icon source="shield-star-outline" size={21} color={colors.primary} />
              <AppText variant="h3">{t('rewardPolicy')}</AppText>
            </View>
            <PolicyRow label={t('minorReport')} value={wallet?.policy.minor ?? 5} />
            <PolicyRow label={t('importantReport')} value={wallet?.policy.important ?? 10} />
            <PolicyRow label={t('highPriorityReport')} value={wallet?.policy.high ?? 20} />
            <PolicyRow label={t('duplicateReport')} value={wallet?.policy.duplicate ?? 0} />
            <View style={styles.policyNote}>
              <Icon source="information-outline" size={16} color={colors.warning} />
              <AppText variant="small" style={styles.policyNoteText}>
                {wallet?.monthlyProcessingNote ?? t('monthlyRewardInfo')}
              </AppText>
            </View>
          </View>

          <View style={styles.historyHeader}>
            <AppText variant="h3">{t('transactionHistory')}</AppText>
            <AppText variant="small">
              {transactions.length} {transactions.length === 1 ? 'entry' : 'entries'}
            </AppText>
          </View>

          {transactions.length > 0 ? (
            <View style={styles.transactions}>
              {transactions.map((transaction) => (
                <View key={transaction.id} style={styles.transaction}>
                  <View style={styles.txIcon}>
                    <Icon
                      source={transactionIcon[transaction.type]}
                      size={19}
                      color={transaction.credits >= 0 ? colors.success : colors.secondary}
                    />
                  </View>
                  <View style={styles.txCopy}>
                    <AppText variant="bodyStrong" numberOfLines={2}>
                      {transaction.description}
                    </AppText>
                    <AppText variant="caption" style={styles.txMeta}>
                      {formatDateTime(transaction.createdAt)} · {transaction.status.toUpperCase()}
                    </AppText>
                    {transaction.amountRwf ? (
                      <AppText variant="caption">{formatRwf(transaction.amountRwf)}</AppText>
                    ) : null}
                  </View>
                  <View style={styles.txAmount}>
                    <AppText
                      variant="bodyStrong"
                      color={transaction.credits >= 0 ? colors.success : colors.text}
                    >
                      {transaction.credits > 0 ? '+' : ''}
                      {formatCredits(transaction.credits)}
                    </AppText>
                    <AppText variant="caption" color={statusColor[transaction.status]}>
                      {transaction.status}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <EmptyState
              icon="star-off-outline"
              title={t('noTransactions')}
              body={t('creditPolicyNote')}
              action={<AppButton onPress={() => router.push('/report')}>{t('startReport')}</AppButton>}
            />
          )}

          <View style={styles.historyHeader}>
            <AppText variant="h3">{t('payoutHistory')}</AppText>
            <AppText variant="small">
              {payouts.length} {payouts.length === 1 ? 'entry' : 'entries'}
            </AppText>
          </View>
          {payouts.length ? (
            <View style={styles.transactions}>
              {payouts.map((payout) => (
                <View key={payout.id} style={styles.transaction}>
                  <View style={styles.txIcon}>
                    <Icon source="bank-transfer-out" size={19} color={colors.secondary} />
                  </View>
                  <View style={styles.txCopy}>
                    <AppText variant="bodyStrong">{formatRwf(payout.amountRwf)}</AppText>
                    <AppText variant="caption" style={styles.txMeta}>
                      {payout.method === 'mtn' ? 'MTN Mobile Money' : payout.method === 'airtel' ? 'Airtel Money' : t('paymentMethodNotSet')}
                      {payout.recipientPhone ? ` · ${payout.recipientPhone}` : ''}
                    </AppText>
                    <AppText variant="caption">{formatDateTime(payout.requestedAt)}</AppText>
                    {payout.decisionNote ? (
                      <AppText variant="caption" color={colors.danger}>{payout.decisionNote}</AppText>
                    ) : null}
                  </View>
                  <AppText
                    variant="caption"
                    color={payout.status === 'paid' ? colors.success : payout.status === 'failed' || payout.status === 'rejected' ? colors.danger : colors.warning}
                  >
                    {t(`payoutStatus_${payout.status}`)}
                  </AppText>
                </View>
              ))}
            </View>
          ) : (
            <AppText variant="small">{t('noPayoutHistory')}</AppText>
          )}

          <View style={styles.creditWarning}>
            <Icon source="alert-circle-outline" size={18} color={colors.warning} />
            <AppText variant="small" style={styles.creditWarningText}>
              {t('requestRewardBody')}
            </AppText>
          </View>
        </>
      )}

      <Portal>
        <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)} style={styles.dialog}>
          <Dialog.Icon icon="bank-transfer-out" />
          <Dialog.Title style={styles.dialogTitle}>{t('requestReward')}</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <AppText variant="small">{t('requestRewardBody')}</AppText>
            <TextInput
              mode="outlined"
              label={t('credits')}
              value={creditInput}
              onChangeText={(value) => {
                setCreditInput(value.replace(/[^\d]/g, ''));
                setDialogError(null);
              }}
              keyboardType="number-pad"
              left={<TextInput.Icon icon="star-four-points-outline" />}
              outlineColor={colors.border}
              activeOutlineColor={colors.primary}
            />
            <AppText variant="small">{t('payoutMethod')}</AppText>
            {payoutOptions.length ? (
              <SegmentedButtons
                value={payoutMethod}
                onValueChange={(value) => {
                  if (value === 'mtn' || value === 'airtel') {
                    setPayoutMethod(value);
                  }
                }}
                buttons={payoutOptions}
              />
            ) : (
              <AppText variant="small" color={colors.danger}>{t('payoutMethodUnavailable')}</AppText>
            )}
            <TextInput
              mode="outlined"
              label={t('payoutPhone')}
              value={payoutPhone}
              onChangeText={(value) => {
                setPayoutPhone(value);
                setDialogError(null);
              }}
              keyboardType="phone-pad"
              autoComplete="tel"
              left={<TextInput.Icon icon="phone-outline" />}
              outlineColor={colors.border}
              activeOutlineColor={colors.primary}
            />
            <AppText variant="caption">{t('payoutRecipientConfirmation')}</AppText>
            <View style={styles.dialogConversion}>
              <AppText variant="small">
                {t('availableCreditsLabel')}: {formatCredits(wallet?.availableCredits ?? 0)} · {t('minimumRedemption')}:{' '}
                {wallet?.minimumRedemption ?? 50}
              </AppText>
              {wallet?.conversionRate ? (
                <AppText variant="bodyStrong" color={colors.success}>
                  {formatRwf(Number(creditInput || 0) * wallet.conversionRate)}
                </AppText>
              ) : null}
            </View>
            {dialogError ? (
              <AppText variant="small" color={colors.danger}>
                {dialogError}
              </AppText>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton mode="text" onPress={() => setDialogVisible(false)}>
              {t('cancel')}
            </AppButton>
            <AppButton onPress={() => void requestRedemption()} loading={requesting}>
              {t('confirm')}
            </AppButton>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Screen>
  );
}

function SummaryTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: 'chart-line' | 'clock-outline' | 'bank-check' | 'calendar-month-outline' | 'check-circle-outline';
}) {
  return (
    <View style={styles.summaryTile}>
      <Icon source={icon} size={18} color={colors.primary} />
      <AppText variant="h3" style={styles.summaryValue}>
        {value}
      </AppText>
      <AppText variant="caption" style={styles.summaryLabel}>
        {label}
      </AppText>
    </View>
  );
}

function PolicyRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.policyRow}>
      <AppText variant="small" style={styles.policyLabel}>
        {label}
      </AppText>
      <View style={styles.policyValue}>
        <Icon source="star-four-points" size={13} color={colors.warning} />
        <AppText variant="bodyStrong">{value}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxl,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '800',
  },
  heroValue: {
    fontSize: 42,
    lineHeight: 48,
  },
  requestButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  summaryTile: {
    width: '47.5%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 2,
  },
  summaryValue: {
    marginTop: 2,
  },
  summaryLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  policyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  policyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  policyLabel: {
    flex: 1,
  },
  policyValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  policyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  policyNoteText: {
    flex: 1,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  transactions: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  transaction: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txCopy: {
    flex: 1,
    gap: 2,
  },
  txMeta: {
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  txAmount: {
    alignItems: 'flex-end',
    gap: 2,
  },
  creditWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  creditWarningText: {
    flex: 1,
  },
  dialog: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  dialogTitle: {
    textAlign: 'center',
    fontWeight: '800',
  },
  dialogContent: {
    gap: spacing.md,
  },
  dialogConversion: {
    gap: 4,
  },
});
