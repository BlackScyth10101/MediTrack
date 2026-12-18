import { DbConnection } from '../singleton/DatabaseManager';
import {
  BaseUser,
  CustomerUser,
  RiderUser,
  RoleProfileResult,
  RoleRegistrationPayload,
  VendorUser,
} from './BaseUser';

export {
  BaseUser,
  CustomerUser,
  RiderUser,
  VendorUser,
};
export type { RoleProfileResult, RoleRegistrationPayload };

// Abstract user factory
export abstract class UserFactory {
  // Create user
  public abstract createUser(payload: RoleRegistrationPayload): BaseUser;

  // Get role permissions
  public abstract getPermissions(): string[];

  // Register user
  public async createAndSaveProfile(
    conn: DbConnection,
    userId: number,
    payload: RoleRegistrationPayload
  ): Promise<{ user: BaseUser; profile: RoleProfileResult }> {
    const user = this.createUser(payload);
    const profile = await user.saveRoleProfile(conn, userId);
    return { user, profile };
  }
}

// Customer factory
export class CustomerUserFactory extends UserFactory {
  // Build customer
  public createUser(payload: RoleRegistrationPayload): BaseUser {
    if (!payload.fullName?.trim() || !payload.deliveryAddress?.trim()) {
      throw new Error('Customer registration requires fullName and deliveryAddress.');
    }
    return new CustomerUser(payload.fullName.trim(), payload.deliveryAddress.trim(), payload.phone?.trim() || '');
  }

  // Returns Customer RBAC permissions without branching on role.
  public getPermissions(): string[] {
    return [...CustomerUser.PERMISSIONS];
  }
}

// Vendor factory
export class VendorUserFactory extends UserFactory {
  // Build vendor
  public createUser(payload: RoleRegistrationPayload): BaseUser {
    if (!payload.pharmacyName?.trim() || !payload.tradeLicenseNo?.trim()) {
      throw new Error('Vendor registration requires pharmacyName and tradeLicenseNo.');
    }
    const discount = Number(payload.discountPercent ?? 0);
    if (!Number.isInteger(discount) || discount < 0 || discount > 5) {
      throw new Error('Vendor discountPercent must be 0 or an integer between 1 and 5.');
    }
    if (!payload.contractAccepted) {
      throw new Error('Vendor registration requires agreeing to the 3% Admin Commission Contract.');
    }
    return new VendorUser(payload.pharmacyName.trim(), payload.tradeLicenseNo.trim(), discount, true, payload.phone?.trim() || '');
  }

  // Returns Vendor RBAC permissions without branching on role.
  public getPermissions(): string[] {
    return [...VendorUser.PERMISSIONS];
  }
}

// Rider factory
export class RiderUserFactory extends UserFactory {
  // Build rider
  public createUser(payload: RoleRegistrationPayload): BaseUser {
    if (!payload.fullName?.trim() || !payload.phone?.trim()) {
      throw new Error('Rider registration requires fullName and phone.');
    }
    return new RiderUser(
      payload.fullName.trim(),
      payload.phone.trim(),
      payload.vehicleType?.trim() || 'Motorcycle'
    );
  }

  // Returns Rider RBAC permissions without branching on role.
  public getPermissions(): string[] {
    return [...RiderUser.PERMISSIONS];
  }
}
