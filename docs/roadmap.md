# Roadmap de desarrollo

| Etapa | Alcance | Estado |
|---|---|---|
| 0 | Auditoría, respaldo y decisión de carpeta oficial | ✅ Completada |
| 1 | Monorepo, NestJS, Prisma, correcciones del frontend y documentación | ✅ Completada |
| 2 | Modelo de datos definitivo, migraciones y seed | ⏳ Siguiente |
| 3 | CRUD de vehículos con borrado lógico y Swagger | Pendiente |
| 4 | Autenticación, roles, CAPTCHA, bloqueo, recuperación y auditoría | Pendiente |
| 5 | Integración del frontend con la API y panel administrativo | Pendiente |
| 6 | Favoritos persistentes, comparador, simulador, cotizaciones y carrito | Pendiente |
| 7 | Reportes PDF y dashboard de gráficos | Pendiente |
| 8 | Pruebas, accesibilidad y auditoría responsive | Pendiente |
| 9 | Docker, Kubernetes, CI/CD y despliegue gratuito | Pendiente |
| 10 | Manuales, datos demo y preparación de la defensa | Pendiente |

## Próximo paso recomendado

Diseñar y validar el modelo de datos de la etapa 2 antes de escribir controladores:

- `User`, `Role`, `Permission`, `RefreshToken`, `PasswordResetToken`, `LoginAttempt`, `AuditLog`.
- `Brand`, `VehicleModel`, `Vehicle`, `VehicleImage`.
- `Favorite`, `Lead`, `Quote`, `Order`, `OrderItem`, `FinancingSimulation`.

Cada entidad de negocio debe incluir `createdAt`, `updatedAt` y `deletedAt` cuando aplique borrado lógico.
