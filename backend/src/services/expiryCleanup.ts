import { DatabaseManager } from '../patterns/singleton/DatabaseManager';

// Deactivate expired batches
export async function deactivateExpiredBatches(): Promise<number> {
  const dbManager = DatabaseManager.getInstance();
  const expiredRows = await dbManager.query<any[]>(
    `SELECT inventory_id
     FROM VENDOR_INVENTORY
     WHERE is_active = 1 AND expiry_date <= CURDATE()`
  );

  if (!expiredRows.length) return 0;

  await dbManager.query(
    `UPDATE VENDOR_INVENTORY
     SET is_active = 0
     WHERE is_active = 1 AND expiry_date <= CURDATE()`
  );

  return expiredRows.length;
}

// Start expiry scheduler
export function startExpiryCleanupScheduler(intervalMs = 60 * 60 * 1000): void {
  const timer = setInterval(() => {
    deactivateExpiredBatches().catch((err) => {
      console.error('Scheduled expiry cleanup failed:', err);
    });
  }, intervalMs);
  timer.unref();
}
