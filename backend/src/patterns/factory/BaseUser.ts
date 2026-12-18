import { DbConnection } from '../singleton/DatabaseManager';
import { AuthTokenPayload, UserRole } from '../../types';

export interface RoleRegistrationPayload {
  email?: string;
  fullName?: string;
  deliveryAddress?: string;
  pharmacyName?: string;
  tradeLicenseNo?: string;
  discountPercent?: number;
  contractAccepted?: boolean;
  phone?: string;
  vehicleType?: string;
  username?: string;
  accessLevel?: string;
}

export interface RoleProfileResult {
  profileId: number;
  tokenRoleClaims: Partial<Pick<AuthTokenPayload, 'customerId' | 'vendorId' | 'adminId' | 'riderId'>>;
  profileExtra: Record<string, any>;
}

// Abstract user factory
export abstract class BaseUser {
  public abstract readonly role: UserRole;
  public abstract readonly permissions: string[];

  public abstract saveRoleProfile(conn: DbConnection, userId: number): Promise<RoleProfileResult>;
}

// Concrete user product for Customers; inserts profile details into CUSTOM...
export class CustomerUser extends BaseUser {
  public static readonly PERMISSIONS: readonly string[] = [
    'browse_catalog',
    'place_order',
    'track_order',
  ];

  public readonly role: UserRole = 'CUSTOMER';
  public readonly permissions: string[] = [...CustomerUser.PERMISSIONS];

  constructor(
    private readonly fullName: string,
    private readonly deliveryAddress: string,
    private readonly phone: string = ''
  ) {
    super();
  }

  // Persists the Customer profile
  public async saveRoleProfile(conn: DbConnection, userId: number): Promise<RoleProfileResult> {
    const [result] = await conn.execute<{ insertId: number }>(
      'INSERT INTO CUSTOMERS (user_id, full_name, delivery_address, phone) VALUES (?, ?, ?, ?)',
      [userId, this.fullName, this.deliveryAddress, this.phone]
    );
    const profileId = Number(result.insertId);
    return {
      profileId,
      tokenRoleClaims: { customerId: profileId },
      profileExtra: {
        fullName: this.fullName,
        deliveryAddress: this.deliveryAddress,
        phone: this.phone,
      },
    };
  }
}

// Concrete user product for Pharmacies; inserts into VENDORS with is_appro...
export class VendorUser extends BaseUser {
  public static readonly PERMISSIONS: readonly string[] = [
    'manage_inventory',
    'fulfill_suborder',
    'view_alerts',
  ];

  public readonly role: UserRole = 'VENDOR';
  public readonly permissions: string[] = [...VendorUser.PERMISSIONS];

  constructor(
    private readonly pharmacyName: string,
    private readonly tradeLicenseNo: string,
    private readonly discountPercent: number = 0,
    private readonly contractAccepted: boolean = true,
    private readonly phone: string = ''
  ) {
    super();
  }

  // Persists the Vendor profile awaiting Admin license verification.
  public async saveRoleProfile(conn: DbConnection, userId: number): Promise<RoleProfileResult> {
    const [result] = await conn.execute<{ insertId: number }>(
      'INSERT INTO VENDORS (user_id, pharmacy_name, trade_license_no, phone, discount_percent, contract_accepted, commission_rate, is_approved) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, this.pharmacyName, this.tradeLicenseNo, this.phone, this.discountPercent, this.contractAccepted ? 1 : 0, 3.0, 0]
    );
    const profileId = Number(result.insertId);
    return {
      profileId,
      tokenRoleClaims: { vendorId: profileId },
      profileExtra: {
        pharmacyName: this.pharmacyName,
        tradeLicenseNo: this.tradeLicenseNo,
        phone: this.phone,
        discountPercent: this.discountPercent,
        contractAccepted: this.contractAccepted,
        commissionRate: 3.0,
        isApproved: false,
      },
    };
  }
}

// Rider user
export class RiderUser extends BaseUser {
  public static readonly PERMISSIONS: readonly string[] = [
    'VIEW_DELIVERIES',
    'CLAIM_DELIVERY',
    'COLLECT_SUBORDER',
    'COMPLETE_DELIVERY',
  ];

  public readonly role: UserRole = 'RIDER';
  public readonly permissions: string[] = [...RiderUser.PERMISSIONS];

  constructor(
    private readonly fullName: string,
    private readonly phone: string,
    private readonly vehicleType: string = 'Motorcycle'
  ) {
    super();
  }

  // Save rider profile
  public async saveRoleProfile(conn: DbConnection, userId: number): Promise<RoleProfileResult> {
    const [result] = await conn.execute<{ insertId: number }>(
      'INSERT INTO RIDERS (user_id, full_name, phone, vehicle_type, is_available) VALUES (?, ?, ?, ?, 1)',
      [userId, this.fullName, this.phone, this.vehicleType]
    );
    const profileId = Number(result.insertId);
    return {
      profileId,
      tokenRoleClaims: { riderId: profileId },
      profileExtra: {
        fullName: this.fullName,
        phone: this.phone,
        vehicleType: this.vehicleType,
        isAvailable: true,
      },
    };
  }
}
