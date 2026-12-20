import { DatabaseManager } from '../singleton/DatabaseManager';

export interface NewMedicineEvent {
  medicineId: number;
  brandName: string;
  genericName: string;
  dosageStrength: string;
  therapeuticCategory: string;
}

// Observer interface
export interface CatalogObserver {
  update(event: NewMedicineEvent): Promise<void>;
}

// Broadcast updates to subscribers
export class UserFeedBroadcastObserver implements CatalogObserver {
  async update(event: NewMedicineEvent): Promise<void> {
    const dbManager = DatabaseManager.getInstance();
    const subscribers = await dbManager.query<any[]>(
      `SELECT us.user_id
       FROM USER_SUBSCRIPTIONS us
       JOIN USERS u ON us.user_id = u.user_id
       WHERE us.is_subscribed = 1 AND u.role IN ('CUSTOMER', 'VENDOR')`
    );

    const title = `New Medicine Added: ${event.brandName} (${event.dosageStrength})`;
    const message = `Admin curated ${event.brandName} (${event.genericName} ${event.dosageStrength}) under ${event.therapeuticCategory}. View full clinical details and pharmacy offers now.`;

    await Promise.all(
      subscribers.map((sub) =>
        dbManager.query(
          `INSERT INTO USER_UPDATES (user_id, medicine_id, title, message, is_read)
           VALUES (?, ?, ?, ?, 0)`,
          [Number(sub.user_id), event.medicineId, title, message]
        )
      )
    );
  }
}

// Update publisher
export class CatalogUpdateSubject {
  private static readonly instance: CatalogUpdateSubject = new CatalogUpdateSubject();
  private readonly observers = new Set<CatalogObserver>();

  private constructor() {
    this.subscribe(new UserFeedBroadcastObserver());
  }

  static getInstance(): CatalogUpdateSubject {
    return CatalogUpdateSubject.instance;
  }

  subscribe(observer: CatalogObserver): void {
    this.observers.add(observer);
  }

  unsubscribe(observer: CatalogObserver): void {
    this.observers.delete(observer);
  }

  async notify(event: NewMedicineEvent): Promise<void> {
    for (const observer of this.observers) {
      await observer.update(event);
    }
  }
}
