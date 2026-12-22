import { Component, OnInit, AfterViewInit, ElementRef, ViewChild, OnDestroy, ChangeDetectorRef, HostListener, NgZone, signal, computed } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { LandingService } from '../../core/services/landing.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { ToastService } from '../../core/services/toast.service';
import { environment } from '../../../environments/environment';
import {
  LandingPageSettings,
  LandingPageSection,
  LandingPageTemoignage,
  LandingPageActualite,
  PublicLandingData,
  CategorieFormation,
} from '../../core/models';
import { buildWhatsappUrl, buildWhatsappUrlLenient, DEFAULT_WHATSAPP_MESSAGE, subscribeLandingSettingsChanged, isWhatsappEnabled } from '../../core/utils/whatsapp.util';

export interface FormateurItem {
  nom: string;
  titre: string;
  specialite: string;
  experience: string;
  photo: string;
  linkedin?: string;
}

export interface LogoPartenaire {
  nom: string;
  logo: string; // chemin asset ou URL
  secteur: string;
}

export interface FormationDisplayItem {
  id: string;
  titre: string;
  code?: string;
  categorie: string;
  categorieNom: string;
  couleur?: string;
  description: string;
  duree: string;
  modulesCount: number;
  badgeClass: string;
  debouches: string;
  prochaineSession: string;
  prerequis: string;
  aLaUne?: boolean;
  badgeTexte?: string;
  imageUrl?: string | null;
  categorieOfficielle?: string;
  filiereNom?: string;
}

export interface FaqDisplayItem {
  question: string;
  reponse: string;
  ouvert: boolean;
  categorie?: string;
}

export interface HeroSlideItem {
  id: string;
  badge?: string;
  badgeCouleur?: string;
  atelierTag?: string;
  tabTitle: string;
  titre: string;
  sousTitre: string;
  imageUrl: string;
  ctaTexte: string;
  ctaLien: string;
  ctaSecondaireTexte?: string;
  ctaSecondaireLien?: string;
  sessionStatut?: string;
  videoUrl?: string;
}



import { LandingHeroComponent } from './components/landing-hero/landing-hero.component';
import { LandingHeaderComponent } from './components/landing-header/landing-header.component';

/**
 * Logique de filtrage et limitation de la liste des ateliers du campus :
 * - Desktop : 4 éléments maximum
 * - Mobile (max-width: 767px) : 3 éléments maximum, exige strictement afficherMobile === true
 * - Liste vide : retourne []
 */
export function filterCampusList<T extends { afficherMobile?: boolean | null }>(
  list: T[] | null | undefined,
  isMobile: boolean
): T[] {
  if (!list || list.length === 0) return [];
  if (isMobile) {
    // 3 éléments maximum sur mobile, éléments non marqués afficherMobile === true non rendus
    return list.filter((item) => item.afficherMobile === true).slice(0, 3);
  }
  // 4 sur ordinateur
  return list.slice(0, 4);
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, LandingHeroComponent, LandingHeaderComponent],
  templateUrl: './landing.component.html',
})
export class LandingComponent implements OnInit, AfterViewInit, OnDestroy {
  private pollingTimer: any = null;
  private publicEvents: EventSource | null = null;
  private unsubLandingSync: (() => void) | null = null;
  private whatsappFab: HTMLAnchorElement | null = null;
  @ViewChild('statsSection') statsSection?: ElementRef;

  isLoadingLanding: boolean = true;
  landingLoadError: boolean = false;
  showScrollTop: boolean = false;
  showFloatingCta: boolean = false;
  scrollProgress: number = 0;

  searchCertNumero: string = '';
  categorieActive: string = 'toutes';
  rechercheMotCle: string = '';
  isScanning: boolean = false;
  activeStep: number = 1;
  submittingContact: boolean = false;
  whatsappWidget = { actif: false, url: '' };
  liveActivityDismissed: boolean = false;

  contactForm = {
    nom: '',
    telephone: '',
    filiere: '',
    message: '',
    email: '',
    honeypot: '',
  };

  // Paramètres globaux (avec valeurs par défaut de secours)
  settings: Partial<LandingPageSettings> = {
    topbarTexte: 'République Démocratique du Congo · Ministère de la Formation Professionnelle',
    heroTitre: 'Vitalis Center, la formation professionnelle reconnue par l\'État',
    heroSousTitre: 'Vitalis Center EUP forme les professionnels, cadres et jeunes talents aux métiers d\'avenir sous la tutelle du Ministère de la Formation Professionnelle. Validation par compétences pratiques, encadrement expert et délivrance de certificats officiels infalsifiables.',
    heroNumeroAgrement: 'N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026',
    heroImage: '',
    heroBadge1Texte: '94% Insertion Professionnelle',
    heroBadge2Texte: 'Agrément Officiel RDC',
    heroBadge3Texte: 'Certificats Infalsifiables',
    heroCtaTexte: 'Postuler pour la Session 2026',
    heroCtaLien: '#formulaire-orientation',
    liveActivityTexte: '',
    statsLaureats: 1200,
    statsTauxReussite: 94,
    statsFilieres: 15,
    statsTitresVerif: 100,
    ctaTitre: 'Prêt à développer des compétences certifiées ?',
    ctaSousTitre: 'Les inscriptions pour la session 2026 sont actuellement ouvertes.',
    formationsSurMesureTitre: 'Formations intra-entreprise & sur mesure',
    formationsSurMesureDescription: 'Nous concevons des programmes spécialisés pour les ministères et entreprises publiques et privées.',
    verifTitre: 'Vérifier l\'Authenticité d\'un Certificat',
    verifSousTitre: 'Entrez le numéro de série officiel délivré par Vitalis Center pour vérifier son authenticité en temps réel auprès du registre officiel.',
    verifExempleNumero: 'CERT-2026-00001',
    contactAdresse: 'Kinshasa, République Démocratique du Congo',
    contactEmail: 'contact@vitaliseup.org',
    contactHoraires: 'Lundi – Vendredi : 08h00 – 16h30 | Samedi : 08h30 – 12h30',
    contactTelephone: '',
    contactWhatsapp: '+243843010337',
    whatsappMessage: DEFAULT_WHATSAPP_MESSAGE,
    whatsappActif: false,
    socialLinkedin: '',
    socialFacebook: '',
    socialYoutube: '',
    mapEmbedUrl: '',
    footerDescription: 'Vitalis Center EUP (Établissement d\'Utilité Publique) · Centre de formation professionnelle et technique agréé par le Ministère de la Formation Professionnelle de la RDC.',
    footerTutelleTexte: 'Supervision institutionnelle et contrôle de conformité des attestations et certifications nationales.',
    footerCopyright: '© 2026 Vitalis Center EUP. Tous droits réservés.',
    footerBarreTexte: 'Vitalis Center (EUP — Établissement d\'Utilité Publique) · Système de gestion et certification de la formation professionnelle · Édition 2026',
  };

