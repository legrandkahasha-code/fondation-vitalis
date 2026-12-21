import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Subject, Observable } from 'rxjs';
import { filter } from 'rxjs/operators';

export type NotificationEventType =
  // ─── Module Apprenant & Pédagogie ──────────────────────────────────────────
  | 'DEVOIR_NOTE'
  | 'NOTE_PUBLIEE'
  | 'COURS_PUBLIE'
  | 'CERTIFICAT_EMIS'
  | 'FILIERE_UPDATE'
  | 'FORMATION_UPDATE'
  | 'SEANCE_UPDATE'
  | 'ASSIDUITE_UPDATE'
  // ─── Module Admission ───────────────────────────────────────────────────────
  | 'ADMISSION_NEW_CANDIDATURE'
  | 'ADMISSION_CONFIRMED'
  | 'ADMISSION_INSCRIBED'
  | 'ADMISSION_STATUS_CHANGE'
  // ─── Module Landing / Actualités ────────────────────────────────────────────
  | 'ACTUALITE_UPDATE'
  | 'LANDING_UPDATE'
  | 'DEMANDE_ORIENTATION'
  // ─── Auth / Utilisateurs & Dossiers ─────────────────────────────────────────
  | 'auth'
  | 'UTILISATEUR_UPDATE'
  | 'UTILISATEUR_ENROLE'
  | 'DOSSIER_DOCUMENT_AJOUTE'
  | 'DOSSIER_DOCUMENT_SUPPRIME'
  | 'DEMANDE_REGULARISATION'
  | 'REGULARISATION_DECISION'
  | 'DOCUMENT_REGULARISATION_SOUMIS'
  // ─── Générique ───────────────────────────────────────────────────────────────
  | 'BROADCAST'
  | 'HEARTBEAT';

export interface NotificationPayload {
  type: NotificationEventType;
  /** ID de l'utilisateur destinataire ciblé (ex: l'apprenant concerné). */
  recipientUserId?: string;
  /** Si défini, l'événement est diffusé à tous les utilisateurs de cet établissement. */
  recipientEtablissementId?: string;
  title?: string;
  message?: string;
  link?: string;
  data?: Record<string, any>;
  timestamp: string;
  /** Champs legacy admis pour rétrocompatibilité avec les anciens services. */
  [key: string]: any;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private subject = new Subject<NotificationPayload>();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private sseTickets = new Map<string, { user: { id: string; etablissementId: string; role?: string }; expiresAt: number }>();

  /** Émet un ticket opaque à usage unique (TTL 30s) pour ouvrir un flux SSE sans exposer le JWT dans l'URL. */
  issueSseTicket(user: { id: string; etablissementId: string; role?: string }): string {
    const now = Date.now();
    for (const [k, v] of this.sseTickets.entries()) {
      if (v.expiresAt <= now) this.sseTickets.delete(k);
    }
    const ticket = randomBytes(24).toString('hex');
    this.sseTickets.set(ticket, { user, expiresAt: now + 30_000 });
    return ticket;
  }

  /** Valide et consomme un ticket SSE à usage unique. */
  consumeSseTicket(ticket: string): { id: string; etablissementId: string; role?: string } | null {
    if (!ticket) return null;
    const entry = this.sseTickets.get(ticket);
    if (!entry) return null;
    this.sseTickets.delete(ticket);
    if (entry.expiresAt <= Date.now()) return null;
    return entry.user;
  }

  /**
   * Heartbeat Keep-Alive : envoie un signal toutes les 20s pour maintenir
   * les connexions SSE ouvertes sur les reverse proxies cloud (Render, etc.)
   */
  onModuleInit() {
    this.heartbeatInterval = setInterval(() => {
      this.subject.next({
        type: 'HEARTBEAT',
        message: 'heartbeat',
        timestamp: new Date().toISOString(),
      } as NotificationPayload);
    }, 20_000);
  }

  onModuleDestroy() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Émet un événement structuré vers le flux SSE global.
   */
  emit(payload: Omit<NotificationPayload, 'timestamp'>): void {
    this.subject.next({ ...payload, timestamp: new Date().toISOString() } as NotificationPayload);
  }

  /**
   * Retourne un Observable filtré pour un utilisateur précis.
   * - ADMIN_CENTRE : reçoit TOUS les événements du réseau (bypass complet)
   * - HEARTBEAT / BROADCAST : reçus par tous pour maintenir la connexion
   * - Correspond si recipientUserId = userId (événement ciblé)
   * - Ou si recipientEtablissementId = etablissementId (broadcast établissement)
   * - Fallback : vérifie la clé legacy `etablissementId` non normalisée
   */
  streamForUser(user: { id: string; etablissementId: string; role?: string }): Observable<NotificationPayload> {
    return this.subject.asObservable().pipe(
      filter((payload) => {
        // Heartbeat keepalive reçu par tous pour maintenir la connexion SSE
        if (payload.type === 'HEARTBEAT') return true;
        // L'Admin Central voit l'intégralité du réseau en temps réel
        if (user.role === 'ADMIN_CENTRE') return true;
        if (payload.type === 'BROADCAST') return true;

        // Si la notification est ciblée pour un utilisateur précis
        if (payload.recipientUserId) {
          if (payload.recipientUserId === user.id) return true;
          // Confidentialité académique stricte : un apprenant ne doit JAMAIS recevoir les notifications privées d'un autre
          if (user.role === 'APPRENANT') return false;
          // Les formateurs et coordinateurs de l'établissement reçoivent les événements de supervision
          if (payload.recipientEtablissementId && payload.recipientEtablissementId === user.etablissementId) {
            return user.role === 'FORMATEUR' || user.role === 'COORDINATEUR';
          }
          return false;
        }

        // Notification globale ou de module au niveau de l'établissement
        if (payload.recipientEtablissementId && payload.recipientEtablissementId === user.etablissementId) return true;
        // Fallback : clés non normalisées émises par les services legacy
        if ((payload as any).etablissementId && (payload as any).etablissementId === user.etablissementId) return true;
        return false;
      }),
    );
  }

  /** @deprecated Utiliser streamForUser() pour les appels authentifiés. */
  stream(): Observable<NotificationPayload> {
    return this.subject.asObservable();
  }
}
