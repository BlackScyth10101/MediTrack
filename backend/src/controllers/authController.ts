import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { DatabaseManager, HttpError } from '../patterns/singleton/DatabaseManager';
import { RoleRegistrationPayload } from '../patterns/factory/BaseUser';
import { UserFactoryProxy } from '../patterns/proxy/UserFactoryProxy';
import { signAuthToken } from '../middleware/authMiddleware';
import { AuthenticatedRequest, AuthTokenPayload, UserRole } from '../types';

const BCRYPT_SALT_ROUNDS = 10;

// Registration input
export interface CreateAccountInput {
  email: string;
  username: string;
  password: string;
  role: UserRole;
  fullName?: string;
  deliveryAddress?: string;
  pharmacyName?: string;
  tradeLicenseNo?: string;
  discountPercent?: number;
  contractAccepted?: boolean;
  phone?: string;
  vehicleType?: string;
  accessLevel?: string;
}

// Create user account
export async function createAccountWithFactory(
  input: CreateAccountInput
): Promise<{ token: string; user: AuthTokenPayload & Record<string, any> }> {
  const normalizedEmail = String(input.email).trim().toLowerCase();
  const normalizedUsername = String(input.username).trim().toLowerCase();

  const registrationPayload: RoleRegistrationPayload = {
    email: normalizedEmail,
    fullName: input.fullName,
    deliveryAddress: input.deliveryAddress,
    pharmacyName: input.pharmacyName,
    tradeLicenseNo: input.tradeLicenseNo,
    discountPercent: input.discountPercent,
    contractAccepted: input.contractAccepted,
    phone: input.phone,
    vehicleType: input.vehicleType,
    username: normalizedUsername,
  };

  // Validate signup via proxy before opening a DB transaction
  const userFactoryProxy = UserFactoryProxy.forRole(input.role);
  userFactoryProxy.createUser(registrationPayload);

  try {
    return await DatabaseManager.getInstance().withTransaction(async (conn) => {
      const [existingUsers] = await conn.query<any[]>(
        'SELECT user_id, email, username FROM USERS WHERE email = ? OR username = ?',
        [normalizedEmail, normalizedUsername]
      );
      if (existingUsers.length > 0) {
        const err: any = new Error(
          existingUsers[0].email === normalizedEmail
            ? 'An account with this email already exists.'
            : 'This username is already taken.'
        );
        err.statusCode = 409;
        throw err;
      }

      const passwordHash = await bcrypt.hash(String(input.password), BCRYPT_SALT_ROUNDS);
      const [userInsert] = await conn.execute<{ insertId: number }>(
        'INSERT INTO USERS (email, username, password_hash, role) VALUES (?, ?, ?, ?)',
        [normalizedEmail, normalizedUsername, passwordHash, input.role]
      );

      const userId = Number(userInsert.insertId);
      const {
        user: factoryUser,
        profile: { tokenRoleClaims, profileExtra },
      } = await userFactoryProxy.createAndSaveProfile(conn, userId, registrationPayload);

      // Subscribe to updates
      await conn.execute(
        'INSERT INTO USER_SUBSCRIPTIONS (user_id, is_subscribed) VALUES (?, 1)',
        [userId]
      );

      const tokenPayload: AuthTokenPayload = {
        userId,
        email: normalizedEmail,
        username: normalizedUsername,
        role: factoryUser.role,
        permissions: factoryUser.permissions,
        ...tokenRoleClaims,
      };

      return {
        token: signAuthToken(tokenPayload),
        user: { ...tokenPayload, ...profileExtra },
      };
    });
  } catch (err: any) {
    if (!err.statusCode && (err.message?.includes('UNIQUE') || err.code === 'ER_DUP_ENTRY')) {
      err.statusCode = 409;
      err.message = 'Duplicate email, username, or trade license number.';
    }
    throw err;
  }
}

// Register user
export async function register(req: Request, res: Response): Promise<void> {
  const {
    email,
    username,
    password,
    role,
    fullName,
    deliveryAddress,
    pharmacyName,
    tradeLicenseNo,
    discountPercent,
    contractAccepted,
    phone,
    vehicleType,
  } = req.body;

  if (!email || !username || !password || !role) {
    res.status(400).json({ error: 'email, username, password, and role are required.' });
    return;
  }

  const normalizedRole = String(role).toUpperCase() as UserRole;

  try {
    const created = await createAccountWithFactory({
      email,
      username,
      password,
      role: normalizedRole,
      fullName,
      deliveryAddress,
      pharmacyName,
      tradeLicenseNo,
      discountPercent: Number(discountPercent ?? 0),
      contractAccepted: Boolean(contractAccepted),
      phone,
      vehicleType,
    });
    res.status(201).json({
      message: 'User registered successfully.',
      ...created,
    });
  } catch (err: any) {
    const status = err instanceof HttpError ? err.status : err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Registration failed.' });
  }
}

