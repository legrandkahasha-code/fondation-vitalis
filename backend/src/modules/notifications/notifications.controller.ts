import { Controller, Post, Sse, Req, Query, UseGuards, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { NotificationsService, NotificationPayload } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** Génère un ticket SSE à usage unique (30s) afin de ne jamais transmettre le JWT dans l'URL. */
  @UseGuards(JwtAuthGuard)
  @Post('sse-ticket')
  createSseTicket(@Req() req: any): { ticket: string } {
    const ticket = this.notifications.issueSseTicket({
      id: req.user.id,
      etablissementId: req.user.etablissementId,
      role: req.user.role,
    });
    return { ticket };
  }

  /**
   * SSE stream authentifié par ticket opaque à usage unique (sans JWT dans l'URL).
   */
  @Public()
  @Sse('sse')
  sse(@Query('ticket') ticket: string): Observable<MessageEvent> {
    const user = this.notifications.consumeSseTicket(ticket);
    if (!user) {
      throw new UnauthorizedException('Ticket SSE invalide ou expiré.');
    }
    return this.notifications.streamForUser(user).pipe(
      map((payload: NotificationPayload) => ({ data: payload } as unknown as MessageEvent)),
    );
  }
}
