import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap, catchError, of, switchMap, finalize } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Utilisateur } from '../models';

export interface AuthResponse {
  success: boolean;
  accessToken: string;
  refreshToken?: string; // Désormais transmis via cookie HttpOnly, absent du body JSON
  utilisateur: Utilisateur;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = `${environment.apiUrl}/utilisateurs`;
  private accessToken: string | null = null;
  private currentUserSubject = new BehaviorSubject<Utilisateur | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  // Signals to guards/components that auth init (loadMe call) is done
  private isReadySubject = new BehaviorSubject<boolean>(false);
  public isReady$ = this.isReadySubject.asObservable();

  private removeStoredItem(key: string): void {
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
        localStorage.removeItem(key);
      }
    } catch {
      // localStorage indisponible
    }
  }

  constructor(private http: HttpClient, private router: Router) {
    // Aucun jeton ni profil en localStorage : le refresh passe par le cookie HttpOnly.
    this.removeStoredItem('vitalis_token');
    this.removeStoredItem('vitalis_refresh');
    this.removeStoredItem('vitalis_user');

    this.doRefreshToken().pipe(
      switchMap(() => this.loadMe()),
      catchError(() => {
        this.accessToken = null;
        this.currentUserSubject.next(null);
        return of(null);
      }),
      finalize(() => this.isReadySubject.next(true)),
    ).subscribe();
  }

  get currentUser(): Utilisateur | null {
    return this.currentUserSubject.value;
  }

  get isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  get token(): string | null {
    return this.accessToken;
  }

  /**
   * Le refreshToken est désormais stocké dans un cookie HttpOnly (non lisible côté JS).
   * Ce getter retourne un marqueur booléen basé sur la présence d'un accessToken actif,
   * ce qui indique qu'un refresh cookie est probablement disponible côté serveur.
   */
  get refreshTokenValue(): string | null {
    return this.isAuthenticated ? '__httponly_cookie__' : null;
  }

  get isAdminCentre(): boolean {
    return this.currentUser?.role === 'ADMIN_CENTRE';
  }

  get isAdminEtab(): boolean {
    return this.currentUser?.role === 'ADMIN_ETABLISSEMENT';
  }

  get isFormateur(): boolean {
    return this.currentUser?.role === 'FORMATEUR';
  }

  get isPersonnelAdmin(): boolean {
    return this.currentUser?.role === 'PERSONNEL_ADMINISTRATIF' || this.currentUser?.role === 'PERSONNEL_ADMIN';
  }

  get isApprenant(): boolean {
    return this.currentUser?.role === 'APPRENANT';
  }

  loadMe(): Observable<Utilisateur | null> {
    return this.http.get<Utilisateur>(`${this.apiUrl}/me`).pipe(
      tap((user) => {
        if (user) {
          this.currentUserSubject.next(user);
        }
      }),
      catchError((err) => {
        if (err?.status === 401 && !this.isAuthenticated) {
          this.clearSession();
        }
        return of(this.currentUserSubject.value);
      }),
    );
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.apiUrl}/login`,
      { email, password },
      { withCredentials: true }, // Nécessaire pour recevoir le cookie HttpOnly
    ).pipe(
      tap((res) => this.storeSession(res)),
    );
  }

  register(data: {
    email: string;
    password: string;
    nom: string;
    prenom: string;
    etablissementId: string;
  }): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/register`, data);
  }

  enrolerApprenant(data: {
    email: string;
    password: string;
    nom: string;
    prenom: string;
    etablissementId: string;
  }): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/enroler`, data);
  }

  doRefreshToken(): Observable<{ accessToken: string }> {
    return this.http.post<{ accessToken: string }>(
      `${this.apiUrl}/refresh`,
      {},
      { withCredentials: true },
    ).pipe(
      tap((res) => {
        this.accessToken = res.accessToken;
      }),
    );
  }

  changePassword(data: { ancienMotDePasse: string; nouveauMotDePasse: string }): Observable<any> {
    return this.http.put(`${this.apiUrl}/change-password`, data);
  }

  updateProfile(data: { nom: string; prenom: string }): Observable<any> {
    return this.http.put<{ success: boolean; utilisateur: Utilisateur }>(`${this.apiUrl}/me`, data).pipe(
      tap((res) => {
        if (res.utilisateur) {
          this.currentUserSubject.next(res.utilisateur);
        }
      }),
    );
  }

  private storeSession(res: AuthResponse): void {
    // Stockage du JWT d'accès uniquement en mémoire (protection anti-XSS OWASP)
    this.accessToken = res.accessToken;
    this.removeStoredItem('vitalis_token');
    this.removeStoredItem('vitalis_refresh');
    this.removeStoredItem('vitalis_user');
    this.currentUserSubject.next(res.utilisateur);
    this.isReadySubject.next(true);
  }

  logout(): void {
    this.http.post(`${this.apiUrl}/logout`, {}, { withCredentials: true }).subscribe({
      error: () => {}, // silencieux si hors ligne
    });
    this.clearSession();
    this.router.navigate(['/login']);
  }

  private clearSession(): void {
    this.accessToken = null;
    this.removeStoredItem('vitalis_token');
    this.removeStoredItem('vitalis_refresh');
    this.removeStoredItem('vitalis_user');
    this.currentUserSubject.next(null);
  }

  hasRole(role: string): boolean {
    return this.currentUser?.role === role;
  }

  hasAnyRole(roles: string[]): boolean {
    return roles.some((r) => this.currentUser?.role === r);
  }
}
