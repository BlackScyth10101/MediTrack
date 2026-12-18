import { UserRole } from '../../types';
import {
  CustomerUserFactory,
  RiderUserFactory,
  UserFactory,
  VendorUserFactory,
} from './UserFactory';

// Singleton factory registry
export class UserFactoryRegistry {
  private static instance: UserFactoryRegistry | null = null;
  private static instanceCount = 0;
  private readonly factories: Map<UserRole, UserFactory> = new Map();

  // Private constructor
  private constructor() {
    UserFactoryRegistry.instanceCount++;
    this.factories.set('CUSTOMER', new CustomerUserFactory());
    this.factories.set('VENDOR', new VendorUserFactory());
    this.factories.set('RIDER', new RiderUserFactory());
  }

  // Get registry instance
  public static getInstance(): UserFactoryRegistry {
    if (!UserFactoryRegistry.instance) {
      UserFactoryRegistry.instance = new UserFactoryRegistry();
    }
    return UserFactoryRegistry.instance;
  }

  // Get registry count
  public static getInstanceCount(): number {
    return UserFactoryRegistry.instanceCount;
  }

  // Register factory
  public registerFactory(role: UserRole, factory: UserFactory): void {
    this.factories.set(role, factory);
  }

  // Find factory by role
  public getFactory(role: UserRole): UserFactory | null {
    return this.factories.get(role) ?? null;
  }

  // List roles
  public getRegisteredRoles(): UserRole[] {
    return Array.from(this.factories.keys());
  }
}
