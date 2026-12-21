import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';
import { ToastItem, ToastService } from '../services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="vc-toast-root" aria-live="polite" aria-atomic="true">
      <div *ngFor="let t of toasts$ | async" [attr.data-id]="t.id" class="vc-toast-item {{ t.type }}">
        <div class="flex items-center gap-2.5 flex-1">
          @if (t.type === 'success') {
            <svg class="w-5 h-5 text-[#276B44] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          } @else if (t.type === 'error') {
            <svg class="w-5 h-5 text-[#B91C1C] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          } @else {
            <svg class="w-5 h-5 text-[#124F80] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          <div class="flex-1 text-sm">{{ t.message }}</div>
        </div>
        <button type="button" (click)="dismiss(t.id)" class="vc-toast-close" aria-label="Fermer la notification">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  `,
})
export class ToastComponent {
  toasts$: Observable<ToastItem[]>;
  constructor(private toast: ToastService) {
    this.toasts$ = this.toast.toasts$;
  }
  dismiss(id: string) { this.toast.dismiss(id); }
}
