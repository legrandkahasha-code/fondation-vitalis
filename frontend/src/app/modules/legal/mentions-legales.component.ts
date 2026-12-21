import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-mentions-legales',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="min-h-screen flex flex-col bg-[#F5F6F7] text-[#1B1D1F]">
      <header class="bg-[#124F80] text-white border-b-4 border-[#C8902A]">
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
            <p class="text-xs font-bold uppercase tracking-widest text-[#1C75BC] mb-2">Informations réglementaires</p>
            <h1 class="text-2xl sm:text-3xl font-bold text-[#124F80] font-display">Mentions légales</h1>
            <div class="barre mt-3"></div>
          </div>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">1. Éditeur du site</h2>
            <p>
              <strong>Vitalis Center EUP</strong> — Établissement d’Utilité Publique (Centre de formation professionnelle et technique).<br />
              Autorisation ministérielle : <strong>N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026</strong>.<br />
              Localisation : Kinshasa, République Démocratique du Congo.<br />
              Courriel officiel : <a href="mailto:contact@vitaliseup.org" class="text-[#1C75BC] underline">contact@vitaliseup.org</a>.
            </p>
            <p class="text-xs text-[#4B5157] bg-[#F5F6F7] border border-[#D7DBDE] rounded p-3">
              Les informations complémentaires d’identification (adresse postale complète, numéro de téléphone du secrétariat et nom du directeur de la publication) doivent être renseignées par l’administration de l’établissement avant mise en production définitive.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">2. Tutelle institutionnelle</h2>
            <p>
              Les activités pédagogiques et les certifications délivrées par Vitalis Center EUP s’exercent sous la tutelle du Ministère de la Formation Professionnelle de la République Démocratique du Congo.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">3. Propriété intellectuelle</h2>
            <p>
              L’ensemble des contenus présents sur ce portail (textes, structure, logos, documents pédagogiques et certificats numériques) est protégé par la législation applicable en matière de propriété intellectuelle. Toute reproduction ou représentation non autorisée est interdite.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">4. Vérification des certificats</h2>
            <p>
              Le registre public accessible à l’adresse <a routerLink="/certificats/verifier" class="text-[#1C75BC] underline">/certificats/verifier</a> permet aux employeurs et institutions de confirmer la validité d’un numéro de série officiel délivré par Vitalis Center EUP.
            </p>
          </section>

          <section class="space-y-2 text-sm leading-relaxed text-[#2E3338]">
            <h2 class="text-lg font-bold text-[#124F80]">5. Données personnelles</h2>
            <p>
              Pour en savoir plus sur la collecte et le traitement de vos données personnelles ainsi que sur l’exercice de vos droits, consultez notre <a routerLink="/confidentialite" class="text-[#1C75BC] underline font-semibold">Politique de confidentialité</a>.
            </p>
          </section>
        </div>
      </main>

      <footer class="bg-white border-t border-[#D7DBDE] py-5 px-4 text-center text-xs text-[#4B5157]">
        © 2026 Vitalis Center EUP — Tous droits réservés ·
        <a routerLink="/confidentialite" class="text-[#1C75BC] hover:underline">Confidentialité</a>
      </footer>
    </div>
  `,
})
export class MentionsLegalesComponent {}
