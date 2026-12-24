import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="vitalis-public-page min-h-screen flex flex-col items-center justify-center bg-[#F5F6F7] p-8 text-center">
      <img src="assets/logo-vitalis.png" alt="Vitalis Center EUP" width="72" height="68" class="h-16 w-auto object-contain mb-6" />
      <p class="text-sm font-mono font-bold text-[#124F80] mb-2">Erreur 404</p>
      <h1 class="text-3xl font-bold text-[#124F80] font-display mb-2">Page introuvable</h1>
      <p class="text-[#4B5157] mb-8 max-w-md text-sm leading-relaxed">
        La page que vous recherchez n’existe pas ou a été déplacée.
      </p>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <a routerLink="/" class="btn btn-primary rounded text-sm">Retour à l’accueil</a>
        <a routerLink="/certificats/verifier" class="btn btn-secondary rounded text-sm">Vérifier un certificat</a>
      </div>
    </div>
  `,
})
export class NotFoundComponent {}