  // Sections
  avantagesList: LandingPageSection[] = [
    { id: '1', typeSection: 'avantage', titre: 'Diplôme Reconnu par l\'État', sousTitre: 'Agrément National', description: 'Formations validées sous la tutelle du Ministère de la Formation Professionnelle pour préparer concrètement à l\'emploi.', icone: 'diplome', ordre: 1, couleur: '#1C75BC', actif: true },
    { id: '2', typeSection: 'avantage', titre: 'Formateurs de Terrain', sousTitre: 'Corps Pédagogique', description: 'Des professionnels transmettant un savoir-faire directement applicable en entreprise.', icone: 'formateur', ordre: 2, couleur: '#9A3D00', actif: true },
    { id: '3', typeSection: 'avantage', titre: 'Espace Numérique Dédié', sousTitre: 'Digitalisation', description: 'Accès aux supports de cours, devoirs, évaluations et suivi continu des compétences.', icone: 'digital', ordre: 3, couleur: '#124F80', actif: true },
    { id: '4', typeSection: 'avantage', titre: 'Certificats Vérifiables', sousTitre: 'Authenticité', description: 'Numéro de série unique, empreinte SHA-256 et vérification publique en ligne via QR code.', icone: 'securite', ordre: 4, couleur: '#276B44', actif: true },
  ];

  pedagogieList: LandingPageSection[] = [
    { id: '1', typeSection: 'pedagogie', titre: 'Pratique & Ateliers Concrets', sousTitre: 'Standard TVET', description: 'Exercices en situation réelle, laboratoires techniques et travaux dirigés supervisés par des formateurs certifiés.', icone: '70 %', ordre: 1, couleur: '#1C75BC', actif: true },
    { id: '2', typeSection: 'pedagogie', titre: 'Évaluation Continue & Rigueur', sousTitre: 'Régulation État', description: 'Validation progressive de chaque compétence clé pour assurer une maîtrise parfaite avant la certification d\'État.', icone: '100 %', ordre: 2, couleur: '#F0791E', actif: true },
    { id: '3', typeSection: 'pedagogie', titre: 'Plateforme Digitale Hybride', sousTitre: 'Accès Cloud', description: 'Accès permanent aux ressources de cours, évaluations d\'entraînement et échanges continus avec les formateurs.', icone: '24h / 7j', ordre: 3, couleur: '#124F80', actif: true },
  ];

  admissionList: LandingPageSection[] = [
    { id: '1', typeSection: 'admission', titre: 'Enrôlement en Établissement', sousTitre: 'Étape 01', description: 'Rapprochez-vous de votre centre agréé ou de la Direction Centrale pour l\'ouverture de votre compte officiel.', icone: '01', ordre: 1, couleur: '#1C75BC', actif: true },
    { id: '2', typeSection: 'admission', titre: 'Dépôt des Pièces & Vœux', sousTitre: 'Étape 02', description: 'Connectez-vous sur votre espace sécurisé pour sélectionner votre session et téléverser vos pièces justificatives.', icone: '02', ordre: 2, couleur: '#124F80', actif: true },
    { id: '3', typeSection: 'admission', titre: 'Instruction & Évaluation', sousTitre: 'Étape 03', description: 'Examen des prérequis par la commission centrale avec attribution de note et droit aux explications garanti.', icone: '03', ordre: 3, couleur: '#F0791E', actif: true },
    { id: '4', typeSection: 'admission', titre: 'Admission & Formation', sousTitre: 'Étape 04', description: 'Validation définitive de votre place, activation des accès pédagogiques LMS et démarrage des cours certifiants.', icone: '04', ordre: 4, couleur: '#00A859', actif: true },
  ];

  secteursList: LandingPageSection[] = [
    { id: '1', typeSection: 'secteur', titre: 'Administration Publique & Ministères', sousTitre: 'Fonction Publique & Établissements', description: 'Accompagnement de la modernisation administrative et des projets ministériels.', icone: 'admin', ordre: 1, couleur: '#1C75BC', actif: true },
    { id: '2', typeSection: 'secteur', titre: 'Télécommunications & Sociétés Tech', sousTitre: 'Infrastructures & Systèmes', description: 'Déploiement réseau, cybersécurité opérationnelle, support et maintenance cloud.', icone: 'telecom', ordre: 2, couleur: '#124F80', actif: true },
    { id: '3', typeSection: 'secteur', titre: 'Banques & Institutions Financières', sousTitre: 'Fintech & Conformité', description: 'Gestion de trésorerie, audit, contrôle interne et digitalisation des services bancaires.', icone: 'banque', ordre: 3, couleur: '#F0791E', actif: true },
    { id: '4', typeSection: 'secteur', titre: 'Énergie, Mines & BTP', sousTitre: 'Génie Industriel & Maintenance', description: 'Supervision technique, gestion de chantiers, installations électriques et solaires.', icone: 'energie', ordre: 4, couleur: '#D97706', actif: true },
    { id: '5', typeSection: 'secteur', titre: 'Transport, Logistique & Douanes', sousTitre: 'Supply Chain & Transit', description: 'Coordination logistique, gestion des stocks et procédures douanières agréées.', icone: 'logistique', ordre: 5, couleur: '#059669', actif: true },
    { id: '6', typeSection: 'secteur', titre: 'ONGs & Organisations Internationales', sousTitre: 'Développement & Projets', description: 'Suivi-évaluation de programmes, passation des marchés et gestion administrative.', icone: 'ong', ordre: 6, couleur: '#7C3AED', actif: true },
  ];

  faqList: FaqDisplayItem[] = [
    { question: 'Les formations de Vitalis Center sont-elles reconnues par l\'État congolais ?', reponse: 'Oui, sans équivoque. Vitalis Center est un Établissement d\'Utilité Publique agréé par le Ministère de la Formation Professionnelle sous le numéro officiel CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026. Tous nos certificats confèrent une reconnaissance institutionnelle immédiate et légale.', ouvert: true, categorie: 'CERTIFICATS' },
    { question: 'Quel est le mode d\'évaluation pour obtenir la certification ?', reponse: 'Nous appliquons rigoureusement l\'Approche par Compétences (APC) préconisée par les normes nationales et internationales. Chaque apprenant est évalué sur des projets réels, des études de cas et des ateliers pratiques garantissant sa maîtrise technique avant l\'émission du certificat.', ouvert: false, categorie: 'PEDAGOGIE' },
    { question: 'Comment vérifier l\'authenticité d\'un certificat délivré ?', reponse: 'Chaque certificat comporte un numéro de série unique inaltérable et un QR code officiel. Tout employeur ou institution peut vérifier la validité d\'un titre en quelques secondes sur notre plateforme publique de vérification en ligne.', ouvert: false, categorie: 'CERTIFICATS' },
    { question: 'Des sessions en cours du soir ou en ligne sont-elles disponibles ?', reponse: 'Absolument. Nous proposons des créneaux flexibles : sessions intensives en journée, cours du soir pour professionnels en poste, et parcours hybrides combinant e-learning et ateliers présentiels.', ouvert: false, categorie: 'ADMISSIONS' },
    { question: 'Vitalis Center propose-t-il des formations sur mesure pour entreprises ?', reponse: 'Oui. Notre pôle Formations Sur Mesure accompagne les ministères, régies financières, ONGs et entreprises privées dans la conception de plans de renforcement de capacités adaptés à leurs enjeux spécifiques.', ouvert: false, categorie: 'ENTREPRISES' },
    { question: 'Quels sont les prérequis pour candidater à une session certifiante ?', reponse: 'L\'accès est ouvert aux titulaires d\'un diplôme d\'État (secondaire) ou à toute personne justifiant d\'une expérience professionnelle équivalente, validée par un test de positionnement technique gratuit.', ouvert: false, categorie: 'ADMISSIONS' },
    { question: 'Des stages pratiques en entreprise sont-ils organisés ?', reponse: 'Oui. Grâce à nos conventions-cadres avec des employeurs majeurs en RDC (banques, télécoms, régies publiques, mines), les apprenants bénéficient de stages d\'immersion professionnelle encadrés menant directement à l\'embauche.', ouvert: false, categorie: 'ENTREPRISES' },
  ];

