import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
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
  selectedFormationId: string | null = null;
  year = new Date().getFullYear();
  private notifSub: Subscription | null = null;

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private notifications: NotificationsService,
    private toast: ToastService,
  ) {}

  ngOnInit() {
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
