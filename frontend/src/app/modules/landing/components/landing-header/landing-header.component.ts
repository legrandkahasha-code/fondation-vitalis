import {
  Component,
  Input,
  Output,
  EventEmitter,
  HostListener,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './landing-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingHeaderComponent {
  @Input() topbarTexte: string = '';
  @Input() numeroAgrement: string = '';
  @Input() isAuthenticated: boolean = false;
  @Input() isScrolled: boolean = false;

  @Output() navigateSection = new EventEmitter<string>();

  mobileMenuOpen = false;

  readonly navLinks = [
    { href: '#accueil', label: 'Accueil' },
    { href: '#formations', label: 'Formations' },
    { href: '#admission', label: 'Admission' },
    { href: '#verifier', label: 'Vérification' },
    { href: '#faq', label: 'FAQ' },
    { href: '#contact', label: 'Contact' },
  ];

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  onNavClick(href: string, event: Event): void {
    event.preventDefault();
    this.closeMobileMenu();
    this.navigateSection.emit(href);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.mobileMenuOpen) {
      this.closeMobileMenu();
    }
  }
}