  // Actualités du Centre — Aucun faux contenu statique : alimenté exclusivement par l'API
  actualitesList: LandingPageActualite[] = [];

  selectedCategorieActualite: string = 'TOUS';
  selectedArticle: LandingPageActualite | null = null;

  // --- ÉTAT DU HERO ---
  get heroSlides(): HeroSlideItem[] {
    return [
      {
        id: 'officiel',
        badge: '',
        badgeCouleur: '#124F80',
        atelierTag: 'Campus Central · Titres d\'État',
        tabTitle: 'Présentation d\'État',
        titre: this.settings.heroTitre || 'Vitalis Center, la formation professionnelle reconnue par l\'État',
        sousTitre: this.settings.heroSousTitre || 'Vitalis Center EUP forme les professionnels, cadres et jeunes talents aux métiers d\'avenir sous la tutelle du Ministère de la Formation Professionnelle. Validation par compétences pratiques, encadrement expert et délivrance de certificats officiels infalsifiables.',
        imageUrl: this.getHeroImageUrl(),
        ctaTexte: this.settings.heroCtaTexte || 'Postuler pour la Session 2026',
        ctaLien: this.getHeroCtaLien(),
        ctaSecondaireTexte: this.settings.heroCtaSecondaireTexte || 'Télécharger la Brochure (PDF)',
        ctaSecondaireLien: this.settings.heroCtaSecondaireLien || 'action:brochure',
        sessionStatut: 'Session 2026 · Inscriptions Ouvertes',
        videoUrl: this.settings?.videoPresentationUrl || '',
      },
    ];
  }

  get heroReassurances(): string[] {
    return [
      this.settings.heroReassurance1 || 'Certificat vérifiable par QR Code et SHA-256',
      this.settings.heroReassurance2 || 'Ateliers pratiques & encadrement terrain',
      this.settings.heroReassurance3 || 'Approche par compétences (APC)',
    ];
  }

  isDownloadingBrochure: boolean = false;

  telechargerBrochure(): void {
    if (this.isDownloadingBrochure) return;
    this.isDownloadingBrochure = true;
    this.toast.info('Génération et téléchargement de la brochure officielle en cours...');

    this.landingService.downloadBrochurePdf().subscribe({
      next: (blob: Blob) => {
        this.isDownloadingBrochure = false;
        try {
          const blobUrl = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.style.display = 'none';
          link.href = blobUrl;
          link.setAttribute('download', 'Brochure-Officielle-Formations-2026-Vitalis-Center.pdf');
          document.body.appendChild(link);
          link.click();
          setTimeout(() => {
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
          }, 400);
          this.toast.success('La brochure officielle 2026 a été téléchargée avec succès.');
        } catch (e) {
          console.error('Erreur lors du déclenchement du téléchargement:', e);
          this.toast.error('Erreur lors de l\'enregistrement de la brochure sur votre appareil.');
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isDownloadingBrochure = false;
        console.error('Erreur téléchargement brochure PDF:', err);
        this.toast.error('Impossible de télécharger la brochure. Assurez-vous que le serveur backend a bien été relancé.');
        this.cdr.markForCheck();
      },
    });
  }

  getHeroCtaLien(): string {
    const raw = this.settings.heroCtaLien?.trim();
    if (!raw || raw === '#formations') {
      return '#formulaire-orientation';
    }
    return raw;
  }

  handleHeroCtaClick(lien: string): void {
    if (lien === 'modal:credentials') {
      this.openCredentialsModal();
      return;
    }
    if (lien === 'action:brochure') {
      this.telechargerBrochure();
      return;
    }
    if (lien.startsWith('/')) {
      this.router.navigateByUrl(lien);
      return;
    }
    if (lien.startsWith('#')) {
      // Redirection fluide et ciblée vers le formulaire d'orientation
      const targetSelector = (lien === '#formations' || lien === '#orientation' || lien === '#formulaire-orientation')
        ? '#formulaire-orientation'
        : lien;
      this.scrollToElement(targetSelector);
      return;
    }
    window.location.href = lien;
  }

  scrollToElement(selector: string): void {
    if (!selector) return;
    let el = document.querySelector(selector) as HTMLElement | null;
    if (!el && selector === '#formulaire-orientation') {
      el = document.querySelector('#contact') as HTMLElement | null;
    }
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (selector === '#formulaire-orientation') {
        el.classList.add('ring-2', 'ring-[#1C75BC]', 'ring-offset-2');
        setTimeout(() => {
          el?.classList.remove('ring-2', 'ring-[#1C75BC]', 'ring-offset-2');
        }, 2200);

        const inputNom = el.querySelector('input[name="nom"]') as HTMLInputElement | null;
        if (inputNom) {
          setTimeout(() => {
            inputNom.focus({ preventScroll: true });
          }, 600);
        }
      }
    }
  }

  /**
   * Oriente immédiatement le candidat vers le formulaire officiel d'orientation
   * en pré-sélectionnant la formation choisie.
   */
  postulerFormation(formation: any, event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    if (formation?.titre) {
      this.contactForm.filiere = formation.titre;
      if (!this.contactForm.message || this.contactForm.message.startsWith('Bonjour, je souhaite postuler pour la formation')) {
        this.contactForm.message = `Bonjour, je souhaite postuler pour la formation « ${formation.titre} » (Session 2026). Merci de me recontacter pour les modalités d'admission.`;
      }
    }
    this.scrollToElement('#formulaire-orientation');
  }

  // --- ÉTAT DU SLIDER D'ACTUALITÉS ANIMÉ (HARVARD / UNESCO STYLE) ---
  currentSlideIndex: number = 0;
  sliderProgress: number = 0; // 0 to 100%
  isSliderPaused: boolean = false;
  private sliderTimer: any = null;
  private readonly SLIDE_DURATION_MS = 6000;
  private readonly TICK_INTERVAL_MS = 60;

  get actualitesActives(): LandingPageActualite[] {
    return this.actualitesList.filter((a) => a.actif !== false);
  }

  get activeSlide(): LandingPageActualite | undefined {
    const list = this.actualitesActives;
    if (list.length === 0) return undefined;
    return list[this.currentSlideIndex % list.length];
  }

  startSliderLoop(): void {
    this.stopSliderLoop();
    this.sliderTimer = setInterval(() => {
      if (!this.isSliderPaused && this.actualitesActives.length > 1) {
        this.sliderProgress += (this.TICK_INTERVAL_MS / this.SLIDE_DURATION_MS) * 100;
        if (this.sliderProgress >= 100) {
          this.nextSlide();
        }
        this.cdr.markForCheck();
      }
    }, this.TICK_INTERVAL_MS);
  }

  stopSliderLoop(): void {
    if (this.sliderTimer) {
      clearInterval(this.sliderTimer);
      this.sliderTimer = null;
    }
  }

  nextSlide(): void {
    const total = this.actualitesActives.length;
    if (total <= 1) return;
    this.currentSlideIndex = (this.currentSlideIndex + 1) % total;
    this.sliderProgress = 0;
    this.cdr.markForCheck();
  }

  prevSlide(): void {
    const total = this.actualitesActives.length;
    if (total <= 1) return;
    this.currentSlideIndex = (this.currentSlideIndex - 1 + total) % total;
    this.sliderProgress = 0;
    this.cdr.markForCheck();
  }

