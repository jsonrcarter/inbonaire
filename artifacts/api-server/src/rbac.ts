import { Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import { logger, logSecurityEvent } from "./logger";
import express from "express";

// Extend express session
declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

// User roles (must match the schema.ts userRoleEnum)
type UserRole = 'CUSTOMER' | 'BUSINESS' | 'MANAGER' | 'ADMIN' | 'SUPERADMIN' | 'SUPPORT' | 'DRIVER';

// Define role hierarchy (higher roles inherit permissions from lower roles)
const roleHierarchy: Record<string, UserRole[]> = {
  'SUPERADMIN': ['ADMIN', 'MANAGER', 'BUSINESS', 'CUSTOMER'],
  'ADMIN': ['MANAGER', 'BUSINESS', 'CUSTOMER'],
  'MANAGER': ['BUSINESS', 'CUSTOMER'],
  'BUSINESS': ['CUSTOMER'],
  'CUSTOMER': [],
  'DRIVER': []
};

// Default permissions mapping
const defaultPermissions = {
  // Superadmin can do everything
  'SUPERADMIN': {
    'USER': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'BUSINESS': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'ORDER': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'PAYMENT': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'ANALYTICS': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'CONTENT': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'ADMIN': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'SYSTEM': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'RETURN': ['READ', 'WRITE', 'DELETE', 'MANAGE']
  },
  // Admin can manage everything except other admins and system
  'ADMIN': {
    'USER': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'BUSINESS': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'ORDER': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'PAYMENT': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'ANALYTICS': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'CONTENT': ['READ', 'WRITE', 'DELETE', 'MANAGE'],
    'ADMIN': ['READ'],
    'SYSTEM': ['READ'],
    'RETURN': ['READ', 'WRITE', 'DELETE', 'MANAGE']
  },
  // Managers can only edit content and view data
  'MANAGER': {
    'USER': ['READ'],
    'BUSINESS': ['READ'],
    'ORDER': ['READ'],
    'PAYMENT': ['READ'],
    'ANALYTICS': ['READ'],
    'CONTENT': ['READ', 'WRITE'],
    'ADMIN': [],
    'SYSTEM': [],
    'RETURN': ['READ', 'WRITE']
  },
  // Business users can manage their own business
  'BUSINESS': {
    'USER': [],
    'BUSINESS': ['READ', 'WRITE'],
    'ORDER': ['READ', 'WRITE'],
    'PAYMENT': ['READ'],
    'ANALYTICS': ['READ'],
    'CONTENT': [],
    'ADMIN': [],
    'SYSTEM': [],
    'RETURN': ['READ', 'WRITE']
  },
  // Customers have limited access
  'CUSTOMER': {
    'USER': [],
    'BUSINESS': ['READ'],
    'ORDER': ['READ', 'WRITE'],
    'PAYMENT': ['READ', 'WRITE'],
    'ANALYTICS': [],
    'CONTENT': [],
    'ADMIN': [],
    'SYSTEM': [],
    'RETURN': ['READ']
  },
  // Support agents can read/manage orders, refunds, returns, and users (read-only)
  'SUPPORT': {
    'USER': ['READ'],
    'BUSINESS': ['READ'],
    'ORDER': ['READ', 'WRITE'],
    'PAYMENT': ['READ'],
    'ANALYTICS': ['READ'],
    'CONTENT': ['READ'],
    'ADMIN': [],
    'SYSTEM': [],
    'RETURN': ['READ', 'WRITE', 'MANAGE']
  },
  // Drivers can read and update their own assigned delivery orders
  'DRIVER': {
    'USER': [],
    'BUSINESS': ['READ'],
    'ORDER': ['READ', 'WRITE'],
    'PAYMENT': [],
    'ANALYTICS': [],
    'CONTENT': [],
    'ADMIN': [],
    'SYSTEM': [],
    'RETURN': []
  }
};

/**
 * Check if a user has permission for an action
 */
export async function hasPermission(
  userId: number, 
  resourceType: string, 
  permissionType: string
): Promise<boolean> {
  try {
    // Get user first
    const user = await storage.getUser(userId);
    if (!user || !user.role) {
      return false;
    }

    // Get all permissions for the user's role
    const permissions = await storage.getPermissionsByRole(user.role);
    
    // Check direct permission
    const directPermission = permissions.find(p => 
      p.resourceType === resourceType && 
      p.permissionType === permissionType
    );

    if (directPermission) {
      return true;
    }

    // Check inherited permissions through role hierarchy
    const userRole = user.role as string;
    const inheritedRoles = roleHierarchy[userRole] || [];
    for (const inheritedRole of inheritedRoles) {
      const inheritedPermissions = await storage.getPermissionsByRole(inheritedRole);
      const hasInheritedPermission = inheritedPermissions.some(p => 
        p.resourceType === resourceType && 
        p.permissionType === permissionType
      );
      
      if (hasInheritedPermission) {
        return true;
      }
    }

    // Check default permissions if no database permissions found
    const rolePermissions = defaultPermissions[userRole as keyof typeof defaultPermissions] || {};
    const resourcePermissions = rolePermissions[resourceType as keyof typeof rolePermissions] || [];
    
    return (resourcePermissions as string[]).includes(permissionType);
  } catch (error) {
    logger.error('Permission check failed:', error);
    return false;
  }
}

/**
 * Middleware to check if a user has permission for an action
 */
export function requirePermission(resourceType: string, permissionType: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.session.userId == null) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const hasAccess = await hasPermission(
      req.session.userId,
      resourceType,
      permissionType
    );

    if (hasAccess) {
      return next();
    }

    // Log access denied
    logger.warn(`Access denied: User ${req.session.userId} attempted ${permissionType} on ${resourceType}`);
    return res.status(403).json({ error: 'Permission denied' });
  };
}

