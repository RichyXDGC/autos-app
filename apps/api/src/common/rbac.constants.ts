/** Nombres de rol persistidos en la tabla `roles`. */
export const ROLES = {
  ADMIN: 'Administrador',
  SELLER: 'Vendedor',
  CLIENT: 'Cliente',
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

/** Códigos de permiso persistidos en la tabla `permissions`. */
export const PERMISSIONS = {
  USERS_READ: 'users:read',
  USERS_MANAGE: 'users:manage',
  VEHICLES_READ: 'vehicles:read',
  VEHICLES_MANAGE: 'vehicles:manage',
  LEADS_READ: 'leads:read',
  LEADS_MANAGE: 'leads:manage',
  QUOTES_MANAGE: 'quotes:manage',
  ORDERS_READ: 'orders:read',
  ORDERS_MANAGE: 'orders:manage',
  REPORTS_READ: 'reports:read',
  AUDIT_READ: 'audit:read',
  SETTINGS_MANAGE: 'settings:manage',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface PermissionDefinition {
  code: PermissionCode;
  name: string;
  module: string;
  description: string;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  { code: PERMISSIONS.USERS_READ, name: 'Ver usuarios', module: 'users', description: 'Consultar usuarios del sistema' },
  { code: PERMISSIONS.USERS_MANAGE, name: 'Gestionar usuarios', module: 'users', description: 'Crear, editar y asignar roles' },
  { code: PERMISSIONS.VEHICLES_READ, name: 'Ver vehículos', module: 'vehicles', description: 'Consultar el catálogo' },
  { code: PERMISSIONS.VEHICLES_MANAGE, name: 'Gestionar vehículos', module: 'vehicles', description: 'Crear y editar vehículos' },
  { code: PERMISSIONS.LEADS_READ, name: 'Ver leads', module: 'leads', description: 'Consultar solicitudes de contacto' },
  { code: PERMISSIONS.LEADS_MANAGE, name: 'Gestionar leads', module: 'leads', description: 'Atender y asignar leads' },
  { code: PERMISSIONS.QUOTES_MANAGE, name: 'Gestionar cotizaciones', module: 'quotes', description: 'Crear y enviar cotizaciones' },
  { code: PERMISSIONS.ORDERS_READ, name: 'Ver órdenes', module: 'orders', description: 'Consultar órdenes propias o asignadas' },
  { code: PERMISSIONS.ORDERS_MANAGE, name: 'Gestionar órdenes', module: 'orders', description: 'Crear y actualizar órdenes' },
  { code: PERMISSIONS.REPORTS_READ, name: 'Ver reportes', module: 'reports', description: 'Generar y consultar reportes' },
  { code: PERMISSIONS.AUDIT_READ, name: 'Ver auditoría', module: 'audit', description: 'Consultar registros de auditoría' },
  { code: PERMISSIONS.SETTINGS_MANAGE, name: 'Gestionar configuración', module: 'settings', description: 'Administrar ajustes del sistema' },
];

export const ROLE_PERMISSIONS: Record<RoleName, PermissionCode[]> = {
  [ROLES.ADMIN]: PERMISSION_DEFINITIONS.map((permission) => permission.code),
  [ROLES.SELLER]: [
    PERMISSIONS.VEHICLES_READ,
    PERMISSIONS.VEHICLES_MANAGE,
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.LEADS_MANAGE,
    PERMISSIONS.QUOTES_MANAGE,
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.ORDERS_MANAGE,
    PERMISSIONS.REPORTS_READ,
  ],
  [ROLES.CLIENT]: [PERMISSIONS.VEHICLES_READ, PERMISSIONS.ORDERS_READ],
};

export const ROLE_DEFINITIONS: Array<{ name: RoleName; description: string }> = [
  { name: ROLES.ADMIN, description: 'Acceso administrativo completo' },
  { name: ROLES.SELLER, description: 'Operaciones comerciales autorizadas' },
  { name: ROLES.CLIENT, description: 'Acceso a sus propias operaciones' },
];