  goToSlide(index: number): void {
    this.currentSlideIndex = index;
    this.sliderProgress = 0;
    this.cdr.markForCheck();
  }

  pauseSlider(): void {
    this.isSliderPaused = true;
  }

  resumeSlider(): void {
    this.isSliderPaused = false;
  }

  categoriesDisponibles = [
    { id: 'INNOVATION', label: 'Innovation & Tech' },
    { id: 'ADMISSIONS', label: 'Admissions & Inscriptions' },
    { id: 'PARTENARIAT', label: 'Partenariats & Insertion' },
    { id: 'PEDAGOGIE', label: 'Pédagogie & APC' },
    { id: 'VIE_DU_CENTRE', label: 'Vie du Centre' },
  ];

  get actualitesFiltrees(): LandingPageActualite[] {
    const list = this.actualitesList.filter((a) => a.actif !== false);
    if (this.selectedCategorieActualite === 'TOUS') {
      return list;
    }
    return list.filter((a) => (a.categorie || '').toUpperCase() === this.selectedCategorieActualite);
  }

  get articleALaUne(): LandingPageActualite | undefined {
    return this.actualitesList.find((a) => a.actif !== false && a.aLaUne) || this.actualitesList.find((a) => a.actif !== false);
  }

  get actualitesFiltreesSansHero(): LandingPageActualite[] {
    const hero = this.articleALaUne;
    if (hero && this.selectedCategorieActualite === 'TOUS') {
      return this.actualitesFiltrees.filter((a) => a.id !== hero.id);
    }
    return this.actualitesFiltrees;
  }

  getCategorieLabel(cat?: string): string {
    if (!cat) return 'Actualité';
    const found = this.categoriesDisponibles.find((c) => c.id === cat.toUpperCase());
    return found ? found.label : cat;
  }

  getCategorieBadgeColor(cat?: string, fallback?: string): string {
    if (fallback && fallback.startsWith('#')) return fallback;
    switch ((cat || '').toUpperCase()) {
      case 'INNOVATION': return '#1C75BC'; // Bleu officiel
      case 'ADMISSIONS': return '#F0791E'; // Or solaire
      case 'PARTENARIAT': return '#276B44'; // Vert succès
      case 'PEDAGOGIE': return '#124F80'; // Bleu foncé
      case 'VIE_DU_CENTRE': return '#2AA9A0'; // Teal
      case 'COMMUNIQUE_OFFICIEL': return '#ED1C24'; // Rouge alerte
      default: return '#1C75BC';
    }
  }

  private lastFocusedBeforeModal: HTMLElement | null = null;

