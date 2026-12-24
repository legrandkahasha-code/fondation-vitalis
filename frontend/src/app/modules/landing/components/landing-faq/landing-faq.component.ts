import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface FaqItemView {
  question: string;
  reponse: string;
  ouvert: boolean;
  categorie?: string;
}

@Component({
  selector: 'app-landing-faq',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="faq" class="py-14 px-4 sm:px-6 bg-[#F5F6F7] border-b border-[#D7DBDE]">
      <div class="max-w-4xl mx-auto">
        <div class="text-center mb-8">
          <div class="text-xs uppercase tracking-widest text-[#4B5157] font-semibold eyebrow">Aide &amp; Réponses</div>
          <h2 class="text-2xl sm:text-3xl font-bold text-[#1B1D1F] mt-1 font-heading">Questions Fréquentes</h2>
          <div class="barre grande mx-auto mt-3"></div>
          <p class="text-sm sm:text-base text-[#4B5157] max-w-xl mx-auto mt-3">
            Retrouvez toutes les réponses officielles sur les admissions, nos programmes APC, la reconnaissance d’État et nos modalités.
          </p>
        </div>

        <div class="flex flex-wrap justify-center gap-2 mb-6">
          @for (cat of categories; track cat.id) {
            <button
              type="button"
              (click)="categoryChange.emit(cat.id)"
              [class.bg-[#124F80]]="selectedCategory === cat.id"
              [class.text-white]="selectedCategory === cat.id"
              [class.bg-white]="selectedCategory !== cat.id"
              [class.text-[#4B5157]]="selectedCategory !== cat.id"
              class="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#D7DBDE] hover:border-[#124F80] transition-colors cursor-pointer"
            >
              {{ cat.label }}
            </button>
          }
        </div>

        <div class="space-y-2.5">
          @for (item of items; track item.question; let i = $index) {
            <div
              class="bg-white border border-[#D7DBDE] overflow-hidden shadow-2xs transition-all rounded-xs"
              [class.border-[#124F80]]="item.ouvert"
            >
              <button
                type="button"
                (click)="toggle.emit(item)"
                [attr.aria-expanded]="item.ouvert"
                [attr.aria-controls]="'faq-panel-' + i"
                class="w-full p-4 text-left flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-[#1B1D1F] hover:bg-[#F5F6F7] transition-colors cursor-pointer"
              >
                <span class="flex-1">{{ item.question }}</span>
                <span
                  class="text-[#124F80] font-bold text-base w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors"
                  [class.bg-[#124F80]]="item.ouvert"
                  [class.text-white]="item.ouvert"
                  [class.bg-[#E7F1FA]]="!item.ouvert"
                >
                  {{ item.ouvert ? '−' : '+' }}
                </span>
              </button>
              @if (item.ouvert) {
                <div
                  [id]="'faq-panel-' + i"
                  role="region"
                  class="px-4 pb-4 pt-3 text-sm text-[#4B5157] leading-relaxed border-t border-[#E7F1FA] animate-fade-in-up"
                >
                  {{ item.reponse }}
                </div>
              }
            </div>
          }
        </div>

        <div class="mt-8 p-5 bg-white border border-[#124F80]/30 rounded-md shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-3 text-left">
            <div class="w-10 h-10 rounded-full bg-[#E7F1FA] text-[#124F80] flex items-center justify-center shrink-0" aria-hidden="true">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <div>
              <div class="font-bold text-xs sm:text-sm text-[#1B1D1F]">Vous avez une question spécifique sur votre profil ?</div>
              <div class="text-[11px] text-[#4B5157]">Nos conseillers d’orientation vous répondent directement au secrétariat ou sur WhatsApp.</div>
            </div>
          </div>
          <a href="#formulaire-orientation" (click)="contactClick.emit(); $event.preventDefault()" class="btn btn-primary text-xs py-2 px-4 font-bold shrink-0">
            Contacter un conseiller →
          </a>
        </div>
      </div>
    </section>
  `,
})
export class LandingFaqComponent {
  @Input() items: FaqItemView[] = [];
  @Input() categories: Array<{ id: string; label: string }> = [];
  @Input() selectedCategory: string = 'TOUTES';

  @Output() categoryChange = new EventEmitter<string>();
  @Output() toggle = new EventEmitter<FaqItemView>();
  @Output() contactClick = new EventEmitter<void>();
}
