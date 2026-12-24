import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface FormationModalData {
  id: string;
  titre: string;
  code?: string;
  categorieNom: string;
  couleur?: string;
  description: string;
  objectifs?: string | null;
  duree?: string | null;
  modulesCount: number;
  modules?: Array<{ id: string; titre: string }>;
  debouches?: string | null;
  statutInscription?: string | null;
  prerequis?: string | null;
  fraisInscription?: number | null;
}

@Component({
  selector: 'app-landing-formation-modal',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (formation) {
      <div
        class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 backdrop-blur-xs animate-fade-in"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="'Programme détaillé : ' + formation.titre"
      >
        <div class="bg-white rounded-md shadow-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto overscroll-contain border-2 border-[#124F80]">
          <div class="bg-[#124F80] text-white p-5 flex items-start justify-between gap-4">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 mb-1.5">
                <span class="px-2.5 py-0.5 rounded bg-white/15 text-[#FFFFFF] text-xs font-bold uppercase tracking-wider">
                  {{ formation.categorieNom }}
                </span>
                @if (formation.code) {
                  <span class="text-xs font-mono text-white/80">{{ formation.code }}</span>
                }
                <span class="px-2 py-0.5 rounded bg-white/15 text-white text-xs font-semibold">
                  {{ formation.statutInscription || 'Inscriptions en cours' }}
                </span>
              </div>
              <h2 class="text-xl sm:text-2xl font-bold text-white font-heading leading-snug">
                {{ formation.titre }}
              </h2>
            </div>
            <button
              type="button"
              (click)="close.emit()"
              aria-label="Fermer la fiche programme"
              class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center font-bold shrink-0 cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>

          <div class="p-6 space-y-5 text-sm text-[#2E3338]">
            <div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#124F80] mb-1.5">Objectifs &amp; présentation</h3>
              @if (formation.objectifs || formation.description) {
                <p class="leading-relaxed text-xs sm:text-sm text-[#4B5157]">
                  {{ formation.objectifs || formation.description }}
                </p>
              } @else {
                <p class="leading-relaxed text-xs sm:text-sm text-[#4B5157]">Aucune description n'est renseignée pour le moment.</p>
              }
            </div>

            <div class="grid sm:grid-cols-2 gap-3 p-4 bg-[#F5F6F7] border border-[#D7DBDE] rounded text-xs">
              @if (formation.duree) {
              <div>
                <div class="font-bold text-[#124F80] uppercase tracking-wide mb-0.5">Durée &amp; volume</div>
                <div class="text-[#1B1D1F] font-semibold">{{ formation.duree }}</div>
              </div>
              }
              <div>
                <div class="font-bold text-[#124F80] uppercase tracking-wide mb-0.5">Session</div>
                <div class="text-[#1B1D1F] font-semibold">{{ sessionAnnee }}</div>
              </div>
              @if (formation.prerequis) {
              <div>
                <div class="font-bold text-[#124F80] uppercase tracking-wide mb-0.5">Prérequis</div>
                <div class="text-[#1B1D1F]">{{ formation.prerequis }}</div>
              </div>
              }
              <div>
                <div class="font-bold text-[#124F80] uppercase tracking-wide mb-0.5">Frais d'inscription (coût total)</div>
                <div class="text-[#124F80] font-bold">
                  @if (formation.fraisInscription != null) {
                    {{ formation.fraisInscription | number:'1.0-2' }} USD
                  } @else {
                    Précisions disponibles sur place
                  }
                </div>
                <p class="text-xs text-[#4B5157] mt-1">Des informations complémentaires sont disponibles sur place.</p>
              </div>
              @if (formation.debouches) {
              <div class="sm:col-span-2 pt-2 border-t border-[#D7DBDE]">
                <div class="font-bold text-[#124F80] uppercase tracking-wide mb-0.5">Débouchés métiers</div>
                <div class="text-[#1B1D1F]">{{ formation.debouches }}</div>
              </div>
              }
            </div>

            <div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#124F80] mb-2">
                Programme &amp; modules publiés ({{ formation.modules?.length || 0 }})
              </h3>
              @if (formation.modules && formation.modules.length > 0) {
                <ol class="space-y-2">
                  @for (mod of formation.modules; track mod.id; let idx = $index) {
                    <li class="p-3 bg-white border border-[#D7DBDE] rounded flex items-start gap-3">
                      <span class="w-6 h-6 rounded bg-[#E7F1FA] text-[#124F80] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                        {{ idx + 1 }}
                      </span>
                      <div class="min-w-0 font-bold text-xs text-[#1B1D1F]">{{ mod.titre }}</div>
                    </li>
                  }
                </ol>
              } @else {
                <p class="text-xs text-[#4B5157] p-3 bg-[#F5F6F7] border border-[#D7DBDE] rounded">
                  Aucun module n'est publié sur cette page. Pour consulter le programme complet, renseignez-vous auprès du secrétariat.
                </p>
              }
            </div>
          </div>

          <div class="p-5 bg-[#F5F6F7] border-t border-[#D7DBDE] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              (click)="close.emit()"
              class="btn btn-ghost text-xs py-2 px-4 cursor-pointer"
            >
              Fermer
            </button>
            <button
              type="button"
              (click)="apply.emit(formation)"
              class="btn bg-[#F0791E] hover:brightness-95 text-[#1B1D1F] font-bold text-xs sm:text-sm py-2.5 px-5 rounded cursor-pointer"
            >
              Postuler à cette formation →
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class LandingFormationModalComponent {
  @Input() formation: FormationModalData | null = null;
  @Input() sessionAnnee = '2027';
  @Output() close = new EventEmitter<void>();
  @Output() apply = new EventEmitter<FormationModalData>();
}