  private captureAndFocusModal(): void {
    if (typeof document === 'undefined') return;
    this.lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTimeout(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement | null;
      const focusable = dialog?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      (focusable || dialog)?.focus?.();
    }, 0);
  }

  private restoreModalFocus(): void {
    if (this.lastFocusedBeforeModal) {
      this.lastFocusedBeforeModal.focus?.();
      this.lastFocusedBeforeModal = null;
    }
  }

  openArticleModal(item: LandingPageActualite): void {
    this.selectedArticle = item;
    this.captureAndFocusModal();
  }

  closeArticleModal(): void {
    this.selectedArticle = null;
    this.restoreModalFocus();
  }


  calculerTempsLecture(contenu?: string): string {
    if (!contenu || !contenu.trim()) return '1 min';
    const mots = contenu.trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.ceil(mots / 200));
    return `${minutes} min`;
  }

  copierLienArticle(): void {
    if (!this.selectedArticle) return;
    navigator.clipboard.writeText(this.selectedArticle.titre);
    this.toast.info('Titre de l\'actualité copié dans le presse-papier.');
  }

  // Aucun témoignage, formateur ou partenaire fictif : alimenté exclusivement par l'API
  temoignagesList: LandingPageTemoignage[] = [];
  formateursList: FormateurItem[] = [];
  logosPartenaires: LogoPartenaire[] = [];

  getStarString(note?: number): string {
    const n = Math.max(1, Math.min(5, Math.round(Number(note) || 5)));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  // --- ESPACES DU CAMPUS & ATELIERS TECHNIQUES (100% GÉRÉS PAR L'ADMINISTRATEUR) ---
  private campusMobileQuery?: MediaQueryList;
  private campusMobileListener?: (e: MediaQueryListEvent) => void;
  public isMobileScreen = signal<boolean>(
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 767px)').matches : false
  );
  public rawCampusList = signal<Array<{
    id?: string;
    titre: string;
    description: string;
    photo?: string;
    photoUrl?: string;
    photoUrlMobile?: string;
    photoAlt?: string;
    badge?: string;
    equipements: string;
    afficherMobile?: boolean;
  }>>([]);

  public displayedCampusList = computed(() => {
    return filterCampusList(this.rawCampusList(), this.isMobileScreen());
  });

  get campusEspacesList() {
    return this.displayedCampusList();
  }

  // --- MODALE VIDÉO INSTITUTIONNELLE (POINT 4.5 AUDIT) ---
  videoModalOpen: boolean = false;
  videoPresentationSafeUrl: SafeResourceUrl | null = null;
  videoPresentationLocalUrl: string = '';
  videoPresentationIsLocal: boolean = false;

  private sanitizeEmbedUrl(rawUrl: string): string | null {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      const allowedHosts = [
        'www.youtube-nocookie.com',
        'youtube-nocookie.com',
        'www.youtube.com',
        'youtube.com',
        'player.vimeo.com',
        'maps.google.com',
        'www.google.com',
      ];
      if (!allowedHosts.includes(host)) return null;
      if (host.includes('google.com') && !parsed.pathname.startsWith('/maps')) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  openVideoModal(): void {
    const storedUrl = this.settings?.videoPresentationUrl?.trim();
    if (!storedUrl) {
      this.toast.info('Aucune vidéo de présentation n’est actuellement disponible.');
      return;
    }
    let rawUrl = storedUrl;

    if (this.isVideoLocal(rawUrl)) {
      this.videoPresentationIsLocal = true;
      this.videoPresentationLocalUrl = this.getMediaUrl(rawUrl);
      this.videoPresentationSafeUrl = null;
    } else {
      this.videoPresentationIsLocal = false;
      this.videoPresentationLocalUrl = '';
      const ytWatchMatch = rawUrl.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
      if (ytWatchMatch && ytWatchMatch[1]) {
        rawUrl = `https://www.youtube-nocookie.com/embed/${ytWatchMatch[1]}?rel=0&autoplay=1`;
      } else if (rawUrl.includes('youtube-nocookie.com/embed/') || rawUrl.includes('youtube.com/embed/')) {
        if (!rawUrl.includes('autoplay=1')) {
          rawUrl += (rawUrl.includes('?') ? '&' : '?') + 'autoplay=1';
        }
      } else if (rawUrl.includes('vimeo.com/') && !rawUrl.includes('player.vimeo.com')) {
        const vimeoMatch = rawUrl.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)(?:$|\/|\?)/);
        if (vimeoMatch && vimeoMatch[3]) {
          rawUrl = `https://player.vimeo.com/video/${vimeoMatch[3]}?autoplay=1`;
        }
      }
      const safeUrl = this.sanitizeEmbedUrl(rawUrl);
      if (!safeUrl) {
        this.toast.error('Lien vidéo non autorisé.');
        return;
      }
      this.videoPresentationSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(safeUrl);
    }
    this.videoModalOpen = true;
    this.cdr.markForCheck();
    this.captureAndFocusModal();
  }

  closeVideoModal(): void {
    this.videoModalOpen = false;
    this.videoPresentationSafeUrl = null;
    this.videoPresentationLocalUrl = '';
    this.videoPresentationIsLocal = false;
    this.cdr.markForCheck();
    this.restoreModalFocus();
  }

  // --- NEWSLETTER / ALERTES ADMISSION (POINT 3.8 AUDIT) ---
  newsletterEmail: string = '';
  submittingNewsletter: boolean = false;

  inscrireNewsletter(): void {
    if (!this.newsletterEmail || !this.newsletterEmail.includes('@')) {
      this.toast.error('Veuillez saisir une adresse email valide.');
      return;
    }
    this.submittingNewsletter = true;
    this.landingService.subscribeNewsletter(this.newsletterEmail.trim()).subscribe({
      next: (res: any) => {
        this.submittingNewsletter = false;
        this.toast.success(res?.message || 'Merci ! Vous recevrez désormais les alertes officielles d\'ouverture des sessions.');
        this.newsletterEmail = '';
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.submittingNewsletter = false;
        const msg = err?.error?.message || 'Erreur lors de l\'enregistrement à la newsletter.';
        this.toast.error(msg);
        this.cdr.markForCheck();
      },
    });
  }

  // --- FAQ AVEC CATÉGORIES (POINT 4.6 AUDIT) ---
  selectedFaqCategory: string = 'TOUTES';
  faqCategories = [
    { id: 'TOUTES', label: 'Toutes les questions' },
    { id: 'ADMISSIONS', label: 'Admissions & Inscriptions' },
    { id: 'PEDAGOGIE', label: 'Pédagogie & Cours' },
    { id: 'CERTIFICATS', label: 'Titres & Reconnaissance' },
    { id: 'ENTREPRISES', label: 'Entreprises & Stages' },
  ];

  get faqFiltrees(): FaqDisplayItem[] {
    if (this.selectedFaqCategory === 'TOUTES') return this.faqList;
    return this.faqList.filter((f) => (f.categorie || 'ADMISSIONS').toUpperCase() === this.selectedFaqCategory);
  }

  setFaqCategory(cat: string): void {
    this.selectedFaqCategory = cat;
    this.cdr.markForCheck();
  }

  toggleFaq(indexOrItem: number | FaqDisplayItem): void {
    if (typeof indexOrItem === 'number') {
      const item = this.faqFiltrees[indexOrItem] || this.faqList[indexOrItem];
      if (item) item.ouvert = !item.ouvert;
    } else if (indexOrItem) {
      indexOrItem.ouvert = !indexOrItem.ouvert;
    }
    this.cdr.markForCheck();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showCredentialsModal) {
      this.closeCredentialsModal();
    }
    if (this.videoModalOpen) {
      this.closeVideoModal();
    }
    if (this.selectedArticle) {
      this.closeArticleModal();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onModalFocusTrap(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    if (!this.showCredentialsModal && !this.videoModalOpen && !this.selectedArticle) return;
    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement | null;
    if (!dialog) return;
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  getFormationDescription(f: any): string {
    if (f.description && !f.description.includes('validée sous la tutelle') && f.description.length > 25) {
      return f.description;
    }
    const t = (f.titre || '').toLowerCase();
    if (t.includes('réseau') || t.includes('cisco') || t.includes('cyber')) {
      return 'Maîtrise des architectures réseaux d\'entreprise, routage Cisco, sécurité des périmètres et administration cloud.';
    }
    if (t.includes('dév') || t.includes('web') || t.includes('logiciel') || t.includes('fullstack')) {
      return 'Conception d\'applications web et mobiles modernes, architectures microservices, bases de données et bonnes pratiques DevOps.';
    }
    if (t.includes('compt') || t.includes('ohada') || t.includes('audit') || t.includes('financ')) {
      return 'Pratique approfondie du système comptable OHADA révisé, élaboration des états financiers et conformité fiscale en RDC.';
    }
    if (t.includes('gest') || t.includes('projet') || t.includes('manag') || t.includes('admin')) {
      return 'Pilotage stratégique de projets, méthodes agiles, coordination des équipes et optimisation de la performance opérationnelle.';
    }
    if (t.includes('électr') || t.includes('solair') || t.includes('énerg')) {
      return 'Installation et maintenance des réseaux électriques industriels, dimensionnement photovoltaïque et normes de sécurité.';
    }
    if (t.includes('btp') || t.includes('chantier') || t.includes('génie')) {
      return 'Gestion technique de chantier, métré, résistance des matériaux et coordination des corps d\'état du bâtiment.';
    }
    return 'Formation certifiante d\'excellence axée sur les compétences pratiques, ateliers de terrain et insertion professionnelle directe.';
  }

  private barresObserver?: IntersectionObserver;

  // Compteurs animés (Count-Up au scroll)
  laureatsDisplay: number = 0;
  tauxReussiteDisplay: number = 0;
  filieresDisplay: number = 0;
  titresVerifDisplay: number = 0;
  private statsObserver?: IntersectionObserver;
  private countUpDone: boolean = false;

  // Catégories officielles des formations
  categoriesFormation: CategorieFormation[] = [
    { id: '1', code: 'tech', libelle: 'Informatique & Technologies', description: 'Développement Web, Réseaux & Systèmes', couleur: '#1C75BC', icone: 'code', ordre: 1, actif: true },
    { id: '2', code: 'gestion', libelle: 'Gestion & Management', description: 'Management, Comptabilité & Audit', couleur: '#F0791E', icone: 'briefcase', ordre: 2, actif: true },
    { id: '3', code: 'technique', libelle: 'Technique, Énergie & BTP', description: 'Génie électrique, Maintenance & BTP', couleur: '#276B44', icone: 'tool', ordre: 3, actif: true },
  ];

  // Formations
  formationsList: FormationDisplayItem[] = [];
  formationsFiltrees: FormationDisplayItem[] = [];


  isVideoLocal(url?: string): boolean {
    if (!url) return false;
    const clean = url.toLowerCase();
    return (
      clean.includes('/uploads/') ||
      clean.includes('/vitalis-media/') ||
      clean.includes('.mp4') ||
      clean.includes('.webm') ||
      clean.includes('.mov') ||
      clean.includes('.ogg')
    );
  }

  getMediaUrl(url?: string): string {
    if (!url) return '';
    if (url.startsWith('/uploads/')) {
      const backendBase = environment.apiUrl.replace(/\/api\/?$/, '');
      return `${backendBase}${url}`;
    }
    return url;
  }

  onImageError(event: Event, fallback?: string): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      if (fallback && target.src !== fallback) {
        target.src = fallback;
      } else {
        target.style.display = 'none';
      }
    }
  }

  getEmbedUrl(url?: string): SafeResourceUrl | null {
    if (!url) return null;
    try {
      if (url.includes('youtube.com/watch')) {
        const videoId = new URL(url).searchParams.get('v');
        if (videoId) {
          return this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`);
        }
      } else if (url.includes('youtu.be/')) {
        const parts = url.split('youtu.be/');
        const videoId = parts[1]?.split('?')[0];
        if (videoId) {
          return this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`);
        }
      } else if (url.includes('vimeo.com/')) {
        const parts = url.split('vimeo.com/');
        const videoId = parts[1]?.split('?')[0];
        if (videoId) {
          return this.sanitizer.bypassSecurityTrustResourceUrl(`https://player.vimeo.com/video/${videoId}`);
        }
      }
    } catch (e) { }
    return null;
  }

  private notifSub: Subscription | null = null;

  constructor(
    public auth: AuthService,
    private landingService: LandingService,
    private notifications: NotificationsService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private ngZone: NgZone
  ) {
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.campusMobileQuery = window.matchMedia('(max-width: 767px)');
      this.isMobileScreen.set(this.campusMobileQuery.matches);
      this.campusMobileListener = (e: MediaQueryListEvent) => {
        this.isMobileScreen.set(e.matches);
        this.cdr.markForCheck();
      };
      if (this.campusMobileQuery.addEventListener) {
        this.campusMobileQuery.addEventListener('change', this.campusMobileListener);
      } else {
        (this.campusMobileQuery as any).addListener(this.campusMobileListener);
      }
    }
  }

  ngOnInit(): void {
    this.updateSafeMapUrl();
    this.chargerDonneesLanding();
    this.startSliderLoop();

    this.notifSub = this.notifications.messages().subscribe({
      next: (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'LANDING_UPDATE' || msg.type === 'FORMATION_UPDATE') {
          // Rechargement complet pour récupérer les nouvelles images, suppressions, etc.
          this.chargerDonneesLanding();
        } else if (msg.type === 'ACTUALITE_UPDATE') {
          this.chargerDonneesLanding();
        }
      },
    });

    this.unsubLandingSync = subscribeLandingSettingsChanged(() => {
      this.chargerWhatsappWidget();
      this.chargerDonneesLanding();
    });
    this.ouvrirFluxPublic();

    // Repli : si le flux temps réel est coupé, revalidation périodique
    if (typeof window !== 'undefined') {
      this.pollingTimer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          this.chargerWhatsappWidget();
        }
      }, 45 * 1000);
    }
  }

  @HostListener('document:visibilitychange')
  onLandingVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.chargerWhatsappWidget();
      this.chargerDonneesLanding();
    }
  }

  private sseErrorCount = 0;

  private ouvrirFluxPublic(): void {
    if (typeof EventSource === 'undefined' || typeof window === 'undefined') return;
    this.fermerFluxPublic();
    this.sseErrorCount = 0;
    try {
      this.publicEvents = new EventSource(`${environment.apiUrl}/landing/public/events`);
      this.publicEvents.onopen = () => {
        this.sseErrorCount = 0;
      };
      this.publicEvents.onmessage = (event) => {
        this.sseErrorCount = 0;
        try {
          const payload = JSON.parse(event.data);
          if (payload?.type === 'LANDING_UPDATE' || payload?.type === 'FORMATION_UPDATE') {
            // Rechargement complet des données de la vitrine
            this.chargerDonneesLanding();
          } else if (payload?.type === 'ACTUALITE_UPDATE') {
            this.chargerDonneesLanding();
          }
        } catch {
          /* heartbeat ou payload non JSON */
        }
      };
      this.publicEvents.onerror = () => {
        this.sseErrorCount += 1;
        // Stopper la reconnexion infinie si le backend est hors ligne
        if (this.sseErrorCount >= 2) {
          this.fermerFluxPublic();
        }
      };
    } catch {
      this.publicEvents = null;
    }
  }

  private fermerFluxPublic(): void {
    if (this.publicEvents) {
      this.publicEvents.close();
      this.publicEvents = null;
    }
  }

  chargerWhatsappWidget(): void {
    this.landingService.getWhatsappWidget().subscribe({
      next: (widget) => {
        const actif = isWhatsappEnabled(widget?.actif);
        const url =
          widget?.url ||
          buildWhatsappUrlLenient(this.settings.contactWhatsapp, this.settings.whatsappMessage) ||
          '';
        this.appliquerWhatsappEtat(actif, url);
      },
      error: () => {
        if (this.settings?.id) {
          this.appliquerWhatsappDepuisSettings(this.settings);
        }
      },
    });
  }

  private appliquerWhatsappDepuisSettings(settings: { whatsappActif?: boolean; contactWhatsapp?: string; contactTelephone?: string; whatsappMessage?: string }): void {
    const actif = isWhatsappEnabled(settings?.whatsappActif);
    const url =
      buildWhatsappUrlLenient(settings?.contactWhatsapp, settings?.whatsappMessage) ||
      buildWhatsappUrlLenient(settings?.contactTelephone, settings?.whatsappMessage) ||
      '';
    this.appliquerWhatsappEtat(actif, url);
  }

  private appliquerWhatsappEtat(actif: boolean, url: string): void {
    this.whatsappWidget = { actif, url };
    this.settings = { ...this.settings, whatsappActif: actif };
    this.retirerFabWhatsapp();
    this.cdr.markForCheck();
  }

  private retirerFabWhatsapp(): void {
    if (this.whatsappFab) {
      this.whatsappFab.remove();
      this.whatsappFab = null;
    }
    const leftover = typeof document !== 'undefined' ? document.getElementById('vitalis-whatsapp-fab') : null;
    leftover?.remove();
  }

  chargerDonneesLanding(settingsOnly = false): void {
    this.landingService.getPublicLandingData().subscribe({
      next: (data: PublicLandingData) => {
        if (!data) return;

        if (data.settings) {
          this.settings = {
            ...data.settings,
            whatsappActif: isWhatsappEnabled(data.settings.whatsappActif),
          };
          this.appliquerWhatsappDepuisSettings(this.settings);
          this.updateSafeMapUrl();
          if (this.countUpDone) {
            this.laureatsDisplay = this.settings.statsLaureats ?? 1200;
            this.tauxReussiteDisplay = this.settings.statsTauxReussite ?? 94;
            this.filieresDisplay = this.settings.statsFilieres ?? 15;
            this.titresVerifDisplay = this.settings.statsTitresVerif ?? 100;
          }
        }

        this.chargerWhatsappWidget();

        if (settingsOnly) {
          this.cdr.markForCheck();
          return;
        }

        if (data.sections) {
          this.avantagesList = data.sections.avantages || [];
          this.pedagogieList = data.sections.pedagogie || [];
          this.admissionList = data.sections.admission || [];
          this.secteursList = data.sections.secteurs || [];
          if (data.sections.faq && data.sections.faq.length > 0) {
            this.faqList = data.sections.faq.map((f, idx) => ({
              question: f.titre,
              reponse: f.description || '',
              ouvert: idx === 0,
              categorie: (f.categorie || 'ADMISSIONS').toUpperCase(),
            }));
          }
        }

        if (data.actualites && data.actualites.length > 0) {
          this.actualitesList = data.actualites;
          this.startSliderLoop();
        }

        if (data.temoignages && Array.isArray(data.temoignages)) {
          this.temoignagesList = data.temoignages
            .filter((t: any) => t.actif !== false)
            .map((t: any) => ({
              id: t.id,
              nomPrenom: t.nomPrenom || t.nom || 'Lauréat Vitalis',
              nom: t.nom || t.nomPrenom || 'Lauréat Vitalis',
              initiales: t.initiales || '',
              role: t.role || t.fonction || 'Lauréat certifié',
              fonction: t.fonction || t.role || 'Lauréat certifié',
              entreprise: t.entreprise || '',
              promotion: t.promotion || '',
              texte: t.texte || t.citation || '',
              citation: t.citation || t.texte || '',
              note: t.note || 0,
              photo: t.photoUrl || t.photo || '',
              photoUrl: t.photoUrl || t.photo || '',
              couleur: t.couleur || '#1C75BC',
              ordre: t.ordre || 1,
              actif: true,
            }));
        }

        if (data.formateurs && Array.isArray(data.formateurs)) {
          this.formateursList = data.formateurs.map((f: any) => ({
            nom: f.nom,
            titre: f.titre,
            specialite: f.specialite,
            experience: f.experience,
            photo: f.photoUrl || f.photo || '',
            linkedin: f.linkedin || undefined,
          }));
        }

        if (data.campus && Array.isArray(data.campus)) {
          this.rawCampusList.set(data.campus
            .filter((c: any) => c.actif !== false)
            .map((c: any) => ({
              id: c.id,
              titre: c.titre,
              description: c.description,
              photo: (c.photoUrl || c.photo) ? this.getMediaUrl(c.photoUrl || c.photo) : '',
              photoUrl: c.photoUrl ? this.getMediaUrl(c.photoUrl) : '',
              photoUrlMobile: c.photoUrlMobile ? this.getMediaUrl(c.photoUrlMobile) : '',
              photoAlt: c.photoAlt,
              badge: c.badge || '',
              equipements: c.equipements,
              afficherMobile: Boolean(c.afficherMobile),
            })));
        } else {
          this.rawCampusList.set([]);
        }

        if (data.partenaires && data.partenaires.length > 0) {
          this.logosPartenaires = data.partenaires.map((p: any) => ({
            nom: p.nom,
            logo: p.logoUrl || p.logo || '',
            secteur: p.secteur || 'Partenaire',
          }));
        }

        if (data.categories && data.categories.length > 0) {
          this.categoriesFormation = data.categories;
        }

        if (data.formations && data.formations.length > 0) {
          this.formationsList = data.formations.map((f: any) => {
            const catCode: string = f.categorieOfficielle || f.categorie || 'tech';
            const catObj = this.categoriesFormation.find((c) => c.code.toLowerCase() === catCode.toLowerCase());
            const catNom = catObj?.libelle || f.filiereNom || (catCode === 'gestion' ? 'Gestion & Management' : catCode === 'technique' ? 'Technique & Énergie' : 'Informatique & Tech');
            const couleur = catObj?.couleur || (catCode === 'gestion' ? '#F0791E' : catCode === 'technique' ? '#276B44' : '#1C75BC');
            const badge = catCode === 'gestion' ? 'tag attente' : catCode === 'technique' ? 'tag valide' : 'tag info';
            const debouches = f.debouches || (catCode === 'gestion' ? 'Manager, Gestionnaire, Chef de projet' : catCode === 'technique' ? 'Technicien Supérieur, Installateur' : 'Développeur, Administrateur Systèmes, Spécialiste Tech');

            return {
              id: f.id,
              titre: f.titre,
              code: f.code,
              categorie: catCode,
              categorieNom: catNom,
              couleur: couleur,
              description: this.getFormationDescription(f),
              duree: f.duree || '40 Heures',
              modulesCount: f.modulesCount || 4,
              badgeClass: badge,
              debouches: debouches,
              prochaineSession: f.badgeTexte || (f.aLaUne ? 'Formation à la une' : 'Session ouverte'),
              prerequis: f.prerequis || f.niveauNom || 'Niveau secondaire ou test de positionnement',
              aLaUne: Boolean(f.aLaUne),
              badgeTexte: f.badgeTexte || 'Session ouverte',
              imageUrl: f.imageUrl || null,
              categorieOfficielle: f.categorieOfficielle || catCode,
              filiereNom: f.filiereNom || catNom,
            };
          });
        }


        this.isLoadingLanding = false;
        this.landingLoadError = false;
        this.filtrerFormations();
        this.cdr.markForCheck();
      },
      error: () => {
        if (settingsOnly) return;
        this.isLoadingLanding = false;
        this.landingLoadError = true;
        this.filtrerFormations();
        this.cdr.markForCheck();
      },
    });
  }

  ngAfterViewInit(): void {
    this.initStatsObserver();
    this.initBarresObserver();
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash;
      if (hash === '#formulaire-orientation' || hash === '#orientation') {
        setTimeout(() => this.scrollToElement('#formulaire-orientation'), 450);
      }
    }
  }

  ngOnDestroy(): void {
    this.notifSub?.unsubscribe();
    this.unsubLandingSync?.();
    this.fermerFluxPublic();
    this.retirerFabWhatsapp();
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
    this.stopSliderLoop();
    if (this.campusMobileQuery && this.campusMobileListener) {
      if (this.campusMobileQuery.removeEventListener) {
        this.campusMobileQuery.removeEventListener('change', this.campusMobileListener);
      } else {
        (this.campusMobileQuery as any).removeListener(this.campusMobileListener);
      }
    }
    if (this.statsObserver) {
      this.statsObserver.disconnect();
    }
    if (this.barresObserver) {
      this.barresObserver.disconnect();
    }
  }

  /** Active la classe .visible sur chaque .barre dès qu'elle entre dans le viewport */
  private initBarresObserver(): void {
    if (typeof IntersectionObserver === 'undefined') {
      // Fallback : tout rendre visible immédiatement
      document.querySelectorAll('.barre').forEach(el => el.classList.add('visible'));
      return;
    }
    this.barresObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            this.barresObserver?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('.barre').forEach(el => this.barresObserver!.observe(el));
  }

  /** Gestion des images de formation cassées : masquer simplement l'image */
  onFormationImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img) {
      img.style.display = 'none';
    }
  }

  private initStatsObserver(): void {
    if (typeof IntersectionObserver === 'undefined' || !this.statsSection) {
      this.laureatsDisplay = this.settings.statsLaureats ?? 1200;
      this.tauxReussiteDisplay = this.settings.statsTauxReussite ?? 94;
      this.filieresDisplay = this.settings.statsFilieres ?? 15;
      this.titresVerifDisplay = this.settings.statsTitresVerif ?? 100;
      return;
    }

    this.statsObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !this.countUpDone) {
            this.countUpDone = true;
            this.runCountUp();
          }
        });
      },
      { threshold: 0.2 }
    );

    this.statsObserver.observe(this.statsSection.nativeElement);
  }

  private runCountUp(): void {
    const targetLaureats = this.settings.statsLaureats ?? 1200;
    const targetTaux = this.settings.statsTauxReussite ?? 94;
    const targetFilieres = this.settings.statsFilieres ?? 15;
    const targetTitres = this.settings.statsTitresVerif ?? 100;

    const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      this.laureatsDisplay = targetLaureats;
      this.tauxReussiteDisplay = targetTaux;
      this.filieresDisplay = targetFilieres;
      this.titresVerifDisplay = targetTitres;
      this.cdr.markForCheck();
      return;
    }

    const duration = 1600;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);

      this.laureatsDisplay = Math.floor(easeProgress * targetLaureats);
      this.tauxReussiteDisplay = Math.floor(easeProgress * targetTaux);
      this.filieresDisplay = Math.floor(easeProgress * targetFilieres);
      this.titresVerifDisplay = Math.floor(easeProgress * targetTitres);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.laureatsDisplay = targetLaureats;
        this.tauxReussiteDisplay = targetTaux;
        this.filieresDisplay = targetFilieres;
        this.titresVerifDisplay = targetTitres;
      }
      this.cdr.markForCheck();
    };

    requestAnimationFrame(animate);
  }

  showCredentialsModal: boolean = false;
  copiedAgrement: boolean = false;

  formatImageUrl(url: string | null | undefined, fallback: string = ''): string {
    if (!url || url.trim() === '') return fallback;
    if (url.startsWith('/uploads/')) {
      const backendBase = environment.apiUrl.replace(/\/api\/?$/, '');
      return `${backendBase}${url}`;
    }
    return url;
  }

  getHeroImageUrl(): string {
    if (!this.settings?.heroImage || this.settings?.heroImageDroitConfirme !== true) {
      return '';
    }
    return this.formatImageUrl(this.settings.heroImage, '');
  }

  onHeroImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.style.display = 'none';
    }
  }

  openCredentialsModal(): void {
    this.showCredentialsModal = true;
    this.captureAndFocusModal();
  }

  closeCredentialsModal(): void {
    this.showCredentialsModal = false;
    this.restoreModalFocus();
  }

  copyAgrement(): void {
    const text = this.settings.heroNumeroAgrement || 'N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026';
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        this.copiedAgrement = true;
        this.toast.success('Numéro d\'agrément copié dans le presse-papier.');
        setTimeout(() => (this.copiedAgrement = false), 2500);
      });
    }
  }

  setActiveStep(step: number): void {
    this.activeStep = step;
  }

  filtrerCategorie(cat: string): void {
    this.categorieActive = cat;
    this.filtrerFormations();
  }

  filtrerFormations(): void {
    let result = [...this.formationsList];

    if (this.categorieActive !== 'toutes') {
      result = result.filter((f) => f.categorie === this.categorieActive);
    }

    if (this.rechercheMotCle && this.rechercheMotCle.trim()) {
      const q = this.rechercheMotCle.trim().toLowerCase();
      result = result.filter(
        (f) =>
          f.titre.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.debouches.toLowerCase().includes(q) ||
          f.categorieNom.toLowerCase().includes(q)
      );
    }

    this.formationsFiltrees = result;
  }

  resetRecherche(): void {
    this.rechercheMotCle = '';
    this.categorieActive = 'toutes';
    this.filtrerFormations();
  }

  verifierCertificat(): void {
    if (!this.searchCertNumero?.trim()) return;
    const num = this.searchCertNumero.trim().toUpperCase();
    const formatValide = /^CERT-\d{4}-\d{3,6}$/.test(num);
    if (!formatValide) {
      this.toast.error(`Format invalide. Exemple : ${this.settings.verifExempleNumero || 'CERT-2026-00001'}`);
      return;
    }
    this.router.navigate(['/certificats/verifier', num]);
  }

  demoCert(num: string): void {
    this.searchCertNumero = (num || '').trim().toUpperCase();
    this.verifierCertificat();
  }

  get whatsappUrl(): string {
    return (
      this.whatsappWidget.url ||
      buildWhatsappUrlLenient(this.settings.contactWhatsapp, this.settings.whatsappMessage) ||
      ''
    );
  }

  get whatsappVisible(): boolean {
    return this.settings.whatsappActif === true && !!this.whatsappUrl;
  }

  /** Sanitise une URL de réseau social : ne retourne la valeur que si elle commence par http(s):// */
  safeSocialUrl(url?: string): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    return null;
  }

  isScrolled: boolean = false;

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (typeof window === 'undefined') return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    this.scrollProgress = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    this.showScrollTop = scrollTop > 350;
    this.showFloatingCta = scrollTop > 520;
    this.isScrolled = scrollTop > 20;
    this.cdr.markForCheck();
  }

  scrollToTop(): void {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  partagerArticle(reseau: 'whatsapp' | 'linkedin' | 'facebook'): void {
    if (!this.selectedArticle) return;
    const url = typeof window !== 'undefined' ? window.location.href : 'https://vitalis-center.cd';
    const titre = encodeURIComponent(this.selectedArticle.titre);
    const encodedUrl = encodeURIComponent(url);

    if (reseau === 'whatsapp') {
      window.open(`https://api.whatsapp.com/send?text=${titre}%20-%20${encodedUrl}`, '_blank');
    } else if (reseau === 'linkedin') {
      window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`, '_blank');
    } else if (reseau === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, '_blank');
    }
  }

  envoyerContact(): void {
    if (!this.contactForm.nom || !this.contactForm.telephone) {
      this.toast.error('Veuillez renseigner votre nom et votre numéro de téléphone.');
      return;
    }

    this.submittingContact = true;
    this.landingService.submitContact(this.contactForm).subscribe({
      next: () => {
        this.submittingContact = false;
        this.toast.success('Votre demande d\'information a été transmise avec succès au secrétariat de Vitalis Center.');
        this.contactForm = { nom: '', telephone: '', filiere: '', message: '', email: '', honeypot: '' };
      },
      error: (err) => {
        this.submittingContact = false;
        const apiMsg = err?.error?.message;
        const msg = Array.isArray(apiMsg)
          ? apiMsg.join(' ')
          : typeof apiMsg === 'string' && apiMsg.trim()
            ? apiMsg
            : err?.status === 429
              ? 'Trop de demandes envoyées. Veuillez patienter quelques minutes.'
              : err?.status === 0
                ? 'Serveur inaccessible. Vérifiez votre connexion ou écrivez à contact@vitaliseup.org.'
                : 'Impossible d’envoyer votre demande. Vérifiez les champs saisis et réessayez.';
        this.toast.error(msg);
      },
    });
  }

  safeMapUrl: SafeResourceUrl | null = null;

  updateSafeMapUrl(): void {
    let raw = (this.settings?.mapEmbedUrl || '').trim();
    if (!raw) {
      // Synchronisation directe et dynamique avec l'adresse physique saisie par l'administrateur
      const adresse = (this.settings?.contactAdresse || 'Vitalis Center, Kinshasa, République Démocratique du Congo').trim();
      raw = `https://maps.google.com/maps?q=${encodeURIComponent(adresse)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
    } else {
      // Si l'administrateur a collé une balise <iframe> complète
      const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
      if (iframeMatch && iframeMatch[1]) {
        raw = iframeMatch[1];
      }
    }
    const safe = this.sanitizeEmbedUrl(raw);
    if (safe) {
      this.safeMapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(safe);
    } else {
      const fallback = `https://maps.google.com/maps?q=${encodeURIComponent('Kinshasa, République Démocratique du Congo')}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
      this.safeMapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(fallback);
    }
  }

  getMapEmbedSafeUrl(): SafeResourceUrl {
    if (!this.safeMapUrl) {
      this.updateSafeMapUrl();
    }
    return this.safeMapUrl!;
  }

  get mapDirectLink(): string {
    const raw = (this.settings?.mapEmbedUrl || '').trim();
    if (raw && !raw.includes('output=embed') && !raw.includes('openstreetmap.org')) {
      const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
      return iframeMatch && iframeMatch[1] ? iframeMatch[1] : raw;
    }
    const query = encodeURIComponent(this.settings?.contactAdresse || 'Vitalis Center, Kinshasa');
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  }

  cleanWhatsappNumber(phone?: string): string {
    if (!phone) return '243843010337';
    return phone.replace(/[^0-9]/g, '');
  }

  onLogoError(event: Event, nom?: string): void {
    const img = event.target as HTMLImageElement;
    if (!img) return;
    img.style.display = 'none';
    const parent = img.parentElement;
    if (parent && !parent.querySelector('.logo-text-fallback')) {
      const fallback = document.createElement('span');
      fallback.className = 'logo-text-fallback font-bold text-xs text-[#4B5157] px-2 py-1 bg-white border border-[#D7DBDE] rounded';
      fallback.textContent = nom || 'Partenaire';
      parent.appendChild(fallback);
    }
  }
}

