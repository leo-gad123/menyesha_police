import type { PendingReport } from '@/types';

import { getJson, setJson, storageKeys } from './storage';

type QueueStore = PendingReport[];

async function readQueue(): Promise<QueueStore> {
  const stored = await getJson<QueueStore>(storageKeys.pendingReports);
  return Array.isArray(stored) ? stored : [];
}

async function writeQueue(queue: QueueStore): Promise<void> {
  await setJson(storageKeys.pendingReports, queue.slice(0, 25));
}

export const offlineQueue = {
  async list(userId: string): Promise<PendingReport[]> {
    const queue = await readQueue();
    return queue
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listAll(): Promise<PendingReport[]> {
    return readQueue();
  },

  async enqueue(item: PendingReport): Promise<void> {
    const queue = await readQueue();
    const withoutDuplicate = queue.filter((existing) => existing.localId !== item.localId);
    await writeQueue([item, ...withoutDuplicate]);
  },

  async markAttempt(localId: string, lastError?: string): Promise<void> {
    const queue = await readQueue();
    await writeQueue(
      queue.map((item) =>
        item.localId === localId
          ? {
              ...item,
              attempts: item.attempts + 1,
              lastError,
            }
          : item,
      ),
    );
  },

  async remove(localId: string): Promise<void> {
    const queue = await readQueue();
    await writeQueue(queue.filter((item) => item.localId !== localId));
  },

  async clearForUser(userId: string): Promise<void> {
    const queue = await readQueue();
    await writeQueue(queue.filter((item) => item.userId !== userId));
  },
};