/**
 * Middleware to require superadmin role
 */
export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.session.userId == null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Get user and check if superadmin
  return storage.getUser(req.session.userId)
    .then(user => {
      if (user && user.role === 'SUPERADMIN') {
        return next();
      }
      logger.warn(`Superadmin access denied: User ${req.session.userId}`);
      return res.status(403).json({ error: 'Superadmin permission required' });
    })
    .catch(error => {
      logger.error('Superadmin check failed:', error);
      return res.status(500).json({ error: 'Internal server error' });
    });
}

/**
 * Middleware to require admin or higher role
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.session.userId == null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Get user and check if admin or superadmin
  return storage.getUser(req.session.userId)
    .then(user => {
      if (user && (user.role === 'ADMIN' || user.role === 'SUPERADMIN')) {
        return next();
      }
      logger.warn(`Admin access denied: User ${req.session.userId}`);
      return res.status(403).json({ error: 'Admin permission required' });
    })
    .catch(error => {
      logger.error('Admin check failed:', error);
      return res.status(500).json({ error: 'Internal server error' });
    });
}

/**
 * Middleware to require manager or higher role
 */
export function requireManager(req: Request, res: Response, next: NextFunction) {
  if (req.session.userId == null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Get user and check if manager or higher
  return storage.getUser(req.session.userId)
    .then(user => {
      if (user && (user.role === 'MANAGER' || user.role === 'ADMIN' || user.role === 'SUPERADMIN')) {
        return next();
      }
      logger.warn(`Manager access denied: User ${req.session.userId}`);
      return res.status(403).json({ error: 'Manager permission required' });
    })
    .catch(error => {
      logger.error('Manager check failed:', error);
      return res.status(500).json({ error: 'Internal server error' });
    });
}

/**
 * Middleware to check if a user has one of the specified roles
 * This is more flexible than the individual role middlewares
 */
export function rbacMiddleware(allowedRoles: UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.session.userId == null) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    try {
      const user = await storage.getUser(req.session.userId);
      
      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }
      
      // Check if user role is in the allowed roles
      if (user.role && allowedRoles.includes(user.role as UserRole)) {
        return next();
      }

      // Check inherited roles through hierarchy
      if (user.role) {
        const userRole = user.role as UserRole;
        for (const allowedRole of allowedRoles) {
          if (roleHierarchy[userRole]?.includes(allowedRole)) {
            return next();
          }
        }
      }
      
      logger.warn(`RBAC access denied: User ${req.session.userId} with role ${user.role} attempted to access a resource restricted to ${allowedRoles.join(', ')}`);
      return res.status(403).json({ error: 'Permission denied' });
    } catch (error) {
      logger.error('RBAC check failed:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
}

/**
 * Authentication middleware for all protected routes
 * This simply ensures the user is logged in before proceeding
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  // Check both passport auth ((req as any).isAuthenticated/(req as any).user) and session-based auth (req.session.userId)
  const isPassportAuth = (req as any).isAuthenticated && (req as any).isAuthenticated() && (req as any).user;
  const isSessionAuth = req.session && req.session.userId != null;
  
  if (!isPassportAuth && !isSessionAuth) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // If passport auth, ensure req.session.userId is also set for consistency
  if (isPassportAuth && !isSessionAuth && (req as any).user) {
    req.session.userId = (req.user as any).id;
  }
  
  // If session auth but no (req as any).user, fetch and set the user for route handlers
  if (!(req as any).user && isSessionAuth && req.session.userId != null) {
    try {
      const user = await storage.getUser(req.session.userId);
      if (user) {
        (req as any).user = user;
      } else {
        return res.status(401).json({ error: 'User not found' });
      }
    } catch (error) {
      logger.error('Error fetching user in authMiddleware:', error);
      return res.status(500).json({ error: 'Authentication error' });
    }
  }

  // Enforce forced-password-change: block all endpoints until password is changed
  if ((req.user as any)?.passwordResetRequired) {
    const allowedPaths = new Set(['/api/user/forced-change-password', '/api/logout', '/api/user']);
    if (!allowedPaths.has(req.path)) {
      return res.status(403).json({ error: 'PASSWORD_CHANGE_REQUIRED', message: 'Please change your password before continuing.' });
    }
  }

  return next();
}

export function verifyBusinessOwnership() {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!(req as any).isAuthenticated() || !(req as any).user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const user = req.user as any;
    const businessId = parseInt(req.params.businessId as string || req.params.id as string, 10);

    if (isNaN(businessId)) {
      return next();
    }

    if (user.role === 'ADMIN' || user.role === 'SUPERADMIN' || user.role === 'SUPPORT') {
      return next();
    }

    try {
      const businessAccount = await storage.getBusinessAccountByUserId(user.id);
      if (businessAccount && businessAccount.businessId === businessId) {
        return next();
      }

      logger.warn(`Business ownership denied: User ${user.id} tried to access business ${businessId}`);
      return res.status(403).json({ error: 'You do not own this business' });
    } catch (error) {
      logger.error('Business ownership check failed:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
}

export async function initializePermissions() {
  logger.info('Initializing RBAC permissions');
  
  try {
    // Check if permissions already exist
    const existingPermissions = await storage.getAllPermissions();
    
    if (existingPermissions.length > 0) {
      logger.info('Permissions already initialized');
      return;
    }
    
    // Add default permissions from the defaultPermissions object
    for (const [role, resources] of Object.entries(defaultPermissions)) {
      for (const [resourceType, permissions] of Object.entries(resources)) {
        for (const permissionType of permissions) {
          await storage.createPermission({
            role: role as UserRole,
            resourceType: resourceType as any,
            permissionType: permissionType as any,
          });
        }
      }
    }
    
    logSecurityEvent('Default permissions initialized successfully');
    logger.info('Default permissions initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize permissions:', error);
    throw error;
  }
}