// Login user
export async function login(req: Request, res: Response): Promise<void> {
  const rawIdentifier = req.body.identifier ?? req.body.email ?? req.body.username;
  const { password } = req.body;
  if (!rawIdentifier || !password) {
    res.status(400).json({ error: 'Email or username and password are required.' });
    return;
  }

  const loginIdentifier = String(rawIdentifier).trim().toLowerCase();

  try {
    const dbManager = DatabaseManager.getInstance();
    const users = await dbManager.query<any[]>(
      'SELECT user_id, email, username, password_hash, role FROM USERS WHERE email = ? OR username = ?',
      [loginIdentifier, loginIdentifier]
    );

    if (!users.length) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const userRow = users[0];
    const isMatch = await bcrypt.compare(String(password), userRow.password_hash);
    if (!isMatch) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const role = userRow.role as UserRole;
    const permissions = UserFactoryProxy.forRole(role).getPermissions();
    const tokenPayload: AuthTokenPayload = {
      userId: Number(userRow.user_id),
      email: userRow.email,
      username: userRow.username,
      role,
      permissions,
    };

    let profileExtra: Record<string, any> = {};

    if (role === 'CUSTOMER') {
      const rows = await dbManager.query<any[]>(
        'SELECT customer_id, full_name, delivery_address, phone FROM CUSTOMERS WHERE user_id = ?',
        [userRow.user_id]
      );
      if (rows.length) {
        tokenPayload.customerId = Number(rows[0].customer_id);
        profileExtra = {
          fullName: rows[0].full_name,
          deliveryAddress: rows[0].delivery_address,
          phone: rows[0].phone || '',
        };
      }
    } else if (role === 'VENDOR') {
      const rows = await dbManager.query<any[]>(
        'SELECT vendor_id, pharmacy_name, trade_license_no, phone, discount_percent, is_approved FROM VENDORS WHERE user_id = ?',
        [userRow.user_id]
      );
      if (rows.length) {
        tokenPayload.vendorId = Number(rows[0].vendor_id);
        profileExtra = {
          pharmacyName: rows[0].pharmacy_name,
          tradeLicenseNo: rows[0].trade_license_no,
          phone: rows[0].phone || '',
          discountPercent: Number(rows[0].discount_percent || 0),
          isApproved: Boolean(rows[0].is_approved),
        };
      }
    } else if (role === 'ADMIN') {
      const rows = await dbManager.query<any[]>(
        'SELECT admin_id, username, access_level FROM ADMINS WHERE user_id = ?',
        [userRow.user_id]
      );
      if (rows.length) {
        tokenPayload.adminId = Number(rows[0].admin_id);
        profileExtra = {
          username: rows[0].username,
          accessLevel: rows[0].access_level,
        };
      }
    } else if (role === 'RIDER') {
      const rows = await dbManager.query<any[]>(
        'SELECT rider_id, full_name, phone, vehicle_type, is_available FROM RIDERS WHERE user_id = ?',
        [userRow.user_id]
      );
      if (rows.length) {
        tokenPayload.riderId = Number(rows[0].rider_id);
        profileExtra = {
          fullName: rows[0].full_name,
          phone: rows[0].phone,
          vehicleType: rows[0].vehicle_type,
          isAvailable: Boolean(rows[0].is_available),
        };
      }
    }

    const token = signAuthToken(tokenPayload);

    res.json({
      token,
      user: {
        ...tokenPayload,
        ...profileExtra,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed.' });
  }
}

// Get current user
export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    const userRows = await dbManager.query<any[]>(
      'SELECT username FROM USERS WHERE user_id = ?',
      [req.user.userId]
    );
    const baseUsername = userRows[0]?.username || req.user.username;
    let profileExtra: Record<string, any> = { username: baseUsername };

    if (req.user.role === 'CUSTOMER') {
      const rows = await dbManager.query<any[]>(
        'SELECT customer_id, full_name, delivery_address, phone FROM CUSTOMERS WHERE user_id = ?',
        [req.user.userId]
      );
      if (rows.length) {
        profileExtra = {
          fullName: rows[0].full_name,
          deliveryAddress: rows[0].delivery_address,
          phone: rows[0].phone || '',
        };
      }
    } else if (req.user.role === 'VENDOR') {
      const rows = await dbManager.query<any[]>(
        'SELECT vendor_id, pharmacy_name, trade_license_no, phone, discount_percent, is_approved FROM VENDORS WHERE user_id = ?',
        [req.user.userId]
      );
      if (rows.length) {
        profileExtra = {
          pharmacyName: rows[0].pharmacy_name,
          tradeLicenseNo: rows[0].trade_license_no,
          phone: rows[0].phone || '',
          discountPercent: Number(rows[0].discount_percent || 0),
          isApproved: Boolean(rows[0].is_approved),
        };
      }
    } else if (req.user.role === 'ADMIN') {
      const rows = await dbManager.query<any[]>(
        'SELECT admin_id, username, access_level FROM ADMINS WHERE user_id = ?',
        [req.user.userId]
      );
      if (rows.length) {
        profileExtra = {
          username: rows[0].username,
          accessLevel: rows[0].access_level,
        };
      }
    } else if (req.user.role === 'RIDER') {
      const rows = await dbManager.query<any[]>(
        'SELECT rider_id, full_name, phone, vehicle_type, is_available FROM RIDERS WHERE user_id = ?',
        [req.user.userId]
      );
      if (rows.length) {
        profileExtra = {
          fullName: rows[0].full_name,
          phone: rows[0].phone,
          vehicleType: rows[0].vehicle_type,
          isAvailable: Boolean(rows[0].is_available),
        };
      }
    }

    res.json({
      user: {
        ...req.user,
        username: baseUsername,
        ...profileExtra,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load profile.' });
  }
}

// Update customer address
export async function updateDeliveryAddress(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const customerId = req.user?.customerId;
  if (!customerId) {
    res.status(403).json({ error: 'Customer profile is required.' });
    return;
  }

  const deliveryAddress = String(req.body?.deliveryAddress ?? '').trim();
  if (deliveryAddress.length < 5) {
    res.status(400).json({ error: 'Please enter a valid delivery address (at least 5 characters).' });
    return;
  }

  try {
    await DatabaseManager.getInstance().query(
      'UPDATE CUSTOMERS SET delivery_address = ? WHERE customer_id = ?',
      [deliveryAddress, customerId]
    );
    res.json({
      message: 'Delivery address updated.',
      deliveryAddress,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update delivery address.' });
  }
}

// Update customer profile
export async function updateCustomerProfile(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user?.userId;
  const customerId = req.user?.customerId;
  if (!userId || !customerId) {
    res.status(403).json({ error: 'Customer profile is required.' });
    return;
  }

  const fullName = String(req.body?.fullName ?? '').trim();
  const deliveryAddress = String(req.body?.deliveryAddress ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim();
  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');

  if (!/^[A-Za-z]+(?:\s+[A-Za-z]+)*$/.test(fullName) || fullName.length < 2) {
    res.status(400).json({ error: 'Full name must contain only alphabets.' });
    return;
  }
  if (deliveryAddress.length < 5) {
    res.status(400).json({ error: 'Delivery address must be at least 5 characters.' });
    return;
  }
  if (!/^\+880\d{10}$/.test(phone)) {
    res.status(400).json({ error: 'Phone number must be +880 followed by 10 digits.' });
    return;
  }
  if (/^(\d)\1{9}$/.test(phone.slice(4))) {
    res.status(400).json({ error: 'Phone number digits cannot all be the same.' });
    return;
  }
  if (newPassword && newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }

  try {
    await DatabaseManager.getInstance().withTransaction(async (conn) => {
      if (newPassword) {
        if (!currentPassword) {
          throw new HttpError(400, 'Current password is required to set a new password.');
        }
        const [users] = await conn.query<any[]>('SELECT password_hash FROM USERS WHERE user_id = ?', [userId]);
        const isMatch = users.length && (await bcrypt.compare(currentPassword, users[0].password_hash));
        if (!isMatch) {
          throw new HttpError(401, 'Current password is incorrect.');
        }
        const newHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
        await conn.execute('UPDATE USERS SET password_hash = ? WHERE user_id = ?', [newHash, userId]);
      }

      await conn.execute(
        'UPDATE CUSTOMERS SET full_name = ?, delivery_address = ?, phone = ? WHERE customer_id = ?',
        [fullName, deliveryAddress, phone, customerId]
      );
    });

    res.json({
      message: newPassword ? 'Profile and password updated.' : 'Profile updated.',
      fullName,
      deliveryAddress,
      phone,
    });
  } catch (err: any) {
    res.status(err instanceof HttpError ? err.status : 500).json({
      error: err.message || 'Failed to update profile.',
    });
  }
}
