import { Component, OnInit } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LandingService } from '../../core/services/landing.service';

@Component({
  selector: 'app-mentions-legales',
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
            <p class="text-xs font-bold uppercase tracking-widest text-[#124F80] mb-2">Informations réglementaires</p>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#124F80] font-display">Mentions légales</h1>
            <div class="barre mt-3"></div>
          </div>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">1. Éditeur du site</h2>
            <p>
              <strong>Vitalis Center EUP</strong> — Établissement d’Utilité Publique (Centre de formation professionnelle et technique).<br />
              Autorisation ministérielle : <strong>{{ numeroAgrement }}</strong>.<br />
              Siège social &amp; ateliers : {{ adresse }}.<br />
              Téléphone secrétariat : <a [href]="'tel:' + telephone" class="text-[#124F80] underline">{{ telephone }}</a>.<br />
              Directeur de la publication : Direction Générale de Vitalis Center EUP, responsable de l’établissement d’utilité publique.<br />
              Courriel officiel : <a [href]="'mailto:' + email" class="text-[#124F80] underline">{{ email }}</a>.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">2. Hébergement</h2>
            <p>
              Le site public <strong>vitaliseup.org</strong> et l’API sont hébergés par <strong>Render</strong> (région Francfort, Union européenne).
              La base de données PostgreSQL est hébergée par Render. Les fichiers médias sont stockés chez <strong>Supabase</strong>.
              Les échanges sont chiffrés en TLS/HTTPS.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">3. Tutelle institutionnelle</h2>
            <p>
              Les activités pédagogiques et les certifications délivrées par Vitalis Center EUP s’exercent sous la tutelle du Ministère de la Formation Professionnelle de la République Démocratique du Congo.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">4. Propriété intellectuelle</h2>
            <p>
              L’ensemble des contenus présents sur ce portail (textes, structure, logos, documents pédagogiques et certificats numériques) est protégé par la législation applicable en matière de propriété intellectuelle. Toute reproduction ou représentation non autorisée est interdite.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">5. Vérification des certificats</h2>
            <p>
              Le registre public accessible à l’adresse <a routerLink="/certificats/verifier" class="text-[#124F80] underline">/certificats/verifier</a> permet aux employeurs et institutions de confirmer la validité d’un numéro de série officiel délivré par Vitalis Center EUP.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">6. Données personnelles</h2>
            <p>
              Pour en savoir plus sur la collecte et le traitement de vos données personnelles ainsi que sur l’exercice de vos droits, consultez notre <a routerLink="/confidentialite" class="text-[#124F80] underline font-semibold">Politique de confidentialité</a>.
            </p>
          </section>
        </div>
      </main>

      <footer class="bg-white border-t border-[#D7DBDE] py-5 px-4 text-center text-xs text-[#4B5157]">
        © 2026 Vitalis Center EUP — Tous droits réservés ·
        <a routerLink="/confidentialite" class="text-[#124F80] hover:underline">Confidentialité</a>
      </footer>
    </div>
  `,
})
export class MentionsLegalesComponent implements OnInit {
  adresse = 'Kinshasa / Gombe / RDC — Avenue Kauka (réf. Maicha Park)';
  telephone = '+243 843 010 337';
  email = 'vitaliseup@vitaliseup.org';
  numeroAgrement = 'N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026';

  constructor(
    private title: Title,
    private meta: Meta,
    private landingService: LandingService,
  ) {}

  ngOnInit(): void {
    this.title.setTitle('Mentions légales — Vitalis Center EUP');
    this.meta.updateTag({
      name: 'description',
      content: 'Mentions légales, agrément ministériel et informations réglementaires de Vitalis Center EUP (Kinshasa, RDC).',
    });
    this.landingService.getPublicLandingData().subscribe({
      next: (data) => {
        const s = data?.settings;
        if (!s) return;
        const adresse = s.contactAdresse?.trim();
        if (adresse && adresse !== 'Kinshasa, République Démocratique du Congo') this.adresse = adresse;
        const telephone = s.contactTelephone?.trim();
        if (telephone && !telephone.includes('...')) this.telephone = telephone;
        if (s.contactEmail?.trim() && !s.contactEmail.includes('...')) this.email = s.contactEmail.trim();
        if (s.heroNumeroAgrement?.trim()) this.numeroAgrement = s.heroNumeroAgrement.trim();
      },
      error: () => {},
    });
  }
}
