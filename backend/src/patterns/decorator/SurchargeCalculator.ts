// 1. The Core Interface
// Every delivery option, whether Normal or decorated, MUST have a cost and a description.
export interface DeliveryCost {
  getCost(): number;
  getDescription(): string;
}

// 2. The Concrete Component (The Base Object — Normal Delivery = Tk 40.00)
export class NormalDelivery implements DeliveryCost {
  private readonly baseFee: number;

  constructor(baseFee = 40.0) {
    this.baseFee = baseFee;
  }

  public getCost(): number {
    return Number(this.baseFee.toFixed(2));
  }

  public getDescription(): string {
    return 'Normal Delivery (Tk 40)';
  }
}

// 3. The Abstract Decorator Base Class
// Wraps an existing DeliveryCost object
export abstract class DeliveryDecorator implements DeliveryCost {
  protected wrappedDelivery: DeliveryCost;

  constructor(delivery: DeliveryCost) {
    this.wrappedDelivery = delivery;
  }

  public abstract getCost(): number;
  public abstract getDescription(): string;
}

// 4. Concrete Decorator A: Saver Delivery (-Tk 10 discount on Normal Delivery)
export class SaverDeliveryDecorator extends DeliveryDecorator {
  public getCost(): number {
    return Number(Math.max(0, this.wrappedDelivery.getCost() - 10.0).toFixed(2));
  }

  public getDescription(): string {
    return this.wrappedDelivery.getDescription() + ' [+ Saver Delivery (-Tk 10)]';
  }
}

// 5. Concrete Decorator B: Priority Delivery (+Tk 20 express fee on Normal Delivery)
export class PriorityDeliveryDecorator extends DeliveryDecorator {
  public getCost(): number {
    return Number((this.wrappedDelivery.getCost() + 20.0).toFixed(2));
  }

  public getDescription(): string {
    return this.wrappedDelivery.getDescription() + ' [+ Priority Delivery (+Tk 20)]';
  }
}

export type DeliveryTier = 'normal' | 'saver' | 'priority';

export interface DeliveryFeeResult {
  tier: DeliveryTier;
  deliveryCharge: number;
  description: string;
}

const DELIVERY_TIER_BUILDERS: Record<string, (base: DeliveryCost) => DeliveryCost> = {
  normal: (base) => base,
  saver: (base) => new SaverDeliveryDecorator(base),
  priority: (base) => new PriorityDeliveryDecorator(base),
};

// Delivery fee calculator
export class DeliveryFeeCalculator {
  static calculate(rawTier = 'normal'): DeliveryFeeResult {
    const normalized = String(rawTier).toLowerCase();
    const builder = Object.prototype.hasOwnProperty.call(DELIVERY_TIER_BUILDERS, normalized)
      ? DELIVERY_TIER_BUILDERS[normalized]
      : DELIVERY_TIER_BUILDERS.normal;
    const tier: DeliveryTier = Object.prototype.hasOwnProperty.call(
      DELIVERY_TIER_BUILDERS,
      normalized
    )
      ? (normalized as DeliveryTier)
      : 'normal';

    const decorated = builder(new NormalDelivery());
    return {
      tier,
      deliveryCharge: decorated.getCost(),
      description: decorated.getDescription(),
    };
  }
}
