import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ChangeDetectorRef,
  HostListener,
  signal,
  computed,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl, Title, Meta } from '@angular/platform-browser';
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
  PublicLandingData,
  CategorieFormation,
} from '../../core/models';
import {
  buildWhatsappUrlLenient,
  DEFAULT_WHATSAPP_MESSAGE,
  subscribeLandingSettingsChanged,
  isWhatsappEnabled,
} from '../../core/utils/whatsapp.util';
import { LandingHeroComponent } from './components/landing-hero/landing-hero.component';
import { LandingHeaderComponent } from './components/landing-header/landing-header.component';
import {
  LandingFormationModalComponent,
  FormationModalData,
} from './components/landing-formation-modal/landing-formation-modal.component';
import { LandingVerifyComponent } from './components/landing-verify/landing-verify.component';
import { LandingFaqComponent, FaqItemView } from './components/landing-faq/landing-faq.component';

export interface FormationDisplayItem {
  id: string;
  titre: string;
  code?: string;
  categorie: string;
  categorieNom: string;
  couleur?: string;
  description: string;
  objectifs?: string | null;
  duree?: string | null;
  modulesCount: number;
  modules?: Array<{ id: string; titre: string }>;
  badgeClass: string;
  debouches?: string | null;
  statutInscription?: string | null;
  prerequis?: string | null;
  fraisInscription?: number | null;
  aLaUne?: boolean;
  imageUrl?: string | null;
  filiereNom?: string;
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

/**
 * Logique de filtrage et limitation de la liste des ateliers du campus :
 * - Desktop : 4 éléments maximum
 * - Mobile (max-width: 767px) : 3 éléments maximum, exige strictement afficherMobile === true
 * - Liste vide : retourne []
 */
export function filterCampusList<T extends { afficherMobile?: boolean | null }>(
  list: T[] | null | undefined,
  isMobile: boolean,
): T[] {
  if (!list || list.length === 0) return [];
  if (isMobile) {
    return list.filter((item) => item.afficherMobile === true).slice(0, 3);
  }
  return list.slice(0, 4);
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    LandingHeroComponent,
    LandingHeaderComponent,
    LandingFormationModalComponent,
    LandingVerifyComponent,
    LandingFaqComponent,
  ],
  templateUrl: './landing.component.html',
})
export class LandingComponent implements OnInit, AfterViewInit, OnDestroy {
  sessionAnnee = '2027';
  formationsTotal = 0;
  failedFormationImageIds = new Set<string>();

  private pollingTimer: any = null;
  private publicEvents: EventSource | null = null;
  private unsubLandingSync: (() => void) | null = null;
  private notifSub: Subscription | null = null;
  private barresObserver?: IntersectionObserver;
  private lastFocusedBeforeModal: HTMLElement | null = null;
  private sseErrorCount = 0;

  isLoadingLanding = true;
  landingLoadError = false;
  showFloatingCta = false;
  isScrolled = false;
  scrollProgress = 0;

  searchCertNumero = '';
  categorieActive = 'toutes';
  rechercheMotCle = '';
  isScanning = false;
  activeStep = 1;
  submittingContact = false;
  isDownloadingBrochure = false;
  newsletterEmail = '';
  submittingNewsletter = false;
  showCredentialsModal = false;
  copiedAgrement = false;
  selectedFormationModal: FormationModalData | null = null;
  whatsappWidget = { actif: false, url: '' };
  safeMapUrl: SafeResourceUrl | null = null;

  contactForm = {
    nom: '',
    telephone: '',
    filiere: '',
    message: '',
    email: '',
    honeypot: '',
  };

