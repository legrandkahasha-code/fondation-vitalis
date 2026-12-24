import { Component, OnInit } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-confidentialite',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="vitalis-public-page min-h-screen flex flex-col bg-[#F5F6F7] text-[#1B1D1F]">
      <header class="bg-[#124F80] text-white border-b-4 border-[#F0791E]">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <a routerLink="/" class="flex items-center gap-3 text-white hover:text-white">
            <img src="assets/logo-vitalis.png" alt="Vitalis Center EUP" class="h-10 w-auto object-contain bg-white p-1 rounded" />
            <span class="font-bold text-sm sm:text-base tracking-tight">Vitalis Center EUP</span>
          </a>
          <a routerLink="/" class="px-3.5 py-2 rounded bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold transition-colors">
            ← Retour à l'accueil
          </a>
        </div>
      </header>

      <main class="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div class="bg-white border border-[#D7DBDE] rounded-md p-6 sm:p-10 space-y-8 shadow-xs">
          <div>
            <p class="text-xs font-bold uppercase tracking-widest text-[#124F80] mb-2">Protection des données</p>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#124F80] font-display">Politique de confidentialité</h1>
            <div class="barre mt-3"></div>
          </div>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">1. Données collectées</h2>
            <p>
              Dans le cadre de ses formulaires publics, Vitalis Center EUP collecte uniquement les données strictement nécessaires :
            </p>
            <ul class="list-disc list-inside space-y-1">
              <li><strong>Formulaire d’orientation / contact</strong> : nom, téléphone/WhatsApp, filière souhaitée, message et adresse e-mail (optionnelle).</li>
              <li><strong>Newsletter d’admission</strong> : adresse e-mail.</li>
              <li><strong>Espace apprenant / personnel</strong> : données de compte et de suivi pédagogique gérées par l’établissement agréé.</li>
            </ul>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">2. Finalités du traitement</h2>
            <p>
              Ces données sont utilisées exclusivement pour répondre aux demandes d’orientation, transmettre les informations d’ouverture de sessions, gérer les parcours de formation et permettre la vérification publique de l’authenticité des certificats (sans exposition publique de l’adresse e-mail du titulaire).
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">3. Sécurité & conservation</h2>
            <p>
              Les mots de passe sont hachés avec bcrypt, les échanges API sont chiffrés en HTTPS en production et l’accès administratif est restreint par rôles (RBAC). Les jetons de session expirés et tentatives de connexion anciennes sont purgés automatiquement.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">4. Vos droits</h2>
            <p>
              Vous disposez d’un droit d’accès, de rectification, de portabilité et d’effacement (anonymisation) de vos données personnelles. Les utilisateurs disposant d’un compte peuvent exercer ces droits depuis leur espace ou en écrivant à
              <a href="mailto:contact@vitaliseup.org" class="text-[#124F80] underline font-semibold">contact@vitaliseup.org</a>.
            </p>
          </section>
        </div>
      </main>

      <footer class="bg-white border-t border-[#D7DBDE] py-5 px-4 text-center text-xs text-[#4B5157]">
        © 2026 Vitalis Center EUP — Tous droits réservés ·
        <a routerLink="/mentions-legales" class="text-[#124F80] hover:underline">Mentions légales</a>
      </footer>
    </div>
  `,
})
export class ConfidentialiteComponent implements OnInit {
  constructor(private title: Title, private meta: Meta) {}

  ngOnInit(): void {
    this.title.setTitle('Politique de confidentialité — Vitalis Center EUP');
    this.meta.updateTag({
      name: 'description',
      content: 'Politique de confidentialité et protection des données personnelles des candidats et apprenants de Vitalis Center EUP.',
    });
  }
}
