import { DbConnection, HttpError } from '../singleton/DatabaseManager';
import { BaseUser, RoleProfileResult, RoleRegistrationPayload } from '../factory/BaseUser';
import { UserFactory } from '../factory/UserFactory';
import { UserFactoryRegistry } from '../factory/UserFactoryRegistry';
import { UserRole } from '../../types';

function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}

function assertValid(condition: boolean, status: number, message: string): void {
  condition || fail(status, message);
}

const NAME_REGEX = /^[A-Za-z]+(?:\s+[A-Za-z]+)*$/;
const BD_PHONE_REGEX = /^\+880\d{10}$/;

function assertValidPhone(rawPhone?: string): void {
  const phone = String(rawPhone ?? '').trim();
  assertValid(BD_PHONE_REGEX.test(phone), 400, 'Phone number must be +880 followed by 10 digits.');
  assertValid(!/^(\d)\1{9}$/.test(phone.slice(4)), 400, 'Phone number digits cannot all be the same.');
}

// Role signup rules
const ROLE_POLICIES: Record<string, (payload: RoleRegistrationPayload) => void> = {
  ADMIN: () => fail(403, 'Admin accounts cannot be self-registered. Only one Admin is permitted.'),
  CUSTOMER: (p) => {
    const name = String(p.fullName ?? '').trim();
    assertValid(NAME_REGEX.test(name) && name.length >= 2, 400, 'Full name must contain only alphabets.');
    assertValid(Boolean(p.deliveryAddress?.trim()), 400, 'Customer registration requires deliveryAddress.');
    assertValidPhone(p.phone);
  },
  VENDOR: (p) => {
    assertValid(Boolean(p.pharmacyName?.trim() && p.tradeLicenseNo?.trim()), 400, 'Vendor registration requires pharmacyName and tradeLicenseNo.');
    assertValidPhone(p.phone);
    const discount = Number(p.discountPercent ?? 0);
    assertValid(Number.isInteger(discount) && discount >= 0 && discount <= 5, 400, 'Vendor discountPercent must be 0 or an integer between 1 and 5.');
    assertValid(Boolean(p.contractAccepted), 400, 'Vendor registration requires agreeing to the 3% Admin Commission Contract.');
  },
  RIDER: (p) => {
    const name = String(p.fullName ?? '').trim();
    assertValid(NAME_REGEX.test(name) && name.length >= 2, 400, 'Full name must contain only alphabets.');
    assertValidPhone(p.phone);
  },
};

const ROLE_FALLBACK_PERMISSIONS: Record<string, string[]> = {
  ADMIN: ['verify_vendor', 'curate_catalog', 'view_audits'],
};

// User factory proxy
export class UserFactoryProxy extends UserFactory {
  constructor(
    private readonly role: UserRole,
    private readonly realFactory: UserFactory | null
  ) {
    super();
  }

  // Returns a Proxy wrapping the Concrete Creator for `role`
  public static forRole(role: UserRole): UserFactoryProxy {
    const realFactory = UserFactoryRegistry.getInstance().getFactory(role);
    return new UserFactoryProxy(role, realFactory);
  }

  // Verifies role access and payload rules
  private verifyAccessAndPayload(payload: RoleRegistrationPayload): UserFactory {
    const policy = ROLE_POLICIES[this.role] ?? (() => fail(400, 'Invalid role. Public registration supports CUSTOMER, VENDOR, or RIDER.'));
    policy(payload);
    assertValid(/^[^\s@]+@(gmail\.com|outlook\.com|meditrack\.bd)$/i.test(String(payload.email ?? '').trim()), 400, 'Email must end with @gmail.com, @outlook.com, or @meditrack.bd.');
    assertValid(/^[a-z0-9_.-]{3,30}$/.test(String(payload.username ?? '').trim().toLowerCase()), 400, 'Username must be 3-30 characters using letters, numbers, dots, underscores, or hyphens.');
    return this.realFactory ?? fail(400, `Unsupported user role: ${this.role}`);
  }

  // Verifies then delegates createUser()
  public createUser(payload: RoleRegistrationPayload): BaseUser {
    return this.verifyAccessAndPayload(payload).createUser(payload);
  }

  // Returns role permissions
  public getPermissions(): string[] {
    return this.realFactory?.getPermissions() ?? ROLE_FALLBACK_PERMISSIONS[this.role] ?? fail(403, `Access denied for role: ${this.role}`);
  }

  // Verifies then delegates createAndSaveProfile()
  public async createAndSaveProfile(
    conn: DbConnection,
    userId: number,
    payload: RoleRegistrationPayload
  ): Promise<{ user: BaseUser; profile: RoleProfileResult }> {
    const verifiedFactory = this.verifyAccessAndPayload(payload);
    return verifiedFactory.createAndSaveProfile(conn, userId, payload);
  }
}