  settings: Partial<LandingPageSettings> = {
    topbarTexte: 'République Démocratique du Congo · Ministère de la Formation Professionnelle',
    heroTitre: 'Formez-vous aux métiers qui recrutent à Kinshasa, avec un titre reconnu par l’État.',
    heroSousTitre:
      'Parcours pratiques en informatique, gestion OHADA, énergie et BTP. Cours en journée ou en soir, encadrement par des professionnels et certificats infalsifiables vérifiables en ligne.',
    heroNumeroAgrement: 'N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026',
    heroImage: '',
    heroCtaTexte: 'Déposer une demande d’admission',
    heroCtaLien: '#formulaire-orientation',
    formationsSurMesureTitre: 'Formations intra-entreprise & sur mesure',
    formationsSurMesureDescription:
      'Nous concevons des programmes spécialisés pour les ministères et entreprises publiques et privées.',
    verifExempleNumero: 'CERT-2026-00001',
    contactAdresse: 'Kinshasa / Gombe / RDC — Avenue Kauka (réf. Maicha Park)',
    contactEmail: 'vitaliseup@vitaliseup.org',
    contactHoraires: 'Lundi – Vendredi : 08h00 – 16h30 | Samedi : 08h30 – 12h30',
    contactTelephone: '+243 843010337',
    contactWhatsapp: '+243843010337',
    whatsappMessage: DEFAULT_WHATSAPP_MESSAGE,
    whatsappActif: false,
    socialLinkedin: '',
    socialFacebook: '',
    socialYoutube: '',
    mapEmbedUrl: '',
    footerDescription:
      'Vitalis Center EUP (Établissement d’Utilité Publique) · Centre de formation professionnelle et technique agréé par le Ministère de la Formation Professionnelle de la RDC.',
    footerTutelleTexte:
      'Supervision institutionnelle et contrôle de conformité des attestations et certifications nationales.',
    footerCopyright: '© 2026 Vitalis Center EUP. Tous droits réservés.',
    footerBarreTexte:
      'Vitalis Center (EUP — Établissement d’Utilité Publique) · Système de gestion et certification de la formation professionnelle · Édition 2027',
  };

  faqList: FaqItemView[] = [
    {
      question: 'Les formations de Vitalis Center sont-elles reconnues par l’État congolais ?',
      reponse:
        'Oui. Vitalis Center est un Établissement d’Utilité Publique agréé par le Ministère de la Formation Professionnelle sous le numéro N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026. Tous nos certificats sont délivrés sous tutelle ministérielle.',
      ouvert: true,
      categorie: 'CERTIFICATS',
    },
    {
      question: 'Quels sont les tarifs et les modalités de paiement ?',
      reponse:
        'Le montant affiché dans chaque fiche correspond au coût total des frais d’inscription. Pour toute précision complémentaire sur les modalités, renseignez-vous auprès du secrétariat sur place.',
      ouvert: false,
      categorie: 'ADMISSIONS',
    },
    {
      question: 'Des sessions en cours du soir sont-elles disponibles ?',
      reponse:
        'Oui. Nous proposons des sessions intensives en journée ainsi que des cours du soir et des formats hybrides adaptés aux professionnels en poste.',
      ouvert: false,
      categorie: 'ADMISSIONS',
    },
    {
      question: 'Quels sont les prérequis pour candidater à une formation ?',
      reponse:
        'L’accès est ouvert aux titulaires d’un diplôme d’État ou à toute personne justifiant d’une expérience professionnelle équivalente, validée lors d’un entretien ou test de positionnement.',
      ouvert: false,
      categorie: 'ADMISSIONS',
    },
    {
      question: 'Comment vérifier l’authenticité d’un certificat délivré ?',
      reponse:
        'Chaque certificat comporte un numéro de série unique, une empreinte SHA-256 et un QR code. Tout employeur ou institution peut vérifier sa validité en 5 secondes dans la section Vérification de ce site.',
      ouvert: false,
      categorie: 'CERTIFICATS',
    },
    {
      question: 'Vitalis Center propose-t-il des formations sur mesure pour entreprises ?',
      reponse:
        'Oui. Nous concevons des programmes intra-entreprise et des plans de renforcement de capacités adaptés aux ministères, régies, ONGs et sociétés privées.',
      ouvert: false,
      categorie: 'ENTREPRISES',
    },
  ];

  selectedFaqCategory = 'TOUTES';
  faqCategories = [
    { id: 'TOUTES', label: 'Toutes les questions' },
    { id: 'ADMISSIONS', label: 'Admissions & Inscriptions' },
    { id: 'CERTIFICATS', label: 'Titres & Reconnaissance' },
    { id: 'ENTREPRISES', label: 'Entreprises & Stages' },
  ];

