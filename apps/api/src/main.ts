import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import helmet from 'helmet';
import { join } from 'node:path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.setGlobalPrefix('api');
  // Confía en el primer proxy (Nginx, Render, Vercel) para resolver la IP real
  // del cliente con X-Forwarded-For. Es clave para el bloqueo por intentos de
  // login y para que req.secure funcione detrás de HTTPS terminado en el proxy.
  app.set('trust proxy', 1);

  // Las imágenes del catálogo pueden mostrarse desde el frontend en otro origen.
  // La documentación se sirve sin CSP para que Swagger UI y Scalar puedan
  // ejecutar sus propios scripts; el resto de la API conserva las cabeceras.
  const securityHeaders = helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const path = req.path;
    if (
      path === '/api/docs' ||
      path.startsWith('/api/docs/') ||
      path === '/api/reference' ||
      path.startsWith('/api/reference/')
    ) {
      next();
      return;
    }
    securityHeaders(req, res, next);
  });

  app.use(cookieParser());
  // Almacenamiento local de imágenes para entornos sin Cloudinary.
  // En producción `__dirname` es `apps/api/dist`; en desarrollo, `apps/api/src`.
  app.useStaticAssets(join(__dirname, '..', 'uploads'), { prefix: '/api/uploads/' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const configService = app.get(ConfigService);
  const port = Number(configService.get<string>('PORT') ?? 3000);
  const corsOrigins = (configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // --- Documentación OpenAPI ---
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AutoMarket API')
    .setDescription(
      'API REST de la plataforma de comercialización y gestión de vehículos. ' +
        'Incluye catálogo público, panel administrativo, autenticación JWT con refresh ' +
        'rotativo, roles/permisos, CAPTCHA visual propio y auditoría de accesos.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access token emitido por POST /api/auth/login',
      },
      'bearer',
    )
    .addTag('Auth', 'Registro, login, CAPTCHA y recuperación de contraseña')
    .addTag('Catálogo', 'Consulta pública de vehículos, marcas y modelos')
    .addTag('Vehículos', 'CRUD administrativo de vehículos e imágenes')
    .addTag('Marcas', 'CRUD administrativo de marcas')
    .addTag('Modelos', 'CRUD administrativo de modelos de vehículo')
    .addTag('Usuarios', 'Operaciones administrativas de usuarios y sesiones')
    .addTag('Estadísticas', 'KPIs y series para los gráficos del panel')
    .addTag('Reportes', 'Generación de reportes PDF en memoria')
    .addTag('Auditoría', 'Consulta de accesos y operaciones de seguridad')
    .addTag('Salud', 'Healthchecks de la API y la base de datos')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
    customSiteTitle: 'AutoMarket API — Swagger',
  });

  // Scalar se monta sobre el mismo documento OpenAPI si el paquete es
  // compatible con la versión de NestJS instalada.
  app.use(
    '/api/reference',
    apiReference({
      theme: 'default',
      spec: { content: document },
    }) as RequestHandler,
  );

  await app.listen(port);

  console.log(`API disponible en http://localhost:${port}/api`);
  console.log(`Swagger UI: http://localhost:${port}/api/docs`);
  console.log(`Scalar API Reference: http://localhost:${port}/api/reference`);
}

void bootstrap();
