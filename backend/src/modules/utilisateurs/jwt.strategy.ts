import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UtilisateursService } from './utilisateurs.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private utilisateursService: UtilisateursService,
  ) {
    const jwtSecret = configService.get<string>('JWT_SECRET');
    if (!jwtSecret || jwtSecret.trim().length === 0) {
      throw new Error(
        'FATAL SECURITY CONFIGURATION ERROR: JWT_SECRET environment variable is not defined or is empty! ' +
        'Cannot start application with insecure authentication.',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: any) {
    // Sécurité ANSSI/OWASP (CWE-287) : Interdiction absolue d'utiliser un Refresh Token comme Bearer Access Token
    if (payload?.token_type === 'refresh' || (payload?.token_type && payload.token_type !== 'access')) {
      throw new UnauthorizedException('Jeton invalide : un jeton d’accès (access token) valide est requis.');
    }
    const user = await this.utilisateursService.validateUser(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