  categoriesFormation: CategorieFormation[] = [
    {
      id: '1',
      code: 'tech',
      libelle: 'Informatique & Technologies',
      description: 'Développement Web, Réseaux & Systèmes',
      couleur: '#124F80',
      icone: 'code',
      ordre: 1,
      actif: true,
    },
    {
      id: '2',
      code: 'gestion',
      libelle: 'Gestion & Management',
      description: 'Management, Comptabilité & Audit',
      couleur: '#F0791E',
      icone: 'briefcase',
      ordre: 2,
      actif: true,
    },
    {
      id: '3',
      code: 'technique',
      libelle: 'Technique, Énergie & BTP',
      description: 'Génie électrique, Maintenance & BTP',
      couleur: '#124F80',
      icone: 'tool',
      ordre: 3,
      actif: true,
    },
  ];

  formationsList: FormationDisplayItem[] = [];
  formationsFiltrees: FormationDisplayItem[] = [];

  private campusMobileQuery?: MediaQueryList;
  private campusMobileListener?: (e: MediaQueryListEvent) => void;
  public isMobileScreen = signal<boolean>(
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 767px)').matches : false,
  );
  public rawCampusList = signal<Array<{ afficherMobile?: boolean }>>([]);
  public displayedCampusList = computed(() => filterCampusList(this.rawCampusList(), this.isMobileScreen()));

  constructor(
    public auth: AuthService,
    private landingService: LandingService,
    private notifications: NotificationsService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private title: Title,
    private meta: Meta,
  ) {
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.campusMobileQuery = window.matchMedia('(max-width: 767px)');
      this.isMobileScreen.set(this.campusMobileQuery.matches);
      this.campusMobileListener = (e: MediaQueryListEvent) => {
        this.isMobileScreen.set(e.matches);
        this.cdr.markForCheck();
      };
      this.campusMobileQuery.addEventListener?.('change', this.campusMobileListener);
    }
  }

  get heroSlides(): HeroSlideItem[] {
    return [
      {
        id: 'officiel',
        tabTitle: 'Présentation d’État',
        titre: this.settings.heroTitre || 'Formez-vous aux métiers qui recrutent à Kinshasa, avec un titre reconnu par l’État.',
        sousTitre:
          this.settings.heroSousTitre ||
          'Parcours pratiques en informatique, gestion OHADA, énergie et BTP. Cours en journée ou en soir, encadrement par des professionnels et certificats infalsifiables vérifiables en ligne.',
        imageUrl: this.getHeroImageUrl(),
        ctaTexte: 'Déposer une demande d’admission',
        ctaLien: '#formulaire-orientation',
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

  get faqFiltrees(): FaqItemView[] {
    if (this.selectedFaqCategory === 'TOUTES') return this.faqList;
    return this.faqList.filter((f) => (f.categorie || 'ADMISSIONS').toUpperCase() === this.selectedFaqCategory);
  }

  ngOnInit(): void {
    this.title.setTitle('Vitalis Center EUP — Centre de Formation Professionnelle Agréé · Kinshasa, RDC');
    this.meta.updateTag({
      name: 'description',
      content:
        'Centre de formation professionnelle agréé à Kinshasa (RDC). Formations certifiantes en informatique, gestion OHADA, énergie et BTP. Vérification publique des certificats.',
    });

    this.updateSafeMapUrl();
    this.chargerDonneesLanding();

    this.notifSub = this.notifications.messages().subscribe({
      next: (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'LANDING_UPDATE' || msg.type === 'FORMATION_UPDATE' || msg.type === 'ACTUALITE_UPDATE') {
          this.chargerDonneesLanding();
        }
      },
    });

    this.unsubLandingSync = subscribeLandingSettingsChanged(() => {
      this.chargerWhatsappWidget();
      this.chargerDonneesLanding();
    });
    this.ouvrirFluxPublic();

    if (typeof window !== 'undefined' && !this.publicEvents) {
      this.pollingTimer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          this.chargerWhatsappWidget();
        }
      }, 45 * 1000);
    }
  }

  ngAfterViewInit(): void {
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
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
    if (this.campusMobileQuery && this.campusMobileListener) {
      this.campusMobileQuery.removeEventListener?.('change', this.campusMobileListener);
    }
    this.barresObserver?.disconnect();
  }

  @HostListener('document:visibilitychange')
  onLandingVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !this.publicEvents) {
      this.chargerWhatsappWidget();
      this.chargerDonneesLanding();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedFormationModal) this.closeFormationModal();
    if (this.showCredentialsModal) this.closeCredentialsModal();
  }

  @HostListener('document:keydown', ['$event'])
  onModalFocusTrap(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    if (!this.showCredentialsModal && !this.selectedFormationModal) return;
    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement | null;
    if (!dialog) return;
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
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

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (typeof window === 'undefined') return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    this.scrollProgress = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    this.showFloatingCta = scrollTop > 520;
    this.isScrolled = scrollTop > 20;
    this.cdr.markForCheck();
  }

  private initBarresObserver(): void {
    if (typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll('.barre').forEach((el) => el.classList.add('visible'));
      return;
    }
    this.barresObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            this.barresObserver?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 },
    );
    document.querySelectorAll('.barre').forEach((el) => this.barresObserver!.observe(el));
  }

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
            this.chargerDonneesLanding();
          }
        } catch {
          /* heartbeat ou payload non JSON */
        }
      };
      this.publicEvents.onerror = () => {
        this.sseErrorCount += 1;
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

  private appliquerWhatsappDepuisSettings(settings: {
    whatsappActif?: boolean;
    contactWhatsapp?: string;
    contactTelephone?: string;
    whatsappMessage?: string;
  }): void {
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
    this.cdr.markForCheck();
  }

  chargerDonneesLanding(): void {
    this.landingService.getPublicLandingData().subscribe({
      next: (data: PublicLandingData) => {
        if (!data) return;

        if (data.settings) {
          this.settings = {
            ...this.settings,
            ...data.settings,
            whatsappActif: isWhatsappEnabled(data.settings.whatsappActif),
          };
          this.appliquerWhatsappDepuisSettings(this.settings);
          this.updateSafeMapUrl();
        }
        this.sessionAnnee = data.sessionAnnee || this.sessionAnnee;
        this.formationsTotal = data.formationsTotal ?? data.formations?.length ?? 0;

        this.chargerWhatsappWidget();

        if (data.campus && Array.isArray(data.campus)) {
          this.rawCampusList.set(data.campus.filter((c: any) => c.actif !== false));
        } else {
          this.rawCampusList.set([]);
        }

        if (data.categories && data.categories.length > 0) {
          this.categoriesFormation = data.categories.map((category) => ({
            ...category,
            couleur: category.code.toLowerCase() === 'gestion' ? '#F0791E' : '#124F80',
          }));
        }

        this.failedFormationImageIds.clear();
        this.formationsList = (data.formations || []).map((f) => {
          const catCode = f.categorieOfficielle || f.categorie || 'tech';
          const catObj = this.categoriesFormation.find((c) => c.code.toLowerCase() === catCode.toLowerCase());
          const catNom =
            catObj?.libelle ||
            f.filiereNom ||
            (catCode === 'gestion'
              ? 'Gestion & Management'
              : catCode === 'technique'
                ? 'Technique & Énergie'
                : 'Informatique & Tech');
          const couleur = catCode.toLowerCase() === 'gestion' ? '#F0791E' : '#124F80';
          const badge = catCode === 'gestion' ? 'tag attente' : catCode === 'technique' ? 'tag valide' : 'tag info';
          return {
            id: f.id,
            titre: f.titre,
            code: f.code || undefined,
            categorie: catCode,
            categorieNom: catNom,
            couleur,
            description: f.description || '',
            objectifs: f.objectifs || null,
            duree: f.duree || null,
            modulesCount: Array.isArray(f.modules) ? f.modules.length : 0,
            modules: Array.isArray(f.modules) ? f.modules : [],
            badgeClass: badge,
            debouches: f.debouches || null,
            statutInscription: f.badgeTexte || 'Inscriptions en cours',
            prerequis: f.prerequis || null,
            fraisInscription: f.fraisInscription != null ? Number(f.fraisInscription) : null,
            aLaUne: Boolean(f.aLaUne),
            imageUrl: f.imageUrl || null,
            filiereNom: f.filiereNom || catNom,
          };
        });

        this.isLoadingLanding = false;
        this.landingLoadError = false;
        this.filtrerFormations();
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingLanding = false;
        this.landingLoadError = true;
        this.filtrerFormations();
        this.cdr.markForCheck();
      },
    });
  }

  getHeroImageUrl(): string {
    if (!this.settings?.heroImage || this.settings?.heroImageDroitConfirme !== true) {
      return '';
    }
    const url = this.settings.heroImage;
    if (url.startsWith('/uploads/')) {
      return `${environment.apiUrl.replace(/\/api\/?$/, '')}${url}`;
    }
    return url;
  }

  onFormationImageError(formationId: string): void {
    this.failedFormationImageIds.add(formationId);
    this.cdr.markForCheck();
  }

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
          link.setAttribute('download', `Brochure-Officielle-Formations-${this.sessionAnnee}-Vitalis-Center.pdf`);
          document.body.appendChild(link);
          link.click();
          setTimeout(() => {
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
          }, 400);
          this.toast.success(`La brochure officielle ${this.sessionAnnee} a été téléchargée avec succès.`);
        } catch {
          this.toast.error('Erreur lors de l’enregistrement de la brochure sur votre appareil.');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isDownloadingBrochure = false;
        this.toast.error('Impossible de télécharger la brochure pour le moment.');
        this.cdr.markForCheck();
      },
    });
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
      const targetSelector =
        lien === '#formations' || lien === '#orientation' || lien === '#formulaire-orientation'
          ? lien === '#formations'
            ? '#formations'
            : '#formulaire-orientation'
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
        el.classList.add('ring-2', 'ring-[#124F80]', 'ring-offset-2');
        setTimeout(() => el?.classList.remove('ring-2', 'ring-[#124F80]', 'ring-offset-2'), 2200);
        const inputNom = el.querySelector('input[name="nom"]') as HTMLInputElement | null;
        if (inputNom) setTimeout(() => inputNom.focus({ preventScroll: true }), 600);
      }
    }
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  postulerFormation(formation: any, event?: Event): void {
    event?.preventDefault();
    if (formation?.titre) {
      this.contactForm.filiere = formation.titre;
      if (
        !this.contactForm.message ||
        this.contactForm.message.startsWith('Bonjour, je souhaite postuler pour la formation')
      ) {
        this.contactForm.message = `Bonjour, je souhaite postuler pour la formation « ${formation.titre} » (Session ${this.sessionAnnee}). Merci de me recontacter pour les modalités d'admission.`;
      }
    }
    this.scrollToElement('#formulaire-orientation');
  }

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

  openFormationModal(f: FormationDisplayItem): void {
    this.selectedFormationModal = f;
    this.captureAndFocusModal();
    this.cdr.markForCheck();
  }

  closeFormationModal(): void {
    this.selectedFormationModal = null;
    this.restoreModalFocus();
    this.cdr.markForCheck();
  }

  applyFromFormationModal(f: FormationModalData): void {
    this.closeFormationModal();
    this.postulerFormation(f);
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
    navigator?.clipboard?.writeText(text).then(() => {
      this.copiedAgrement = true;
      this.toast.success('Numéro d’agrément copié dans le presse-papier.');
      setTimeout(() => (this.copiedAgrement = false), 2500);
    });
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
    if (this.rechercheMotCle?.trim()) {
      const q = this.rechercheMotCle.trim().toLowerCase();
      result = result.filter(
        (f) =>
          f.titre.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          (f.code || '').toLowerCase().includes(q) ||
          (f.objectifs || '').toLowerCase().includes(q) ||
          (f.prerequis || '').toLowerCase().includes(q) ||
          (f.debouches || '').toLowerCase().includes(q) ||
          f.categorieNom.toLowerCase().includes(q) ||
          (f.filiereNom || '').toLowerCase().includes(q) ||
          (f.modules || []).some((module) => module.titre.toLowerCase().includes(q)),
      );
    }
    this.formationsFiltrees = result;
  }

  resetRecherche(): void {
    this.rechercheMotCle = '';
    this.categorieActive = 'toutes';
    this.filtrerFormations();
  }

  setFaqCategory(cat: string): void {
    this.selectedFaqCategory = cat;
    this.cdr.markForCheck();
  }

  toggleFaq(item: FaqItemView): void {
    if (item) item.ouvert = !item.ouvert;
    this.cdr.markForCheck();
  }

  verifierCertificat(): void {
    if (!this.searchCertNumero?.trim()) return;
    const num = this.searchCertNumero.trim().toUpperCase();
    if (!/^CERT-\d{4}-\d{3,6}$/.test(num)) {
      this.toast.error(`Format invalide. Exemple : ${this.settings.verifExempleNumero || 'CERT-2026-00001'}`);
      return;
    }
    this.router.navigate(['/certificats/verifier', num]);
  }

  demoCert(num: string): void {
    this.searchCertNumero = (num || '').trim().toUpperCase();
    this.verifierCertificat();
  }

  inscrireNewsletter(): void {
    if (!this.newsletterEmail || !this.newsletterEmail.includes('@')) {
      this.toast.error('Veuillez saisir une adresse email valide.');
      return;
    }
    this.submittingNewsletter = true;
    this.landingService.subscribeNewsletter(this.newsletterEmail.trim()).subscribe({
      next: (res: any) => {
        this.submittingNewsletter = false;
        this.toast.success(res?.message || 'Merci ! Vous recevrez désormais les alertes d’ouverture des sessions.');
        this.newsletterEmail = '';
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.submittingNewsletter = false;
        this.toast.error(err?.error?.message || 'Erreur lors de l’enregistrement à la newsletter.');
        this.cdr.markForCheck();
      },
    });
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
        this.toast.success('Votre demande d’orientation a été transmise avec succès au secrétariat de Vitalis Center.');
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
                ? 'Serveur inaccessible. Vérifiez votre connexion ou écrivez à vitaliseup@vitaliseup.org.'
                : 'Impossible d’envoyer votre demande. Vérifiez les champs saisis et réessayez.';
        this.toast.error(msg);
      },
    });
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

  safeSocialUrl(url?: string): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    return trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : null;
  }

  private sanitizeEmbedUrl(rawUrl: string): string | null {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      if (host !== 'maps.google.com' && host !== 'www.google.com') return null;
      if (!parsed.pathname.startsWith('/maps')) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  updateSafeMapUrl(): void {
    let raw = (this.settings?.mapEmbedUrl || '').trim();
    if (!raw) {
      const adresse = (
        this.settings?.contactAdresse || 'Vitalis Center, Kinshasa, République Démocratique du Congo'
      ).trim();
      raw = `https://maps.google.com/maps?q=${encodeURIComponent(adresse)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
    } else {
      const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
      if (iframeMatch?.[1]) raw = iframeMatch[1];
    }
    const safe = this.sanitizeEmbedUrl(raw);
    const fallback = `https://maps.google.com/maps?q=${encodeURIComponent(
      'Kinshasa, République Démocratique du Congo',
    )}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
    this.safeMapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(safe || fallback);
  }

  getMapEmbedSafeUrl(): SafeResourceUrl {
    if (!this.safeMapUrl) this.updateSafeMapUrl();
    return this.safeMapUrl!;
  }

  get mapDirectLink(): string {
    const raw = (this.settings?.mapEmbedUrl || '').trim();
    if (raw && !raw.includes('output=embed') && !raw.includes('openstreetmap.org')) {
      const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
      return iframeMatch?.[1] ? iframeMatch[1] : raw;
    }
    const query = encodeURIComponent(this.settings?.contactAdresse || 'Vitalis Center, Kinshasa');
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  }
}
