import { Component, OnInit, OnDestroy } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { LandingService } from '../../../core/services/landing.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { ToastService } from '../../../core/services/toast.service';
import { getHomeRouteForRole } from '../../../core/guards/auth.guard';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnInit, OnDestroy {
  email = '';
  password = '';
  showPassword = false;
  loading = false;
  showForgotPanel = false;
  forgotEmail = '';
  forgotTelephone = '';
  forgotSubmitting = false;
  forgotSent = false;
  selectedFormationId: string | null = null;
  year = new Date().getFullYear();
  private notifSub: Subscription | null = null;

  constructor(
    private authService: AuthService,
    private landingService: LandingService,
    private router: Router,
    private route: ActivatedRoute,
    private notifications: NotificationsService,
    private toast: ToastService,
    private title: Title,
    private meta: Meta,
  ) {}

  ngOnInit() {
    this.title.setTitle('Connexion Espace Apprenant & Agents — Vitalis Center EUP');
    this.meta.updateTag({
      name: 'description',
      content: 'Accédez à votre espace apprenant, formateur ou administratif sur la plateforme Vitalis Center EUP.',
    });
    this.selectedFormationId = this.route.snapshot.queryParamMap.get('formation');
    this.notifSub = this.notifications.messages().subscribe({
      next: (m) => {
        if (m && m.type === 'auth') {
          this.notify('success', m.message || 'Notification');
        }
      },
      error: () => {},
    });
  }

  ngOnDestroy() {
    this.notifSub?.unsubscribe();
  }

  private notify(type: 'success' | 'error', message: string) {
    try {
      this.toast.show(message, type);
    } catch {
      /* non bloquant */
    }
  }

  private getErrorMessage(err: any): string {
    if (!err || !err.status) {
      return 'Erreur de connexion. Veuillez réessayer.';
    }
    if (err.status === 401) {
      return 'Adresse e-mail ou mot de passe incorrect. Vérifiez vos identifiants.';
    }
    if (err.status === 403) {
      return 'Accès refusé. Votre compte n’est pas autorisé à se connecter ici.';
    }
    if (err.status === 429) {
      return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
    }
    if (err.status === 0) {
      return 'Impossible de joindre le serveur. Vérifiez votre connexion.';
    }
    return err.error?.message || 'Erreur de connexion. Veuillez réessayer.';
  }

  toggleForgotPanel(): void {
    this.showForgotPanel = !this.showForgotPanel;
    this.forgotSent = false;
    if (this.showForgotPanel && this.email && !this.forgotEmail) {
      this.forgotEmail = this.email;
    }
  }

  submitForgotRequest(): void {
    if (!this.forgotEmail?.includes('@') || !this.forgotTelephone?.trim()) {
      this.notify('error', 'Veuillez renseigner votre adresse e-mail et votre numéro de téléphone.');
      return;
    }
    this.forgotSubmitting = true;
    this.landingService.submitContact({
      nom: `Réinitialisation mot de passe`,
      telephone: this.forgotTelephone.trim(),
      email: this.forgotEmail.trim(),
      filiere: 'Support Compte / Mot de passe oublié',
      message: `Demande de réinitialisation de mot de passe pour le compte : ${this.forgotEmail.trim()}`,
    }).subscribe({
      next: () => {
        this.forgotSubmitting = false;
        this.forgotSent = true;
        this.notify('success', 'Demande transmise au secrétariat. Vous serez recontacté rapidement.');
      },
      error: (err) => {
        this.forgotSubmitting = false;
        this.notify('error', err?.error?.message || 'Impossible d’envoyer la demande. Contactez le secrétariat.');
      },
    });
  }

  onSubmit() {
    this.loading = true;
    this.authService.login(this.email, this.password).subscribe({
      next: (res) => {
        const homeRoute = getHomeRouteForRole(res.utilisateur?.role);
        this.notify('success', 'Connexion réussie. Redirection en cours...');
        this.loading = false;
        setTimeout(() => {
          if (res.utilisateur?.role === 'APPRENANT' && this.selectedFormationId) {
            this.router.navigate(['/apprenant/candidatures'], {
              queryParams: { formation: this.selectedFormationId },
            });
          } else {
            this.router.navigate([homeRoute]);
          }
        }, 400);
      },
      error: (err) => {
        this.notify('error', this.getErrorMessage(err));
        this.loading = false;
      },
    });
  }
}
