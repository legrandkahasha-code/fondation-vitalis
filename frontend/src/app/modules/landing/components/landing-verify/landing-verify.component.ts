import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-landing-verify',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="verifier" class="py-14 px-4 sm:px-6 bg-[#124F80] text-white relative overflow-hidden">
      <div class="absolute inset-0 pointer-events-none verif-bg-radial"></div>

      <div class="max-w-4xl mx-auto text-center relative z-10">
        <div class="inline-block px-3.5 py-1 bg-[#F0791E] text-[#1B1D1F] text-xs font-bold uppercase tracking-wider mb-3 rounded">
          Vérification Publique
        </div>

        <h2 class="text-2xl sm:text-3xl font-bold text-white mb-2 font-heading">
          Employeurs &amp; institutions : vérifiez un certificat en 5 secondes
        </h2>

        <p class="text-base text-[#E2E8F0] max-w-xl mx-auto mb-6">
          Saisissez le numéro de série figurant sur l’attestation pour consulter son authenticité dans le registre officiel.
        </p>

        <div class="relative max-w-xl mx-auto">
          <form (ngSubmit)="submitVerify()" class="flex flex-col sm:flex-row gap-2.5">
            <div class="relative flex-1">
              <label for="searchCertNumero" class="sr-only">Numéro de certificat à vérifier</label>
              <input
                type="text"
                id="searchCertNumero"
                [(ngModel)]="numero"
                (ngModelChange)="numeroChange.emit($event)"
                name="searchCertNumero"
                [placeholder]="'Exemple : ' + (exempleNumero || 'CERT-2026-00001')"
                class="w-full px-4 py-3 bg-white text-[#1B1D1F] text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#FFFFFF] placeholder:text-[#4B5157] shadow-sm font-mono"
                required
              />
            </div>

            <button
              type="submit"
              [disabled]="isScanning"
              class="btn bg-[#F0791E] hover:brightness-95 disabled:opacity-75 text-[#1B1D1F] border-none py-3 px-6 text-sm font-semibold rounded shadow-sm cursor-pointer flex items-center justify-center gap-2"
            >
              @if (!isScanning) {
                <span>Vérifier le certificat</span>
              } @else {
                <span class="flex items-center gap-2">
                  <span class="w-3 h-3 border-2 border-[#124F80] border-t-transparent rounded-full animate-spin"></span>
                  <span>Vérification en cours...</span>
                </span>
              }
            </button>
          </form>
        </div>

        <div class="mt-4 text-xs text-[#C6D2E3] flex items-center justify-center gap-1.5">
          <span>Exemple de certificat :</span>
          <button
            type="button"
            (click)="demoClick.emit(exempleNumero || 'CERT-2026-00001')"
            class="underline hover:text-white font-mono font-semibold text-[#FFFFFF] ml-1 cursor-pointer"
          >
            {{ exempleNumero || 'CERT-2026-00001' }}
          </button>
        </div>
      </div>
    </section>
  `,
})
export class LandingVerifyComponent {
  @Input() numero: string = '';
  @Input() exempleNumero: string = 'CERT-2026-00001';
  @Input() isScanning: boolean = false;

  @Output() numeroChange = new EventEmitter<string>();
  @Output() verify = new EventEmitter<void>();
  @Output() demoClick = new EventEmitter<string>();

  submitVerify(): void {
    this.verify.emit();
  }
}
