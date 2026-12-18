import { Response } from 'express';
import { DatabaseManager } from '../patterns/singleton/DatabaseManager';
import { AuthenticatedRequest } from '../types';

// Get user updates
export async function getMyRecentUpdates(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user!.userId;

  try {
    const dbManager = DatabaseManager.getInstance();
    const [subRows, updateRows] = await Promise.all([
      dbManager.query<any[]>(
        'SELECT is_subscribed FROM USER_SUBSCRIPTIONS WHERE user_id = ?',
        [userId]
      ),
      dbManager.queryCamel(
        `SELECT update_id, medicine_id, title, message, is_read, created_at
         FROM USER_UPDATES WHERE user_id = ? ORDER BY update_id DESC LIMIT 40`,
        [userId]
      ),
    ]);

    const isSubscribed = subRows.length ? Boolean(subRows[0].is_subscribed) : true;
    const updates = updateRows.map((u) => ({
      ...u,
      medicineId: u.medicineId ? Number(u.medicineId) : null,
      isRead: Boolean(u.isRead),
    }));

    res.json({
      isSubscribed,
      unreadCount: updates.filter((u) => !u.isRead).length,
      updates,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load recent updates.' });
  }
}

// Mark update read
export async function markUpdateAsRead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user!.userId;
  const updateId = Number(req.params.updateId);
  if (!Number.isInteger(updateId) || updateId <= 0) {
    res.status(400).json({ error: 'Invalid updateId parameter.' });
    return;
  }

  try {
    await DatabaseManager.getInstance().query(
      'UPDATE USER_UPDATES SET is_read = 1 WHERE update_id = ? AND user_id = ?',
      [updateId, userId]
    );
    res.json({ message: 'Update marked as read.', updateId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to mark update as read.' });
  }
}

// Toggle subscription
export async function updateMySubscription(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user!.userId;
  const isSubscribed = Boolean(req.body?.isSubscribed);

  try {
    const dbManager = DatabaseManager.getInstance();
    const existing = await dbManager.query<any[]>(
      'SELECT subscription_id FROM USER_SUBSCRIPTIONS WHERE user_id = ?',
      [userId]
    );

    if (existing.length) {
      await dbManager.query(
        'UPDATE USER_SUBSCRIPTIONS SET is_subscribed = ? WHERE user_id = ?',
        [isSubscribed ? 1 : 0, userId]
      );
    } else {
      await dbManager.query(
        'INSERT INTO USER_SUBSCRIPTIONS (user_id, is_subscribed) VALUES (?, ?)',
        [userId, isSubscribed ? 1 : 0]
      );
    }

    res.json({
      message: isSubscribed
        ? 'Subscribed to new medicine announcements.'
        : 'Unsubscribed from new medicine announcements.',
      isSubscribed,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update subscription.' });
  }
}
