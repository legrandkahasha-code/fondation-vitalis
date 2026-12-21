import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CertificationService } from '../../../core/services/certification.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-verify',
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex flex-col bg-[#F5F6F7] font-sans text-[#1B1D1F]">

      <!-- HEADER INSTITUTIONNEL -->
      <header class="bg-[#124F80] text-white shadow-sm border-b-4 border-[#C8902A]">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <a routerLink="/" class="flex items-center gap-3 group text-white hover:text-white">
            <img
              src="assets/logo-vitalis.png"
              alt="Vitalis Center EUP"
              width="44"
              height="41"
              class="h-10 w-auto object-contain bg-white p-1 rounded shadow-xs"
            />
            <div class="hidden sm:block">
              <p class="text-xs font-bold uppercase tracking-wider text-white">Vitalis Center EUP</p>
              <p class="text-xs text-[#FDBA74] font-semibold">Registre officiel des certifications</p>
            </div>
          </a>
          <div class="flex items-center gap-3">
            <button
              type="button"
              (click)="retour()"
              class="px-3.5 py-2 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Retour</span>
            </button>
            @if (apiOnline !== null) {
              <div class="hidden sm:flex items-center gap-2 text-xs font-semibold">
                <span class="w-2.5 h-2.5 rounded-full" [class.bg-[#4ADE80]]="apiOnline" [class.bg-[#FDBA74]]="!apiOnline" aria-hidden="true"></span>
                <span class="text-white">{{ apiOnline ? 'Registre disponible' : 'Registre indisponible' }}</span>
              </div>
            }
          </div>
        </div>
      </header>

      <!-- CONTENU PRINCIPAL -->
      <main class="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">

        <!-- TITRE -->
        <div class="text-center space-y-3">
          <div class="inline-flex items-center gap-2 px-3 py-1.5 bg-[#E7F1FA] border border-[#1C75BC]/30 rounded text-[#124F80] text-xs font-bold uppercase tracking-wider">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span>Vérification publique officielle</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold text-[#124F80] font-display">Vérifier l’authenticité d’un certificat</h1>
          <div class="barre mx-auto"></div>
          <p class="text-sm text-[#4B5157] max-w-xl mx-auto leading-relaxed">
            Saisissez le numéro de série officiel délivré par Vitalis Center pour vérifier son authenticité en temps réel auprès du registre officiel.
          </p>
        </div>

        <!-- FORMULAIRE DE RECHERCHE -->
        <div class="bg-white border border-[#D7DBDE] rounded-md shadow-xs p-5 sm:p-6">
          <form (ngSubmit)="rechercherAutre()" class="flex flex-col sm:flex-row gap-3">
            <div class="flex-1">
              <label for="verifySerialInput" class="block text-xs font-bold text-[#2E3338] uppercase tracking-wider mb-1.5">
                Numéro de série officiel
              </label>
              <input
                id="verifySerialInput"
                type="text"
                [(ngModel)]="searchInput"
                name="searchInput"
                placeholder="Ex : CERT-2026-00001"
                class="w-full px-4 py-2.5 border border-[#9AA1A8] rounded text-sm font-mono text-[#1B1D1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#1C75BC] focus:border-[#1C75BC] transition-all"
              />
            </div>
            <button
              type="submit"
              [disabled]="!searchInput || searchInput.trim().length < 3 || verifying"
              class="sm:self-end px-6 py-2.5 bg-[#124F80] hover:bg-[#1C75BC] text-white text-sm font-semibold rounded shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 justify-center cursor-pointer"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span>{{ verifying ? 'Vérification...' : 'Vérifier' }}</span>
            </button>
          </form>
        </div>

        <!-- CHARGEMENT -->
        @if (loading) {
          <div class="bg-white border border-[#D7DBDE] rounded-md shadow-xs p-10 flex flex-col items-center gap-4">
            <div class="w-10 h-10 border-4 border-[#1C75BC] border-t-transparent rounded-full animate-spin"></div>
            <p class="text-sm font-semibold text-[#2E3338]">Interrogation du registre officiel Vitalis Center...</p>
            <p class="text-xs text-[#4B5157] font-mono">{{ numeroSerie }}</p>
          </div>
        }

        <!-- CERTIFICAT VALIDE -->
        @if (!loading && result && result.valide) {
          <div class="space-y-4">
            <div class="bg-[#E7F1EA] border-2 border-[#276B44] rounded-md p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div class="w-12 h-12 rounded-md bg-[#276B44] flex items-center justify-center shrink-0">
                <svg class="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div class="flex-1">
                <div class="flex flex-wrap gap-2 mb-1">
                  <span class="px-2 py-0.5 bg-[#276B44] text-white text-xs font-bold uppercase tracking-wider rounded">Certificat authentique</span>
                  <span class="px-2 py-0.5 bg-white text-[#276B44] text-xs font-bold uppercase tracking-wider border border-[#276B44] rounded">Valide et vérifié</span>
                </div>
                <h2 class="text-lg font-bold text-[#276B44] font-heading">Ce certificat est authentique</h2>
                <p class="text-xs text-[#2E3338] mt-0.5">Enregistré dans le registre officiel Vitalis Center EUP · Vérification en temps réel</p>
              </div>
            </div>

            <div class="bg-white border border-[#D7DBDE] rounded-md shadow-xs overflow-hidden">
              <div class="px-5 sm:px-6 py-3.5 border-b border-[#D7DBDE] bg-[#F5F6F7] flex items-center gap-2">
                <svg class="w-4 h-4 text-[#124F80]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span class="text-xs font-bold text-[#1B1D1F] uppercase tracking-wider">Fiche officielle du certificat</span>
              </div>

              <div class="p-5 sm:p-6 space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157]">Numéro de série</p>
                    <p class="text-sm font-mono font-bold text-[#124F80]">{{ result.certificat.numeroSerie }}</p>
                  </div>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157]">Date d’émission</p>
                    <p class="text-sm font-semibold text-[#1B1D1F]">{{ result.certificat.dateEmission | date:'dd/MM/yyyy' }}</p>
                  </div>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157]">Titulaire</p>
                    <p class="text-sm font-bold text-[#1B1D1F]">{{ result.certificat.utilisateur?.prenom }} {{ result.certificat.utilisateur?.nom }}</p>
                  </div>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157]">Établissement</p>
                    <p class="text-sm font-semibold text-[#1B1D1F]">{{ result.certificat.formation?.etablissement?.nom || 'Vitalis Center EUP' }}</p>
                  </div>
                  <div class="sm:col-span-2">
                    <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157]">Formation certifiée</p>
                    <p class="text-sm font-bold text-[#124F80]">{{ result.certificat.formation?.titre }}</p>
                  </div>
                  @if (result.certificat.moyenneGenerale) {
                    <div>
                      <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157]">Moyenne générale</p>
                      <p class="text-sm font-bold font-mono" [class]="result.certificat.moyenneGenerale >= 14 ? 'text-[#276B44]' : 'text-[#124F80]'">
                        {{ result.certificat.moyenneGenerale }}/20
                      </p>
                    </div>
                  }
                </div>

                @if (result.certificat.hashVerification) {
                  <div class="pt-4 border-t border-[#D7DBDE]">
                    <p class="text-xs font-bold uppercase tracking-wider text-[#4B5157] mb-1.5 flex items-center gap-1.5">
                      <svg class="w-4 h-4 text-[#276B44]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      Empreinte cryptographique SHA-256
                    </p>
                    <p class="font-mono text-xs text-[#2E3338] bg-[#F5F6F7] border border-[#D7DBDE] rounded p-2.5 break-all select-all leading-relaxed">
                      {{ result.certificat.hashVerification }}
                    </p>
                  </div>
                }

                <div class="flex items-start gap-2.5 p-3.5 bg-[#E7F1FA] border border-[#1C75BC]/30 rounded">
                  <svg class="w-4 h-4 text-[#124F80] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p class="text-xs text-[#124F80] leading-relaxed">
                    Ce certificat a été <strong>émis et signé électroniquement</strong> par Vitalis Center EUP,
                    établissement d’utilité publique, sous supervision du Ministère de la Formation Professionnelle.
                    Son authenticité est <strong>garantie par le registre officiel</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        }

        <!-- ERREUR / INTROUVABLE -->
        @if (!loading && error) {
          <div class="bg-white border-2 border-[#B91C1C] rounded-md shadow-xs p-6 sm:p-8">
            <div class="flex flex-col sm:flex-row items-center sm:items-start gap-4">
              <div class="w-12 h-12 rounded-md bg-[#B91C1C] flex items-center justify-center shrink-0">
                <svg class="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div class="text-center sm:text-left">
                <span class="inline-block px-2 py-0.5 bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded mb-2">
                  Certificat non valide
                </span>
                <h2 class="text-lg font-bold text-[#B91C1C] font-heading">Certificat introuvable dans le registre</h2>
                <p class="text-sm text-[#2E3338] mt-1 max-w-md leading-relaxed">{{ error }}</p>
                <div class="mt-4 p-3 bg-[#F5F6F7] border border-[#D7DBDE] rounded text-xs text-[#2E3338] leading-relaxed">
                  <strong class="text-[#1B1D1F]">Causes possibles :</strong>
                  <ul class="list-disc list-inside mt-1 space-y-0.5">
                    <li>Numéro de série saisi incorrect (vérifiez la casse et les tirets)</li>
                    <li>Le certificat n’a pas encore été émis par l’établissement</li>
                    <li>Le certificat n’appartient pas à Vitalis Center EUP</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        }
      </main>

      <!-- FOOTER -->
      <footer class="mt-auto border-t border-[#D7DBDE] bg-white py-5 px-4 text-center">
        <p class="text-xs text-[#4B5157]">
          © 2026 Vitalis Center EUP · Registre officiel des certifications · Tous droits réservés
        </p>
        <p class="text-xs text-[#4B5157] mt-1">
          Vérification sécurisée · Empreinte SHA-256 ·
          <a routerLink="/mentions-legales" class="text-[#124F80] hover:underline">Mentions légales</a> ·
          <a routerLink="/confidentialite" class="text-[#124F80] hover:underline">Confidentialité</a>
        </p>
      </footer>
    </div>
  `,
})
export class VerifyComponent implements OnInit {
  result: any = null;
  loading = true;
  verifying = false;
  error = '';
  numeroSerie = '';
  searchInput = '';
  apiOnline: boolean | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private certService: CertificationService,
    private http: HttpClient,
  ) {}

  ngOnInit() {
    const healthUrl = `${environment.apiUrl.replace(/\/api\/?$/, '')}/health`;
    this.http.get(healthUrl).subscribe({
      next: () => { this.apiOnline = true; },
      error: () => { this.apiOnline = false; },
    });

    this.route.paramMap.subscribe(params => {
      const paramNum = params.get('numeroSerie');
      const queryNum = this.route.snapshot.queryParamMap.get('numero') || this.route.snapshot.queryParamMap.get('num');
      const num = paramNum || queryNum;
      if (num) {
        this.numeroSerie = num.trim().toUpperCase();
        this.searchInput = this.numeroSerie;
        this.verifier(this.numeroSerie);
      } else {
        this.loading = false;
      }
    });
  }

  retour() {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      this.router.navigate(['/']);
    }
  }

  verifier(num: string) {
    const cleanNum = (num || '').trim().toUpperCase();
    if (!cleanNum) return;

    const cached = this.certService.getVerificationSnapshot(cleanNum);
    if (cached) {
      this.result = cached;
      this.loading = false;
      this.error = '';
    } else {
      this.loading = true;
      this.result = null;
      this.error = '';
    }

    this.certService.verifier(cleanNum).subscribe({
      next: (data) => {
        this.result = data;
        this.error = '';
        this.loading = false;
        this.apiOnline = true;
      },
      error: (e) => {
        this.result = null;
        if (e.status === 0) {
          this.apiOnline = false;
          this.error = 'Le registre officiel est momentanément inaccessible. Veuillez réessayer dans quelques instants.';
        } else {
          this.error = e.error?.message || `Aucun certificat portant le numéro « ${cleanNum} » n’a été trouvé dans le registre officiel.`;
        }
        this.loading = false;
      },
    });
  }

  rechercherAutre() {
    const cleanNum = this.searchInput?.trim().toUpperCase();
    if (!cleanNum || cleanNum.length < 3) return;
    this.verifying = true;
    this.numeroSerie = cleanNum;
    this.router.navigate(['/certificats/verifier', cleanNum]).then(() => {
      this.verifying = false;
    });
  }
}
