import { Component, OnInit } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="vitalis-public-page bg-[#F5F6F7] min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 font-['Public_Sans',sans-serif]">
      <div class="w-full max-w-lg">
        <div class="mb-6">
          <a routerLink="/" class="inline-flex items-center gap-1.5 text-sm font-semibold text-[#124F80] hover:text-[#124F80] transition-colors">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Retour à l’accueil</span>
          </a>
        </div>

        <div class="text-center mb-6">
          <a routerLink="/" class="inline-block">
            <div class="inline-flex items-center justify-center p-3 rounded-xl bg-white shadow-xs border border-[#D7DBDE] mb-3">
              <img src="assets/logo-vitalis.png" alt="Logo officiel Vitalis Center EUP" width="72" height="68" class="h-16 w-auto object-contain" />
            </div>
          </a>
          <h1 class="text-2xl sm:text-3xl font-bold text-[#124F80] font-display tracking-tight">Vitalis Center EUP</h1>
          <p class="text-sm text-[#4B5157] mt-1">Plateforme d’Admission & E-Learning · RDC</p>
        </div>

        <div class="bg-white border border-[#D7DBDE] border-t-4 border-t-[#124F80] p-6 sm:p-8 rounded-md shadow-xs text-center">
          <div class="w-12 h-12 rounded-full bg-[#E7F1FA] text-[#124F80] flex items-center justify-center mx-auto mb-4 border border-[#124F80]/20" aria-hidden="true">
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>

          <h2 class="text-lg font-bold text-[#1B1D1F] mb-2">Enrôlement & création de compte</h2>

          <p class="text-sm text-[#4B5157] leading-relaxed mb-6">
            L’ouverture d’un compte apprenant s’effectue exclusivement auprès de votre <strong>établissement de formation agréé</strong> ou par la <strong>Direction Centrale</strong>.
          </p>

          <div class="p-4 bg-[#E7F1FA] rounded border border-[#124F80]/25 text-sm text-[#124F80] text-left mb-6 space-y-2">
            <div class="font-bold flex items-center gap-2">
              <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <span>Procédure officielle d’accès :</span>
            </div>
            <ol class="list-decimal list-inside space-y-1 text-[#2E3338] text-xs leading-relaxed">
              <li>Contactez le secrétariat de votre centre agréé ou envoyez une demande d’orientation.</li>
              <li>L’administration vérifie votre dossier et crée votre compte officiel.</li>
              <li>Connectez-vous ensuite avec vos identifiants pour déposer vos vœux.</li>
            </ol>
            <div class="pt-2 border-t border-[#124F80]/20 text-xs text-[#2E3338]">
              Courriel : <a href="mailto:contact@vitaliseup.org" class="text-[#124F80] underline font-semibold">contact@vitaliseup.org</a>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-3">
            <a routerLink="/" fragment="contact" class="btn btn-secondary flex-1 py-3 rounded text-sm font-semibold">
              Demander une orientation
            </a>
            <a routerLink="/login" class="btn btn-primary flex-1 py-3 rounded text-sm font-semibold">
              Se connecter →
            </a>
          </div>
        </div>

        <p class="text-center mt-6 text-xs text-[#4B5157]">
          © {{ year }} Vitalis Center EUP ·
          <a routerLink="/mentions-legales" class="hover:text-[#124F80] underline">Mentions légales</a> ·
          <a routerLink="/confidentialite" class="hover:text-[#124F80] underline">Confidentialité</a>
        </p>
      </div>
    </section>
  `,
})
export class RegisterComponent implements OnInit {
  year = new Date().getFullYear();

  constructor(private title: Title, private meta: Meta) {}

  ngOnInit(): void {
    this.title.setTitle('Enrôlement & Création de compte — Vitalis Center EUP');
    this.meta.updateTag({
      name: 'description',
      content: 'Procédure officielle d’enrôlement et d’ouverture de compte apprenant auprès de Vitalis Center EUP.',
    });
  }
}
