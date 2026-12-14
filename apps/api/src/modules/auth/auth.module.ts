import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuditModule } from '../audit/audit.module';
import { MailModule } from '../mail/mail.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CaptchaService } from './captcha.service';
import { RbacService } from './rbac.service';

@Module({
  imports: [
    AuditModule,
    MailModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const secret = configService.get<string>('JWT_ACCESS_SECRET');
        if (!secret) {
          throw new Error('JWT_ACCESS_SECRET no está configurada');
        }
        return {
          secret,
          signOptions: {
            expiresIn: configService.get('JWT_ACCESS_EXPIRES_IN') ?? '15m',
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RbacService, CaptchaService],
  exports: [JwtModule, AuthService, RbacService, CaptchaService],
})
export class AuthModule {}
