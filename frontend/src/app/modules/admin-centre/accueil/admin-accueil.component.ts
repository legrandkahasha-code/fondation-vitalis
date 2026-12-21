import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { LandingService } from '../../../core/services/landing.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { ToastService } from '../../../core/services/toast.service';
import { MainLayoutComponent } from '../../../shared/layout/main-layout.component';
import { environment } from '../../../../environments/environment';
import {
  LandingPageSettings,
  LandingPageSection,
  LandingPageTemoignage,
  LandingPageActualite,
  LandingPageFormateur,
  LandingPageCampus,
  LandingPagePartenaire,
  LandingNewsletterAbonne,
  ContactMessageItem,
} from '../../../core/models';
import { buildWhatsappUrl, notifyLandingSettingsChanged, isWhatsappEnabled } from '../../../core/utils/whatsapp.util';

@Component({
  selector: 'app-admin-accueil',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MainLayoutComponent],
  templateUrl: './admin-accueil.component.html',
})
export class AdminAccueilComponent implements OnInit, OnDestroy {
  loading: boolean = false;
  savingSettings: boolean = false;
  savingWhatsapp: boolean = false;
  syncStatsLoading: boolean = false;
  syncStatsInfo: string | null = null;
  activeTab: string = 'settings';

  tabs = [
    { id: 'settings', label: 'Paramètres Hero & Réseaux' },
    { id: 'video', label: '🎬 Vidéo Institutionnelle' },
    { id: 'formateurs', label: 'Formateurs & Experts' },
    { id: 'campus', label: 'Campus & Ateliers' },
    { id: 'partenaires', label: 'Partenaires & Entreprises' },
    { id: 'temoignages', label: 'Témoignages & Réussites' },
    { id: 'actualites', label: 'Actualités & Vie du Centre' },
    { id: 'formations', label: 'Catalogue Formations (Vitrine)' },
    { id: 'avantage', label: 'Pourquoi Vitalis (Avantages)' },
    { id: 'pedagogie', label: 'Pédagogie APC' },
    { id: 'admission', label: 'Processus d\'Admission' },
    { id: 'secteur', label: 'Écosystème Professionnel' },
    { id: 'faq', label: 'Questions Fréquentes (FAQ)' },
    { id: 'verif_contact', label: 'Vérification, Contact & Footer' },
    { id: 'newsletter', label: 'Abonnés Newsletter' },
    { id: 'messages', label: 'Demandes d\'Orientation' },
  ];

  settings: Partial<LandingPageSettings> = {};
  allSections: LandingPageSection[] = [];
  actualitesList: LandingPageActualite[] = [];
  temoignagesList: LandingPageTemoignage[] = [];
  formateursList: LandingPageFormateur[] = [];
  campusList: LandingPageCampus[] = [];
  partenairesList: LandingPagePartenaire[] = [];
  newsletterAbonnesList: LandingNewsletterAbonne[] = [];
  contactMessages: ContactMessageItem[] = [];
  selectedMessage: ContactMessageItem | null = null;
  searchMessages: string = '';

  formModifie: boolean = false;
  private settingsOriginaux: any = null;

  // Modals state
  modalSectionVisible: boolean = false;
  sectionEnCours: Partial<LandingPageSection> = {};

  modalActualiteVisible: boolean = false;
  actualiteEnCours: Partial<LandingPageActualite> = {};

  modalTemoignageVisible: boolean = false;
  temoignageEnCours: Partial<LandingPageTemoignage> = {};

  modalFormateurVisible: boolean = false;
  formateurEnCours: Partial<LandingPageFormateur> = {};

  modalCampusVisible: boolean = false;
  campusEnCours: Partial<LandingPageCampus> = {};

  modalPartenaireVisible: boolean = false;
  partenaireEnCours: Partial<LandingPagePartenaire> = {};

  // Upload States
  uploadingHeroImage: boolean = false;
  sauvegardantHeroImageDirecte: boolean = false;
  uploadingVideoPoster: boolean = false;
  uploadingVideoPresentation: boolean = false;
  uploadingImage: boolean = false;

  private notifSub: Subscription | null = null;

  constructor(
    private landingService: LandingService,
    private notifications: NotificationsService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.chargerDonnees();
    this.chargerMessages();

    this.notifSub = this.notifications.messages().subscribe({
      next: (msg) => {
        if (msg && typeof msg === 'object' && msg.type === 'DEMANDE_ORIENTATION') {
          this.toast.info(`📬 ${msg.message || 'Nouvelle demande d\'orientation reçue.'}`);
          this.chargerMessages();
        }
      },
    });
  }

  ngOnDestroy(): void {
    this.notifSub?.unsubscribe();
  }

  isSectionTab(tabId: string): boolean {
    return ['avantage', 'pedagogie', 'admission', 'secteur', 'faq'].includes(tabId);
  }

  chargerDonnees(): void {
    this.loading = true;

    this.landingService.getSettings().subscribe({
      next: (s) => {
        this.settings = s;
        this.settingsOriginaux = JSON.parse(JSON.stringify(s));
        this.formModifie = false;
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des paramètres.'),
    });

    this.landingService.getSections().subscribe({
      next: (sec) => {
        this.allSections = sec;
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des sections.'),
    });

    this.rechargerFormateurs();
    this.rechargerCampus();
    this.rechargerPartenaires();
    this.rechargerTemoignages();
    this.rechargerActualites();
    this.chargerNewsletterAbonnes();
  }

  get sectionsFiltrees(): LandingPageSection[] {
    return this.allSections.filter((s) => s.typeSection === this.activeTab);
  }

  getNomSectionActive(): string {
    const t = this.tabs.find((tab) => tab.id === this.activeTab);
    return t ? t.label : '';
  }

  get whatsappPreviewUrl(): string | null {
    return buildWhatsappUrl(this.settings.contactWhatsapp, this.settings.whatsappMessage);
  }

  basculerWhatsapp(actif: boolean): void {
    if (this.savingWhatsapp) return;
    this.savingWhatsapp = true;
    this.landingService.updateSettings({ whatsappActif: actif === true }).subscribe({
      next: (res) => {
        this.settings = { ...this.settings, ...res };
        this.savingWhatsapp = false;
        notifyLandingSettingsChanged();
        this.toast.success(
          isWhatsappEnabled(res.whatsappActif)
            ? 'Bouton WhatsApp activé : il est maintenant visible pour les visiteurs.'
            : 'Bouton WhatsApp désactivé : il n’est plus visible sur la page d’accueil.',
        );
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.settings.whatsappActif = !actif;
        this.savingWhatsapp = false;
        const msg = Array.isArray(err?.error?.message)
          ? err.error.message.join(', ')
          : err?.error?.message || 'Impossible d’appliquer le réglage WhatsApp.';
        this.toast.error(msg);
        this.cdr.markForCheck();
      },
    });
  }

  sauvegarderSettings(): void {
    this.savingSettings = true;
    const payload: Partial<LandingPageSettings> = {
      heroTitre: this.settings.heroTitre || '',
      heroSousTitre: this.settings.heroSousTitre || '',
      heroNumeroAgrement: this.settings.heroNumeroAgrement || '',
      heroImage: this.settings.heroImage || '',
      heroTutelleVisible: this.settings.heroTutelleVisible !== false,
      heroTutelleVisibleMobile: this.settings.heroTutelleVisibleMobile !== false,
      heroStatsVisible: this.settings.heroStatsVisible !== false,
      heroStatsVisibleMobile: this.settings.heroStatsVisibleMobile !== false,
      heroReassurancesVisible: this.settings.heroReassurancesVisible !== false,
      heroReassurancesVisibleMobile: this.settings.heroReassurancesVisibleMobile !== false,
      heroProfilsVisible: this.settings.heroProfilsVisible !== false,
      heroProfilsVisibleMobile: this.settings.heroProfilsVisibleMobile !== false,
      statsTauxSource: this.settings.statsTauxSource || '',
      campusEyebrow: this.settings.campusEyebrow || '',
      campusTitre: this.settings.campusTitre || '',
      campusSousTitre: this.settings.campusSousTitre || '',
      heroBadge1Texte: this.settings.heroBadge1Texte || '',
      heroBadge2Texte: this.settings.heroBadge2Texte || '',
      heroBadge3Texte: this.settings.heroBadge3Texte || '',
      heroCtaTexte: this.settings.heroCtaTexte || '',
      heroCtaLien: this.settings.heroCtaLien || '',
      heroCtaSecondaireTexte: this.settings.heroCtaSecondaireTexte || '',
      heroCtaSecondaireLien: this.settings.heroCtaSecondaireLien || '',
      heroReassurance1: this.settings.heroReassurance1 || '',
      heroReassurance2: this.settings.heroReassurance2 || '',
      heroReassurance3: this.settings.heroReassurance3 || '',
      heroImageAlt: this.settings.heroImageAlt || '',
      topbarTexte: this.settings.topbarTexte || '',
      statsLaureats: Number(this.settings.statsLaureats) || 0,
      statsTauxReussite: Number(this.settings.statsTauxReussite) || 0,
      statsFilieres: Number(this.settings.statsFilieres) || 0,
      statsTitresVerif: Number(this.settings.statsTitresVerif) || 0,
      ctaTitre: this.settings.ctaTitre || '',
      ctaSousTitre: this.settings.ctaSousTitre || '',
      formationsSurMesureTitre: this.settings.formationsSurMesureTitre || '',
      formationsSurMesureDescription: this.settings.formationsSurMesureDescription || '',
      verifTitre: this.settings.verifTitre || '',
      verifSousTitre: this.settings.verifSousTitre || '',
      verifExempleNumero: this.settings.verifExempleNumero || '',
      contactAdresse: this.settings.contactAdresse || '',
      contactEmail: this.settings.contactEmail || '',
      contactHoraires: this.settings.contactHoraires || '',
      contactTelephone: this.settings.contactTelephone || '',
      contactWhatsapp: this.settings.contactWhatsapp || '',
      whatsappMessage: this.settings.whatsappMessage || '',
      whatsappActif: this.settings.whatsappActif === true,
      videoActif: this.settings.videoActif !== false,
      videoSousTitre: this.settings.videoSousTitre || '',
      videoTitre: this.settings.videoTitre || '',
      videoDescription: this.settings.videoDescription || '',
      videoBoutonPrincipal: this.settings.videoBoutonPrincipal || '',
      videoBoutonSecondaire: this.settings.videoBoutonSecondaire || '',
      videoBoutonSecondaireUrl: this.settings.videoBoutonSecondaireUrl || '',
      videoPresentationUrl: this.settings.videoPresentationUrl || '',
      videoPosterUrl: this.settings.videoPosterUrl || '',
      videoBadgeHaut: this.settings.videoBadgeHaut || '',
      videoBadgeBas: this.settings.videoBadgeBas || '',
      videoTitreOverlay: this.settings.videoTitreOverlay || '',
      videoSousTitreOverlay: this.settings.videoSousTitreOverlay || '',
      videoLegende: this.settings.videoLegende || '',
      videoDuree: this.settings.videoDuree || '',
      socialLinkedin: this.settings.socialLinkedin || '',
      socialFacebook: this.settings.socialFacebook || '',
      socialYoutube: this.settings.socialYoutube || '',
      mapEmbedUrl: this.settings.mapEmbedUrl || '',
      liveActivityTexte: this.settings.liveActivityTexte || '',
      footerDescription: this.settings.footerDescription || '',
      footerTutelleTexte: this.settings.footerTutelleTexte || '',
      footerCopyright: this.settings.footerCopyright || '',
      footerBarreTexte: this.settings.footerBarreTexte || '',
    };

    this.landingService.updateSettings(payload).subscribe({
      next: (res) => {
        this.settings = res;
        this.settingsOriginaux = JSON.parse(JSON.stringify(res));
        this.formModifie = false;
        this.savingSettings = false;
        notifyLandingSettingsChanged();
        this.toast.success('Paramètres enregistrés avec succès !');
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur API updateSettings:', err);
        this.savingSettings = false;
        const msg = Array.isArray(err?.error?.message)
          ? err.error.message.join(', ')
          : err?.error?.message || 'Erreur lors de l\'enregistrement des paramètres.';
        this.toast.error(msg);
        this.cdr.markForCheck();
      },
    });
  }

  marquerModifie(): void {
    this.formModifie = true;
  }

  getTitreLongueurClass(): string {
    const len = (this.settings.heroTitre || '').length;
    if (len >= 35 && len <= 85) return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (len === 0) return 'bg-slate-100 text-slate-600 border-slate-300';
    return 'bg-amber-100 text-amber-800 border-amber-300';
  }

  getSousTitreLongueurClass(): string {
    const len = (this.settings.heroSousTitre || '').length;
    if (len >= 90 && len <= 280) return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (len === 0) return 'bg-slate-100 text-slate-600 border-slate-300';
    return 'bg-amber-100 text-amber-800 border-amber-300';
  }

  getLienTypeLabel(lien?: string): string {
    if (!lien) return '';
    const l = lien.trim().toLowerCase();
    if (l.startsWith('#')) return 'Ancre de section (' + l + ')';
    if (l.startsWith('http')) return 'Lien externe';
    if (l.startsWith('action:')) return 'Action spéciale (' + l.replace('action:', '') + ')';
    if (l.startsWith('/')) return 'Page interne';
    return 'Lien relatif';
  }

  testerLien(lien?: string): void {
    if (!lien) return;
    const l = lien.trim();
    if (l.startsWith('http')) {
      window.open(l, '_blank');
    } else if (l.startsWith('#')) {
      window.open('/' + l, '_blank');
    } else if (l.startsWith('/')) {
      window.open(l, '_blank');
    } else {
      this.toast.info(`Action testée : "${l}"`);
    }
  }

  annulerModificationsSettings(): void {
    if (this.settingsOriginaux) {
      this.settings = JSON.parse(JSON.stringify(this.settingsOriginaux));
      this.formModifie = false;
      this.toast.info('Modifications annulées. Paramètres initiaux restaurés.');
      this.cdr.markForCheck();
    }
  }

  synchroniserStatsReelles(): void {
    this.syncStatsLoading = true;
    this.landingService.getStatsReelles().subscribe({
      next: (stats) => {
        this.syncStatsLoading = false;
        if (stats.laureats !== undefined) this.settings.statsLaureats = stats.laureats;
        if (stats.filieres !== undefined) this.settings.statsFilieres = stats.filieres;
        if (stats.titresVerifiables !== undefined) this.settings.statsTitresVerif = stats.titresVerifiables;
        const heure = new Date(stats.calculeLe).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        this.syncStatsInfo = `Données calculées à ${heure} : ${stats.laureats} certificat(s), ${stats.filieres} filière(s), ${stats.formationsActives} formation(s) active(s).`;
        this.toast.success(
          `Statistiques réelles chargées : ${stats.laureats} lauréat(s), ${stats.filieres} filière(s). N'oubliez pas d'enregistrer les paramètres.`
        );
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.syncStatsLoading = false;
        console.error('Erreur getStatsReelles:', err);
        this.toast.error('Impossible de calculer les statistiques réelles depuis la base.');
        this.cdr.markForCheck();
      },
    });
  }

  synchroniserMapAvecAdresse(): void {
    const adresse = (this.settings.contactAdresse || 'Vitalis Center, Kinshasa, République Démocratique du Congo').trim();
    this.settings.mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(adresse)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
    this.toast.info(`Lien Google Maps généré pour l'adresse : "${adresse}"`);
    this.cdr.markForCheck();
  }

  // --- GESTION DES FORMATEURS ---
  rechargerFormateurs(): void {
    this.landingService.getFormateurs().subscribe({
      next: (list) => {
        this.formateursList = list;
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des formateurs.'),
    });
  }

  ouvrirModalFormateur(): void {
    this.formateurEnCours = {
      nom: '',
      titre: '',
      specialite: '',
      experience: "5+ ans d'expérience",
      photoUrl: '',
      linkedin: '',
      ordre: this.formateursList.length + 1,
      actif: true,
    };
    this.modalFormateurVisible = true;
  }

  editerFormateur(f: LandingPageFormateur): void {
    this.formateurEnCours = { ...f };
    this.modalFormateurVisible = true;
  }

  toggleFormateurActif(f: LandingPageFormateur): void {
    if (!f.id) return;
    const nouveauStatut = f.actif === false;
    this.landingService.updateFormateur(f.id, { actif: nouveauStatut }).subscribe({
      next: () => {
        f.actif = nouveauStatut;
        this.toast.success(nouveauStatut ? 'Formateur visible en vitrine.' : 'Formateur masqué.');
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du changement de statut.'),
    });
  }

  onFormateurPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.landingService.uploadActualiteMedia(input.files[0]).subscribe({
        next: (res) => {
          this.formateurEnCours.photoUrl = res.url;
          this.toast.success('Photo du formateur téléversée avec succès.');
          this.cdr.markForCheck();
        },
        error: () => this.toast.error('Erreur lors du téléversement de la photo.'),
      });
    }
  }

  sauvegarderFormateurModal(): void {
    if (!this.formateurEnCours.nom || !this.formateurEnCours.titre || !this.formateurEnCours.specialite) {
      this.toast.error('Veuillez remplir les champs obligatoires.');
      return;
    }

    const payload: Partial<LandingPageFormateur> = {
      nom: this.formateurEnCours.nom,
      titre: this.formateurEnCours.titre,
      specialite: this.formateurEnCours.specialite,
      experience: this.formateurEnCours.experience || "5+ ans d'expérience",
      photoUrl: this.formateurEnCours.photoUrl || '',
      linkedin: this.formateurEnCours.linkedin || '',
      ordre: Number(this.formateurEnCours.ordre) || 0,
      actif: this.formateurEnCours.actif !== undefined ? Boolean(this.formateurEnCours.actif) : true,
    };

    if (this.formateurEnCours.id) {
      this.landingService.updateFormateur(this.formateurEnCours.id, payload).subscribe({
        next: () => {
          this.toast.success('Formateur mis à jour avec succès.');
          this.modalFormateurVisible = false;
          this.rechargerFormateurs();
        },
        error: () => this.toast.error('Erreur lors de la mise à jour du formateur.'),
      });
    } else {
      this.landingService.createFormateur(payload as any).subscribe({
        next: () => {
          this.toast.success('Formateur ajouté avec succès.');
          this.modalFormateurVisible = false;
          this.rechargerFormateurs();
        },
        error: () => this.toast.error('Erreur lors de la création du formateur.'),
      });
    }
  }

  supprimerFormateur(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce formateur ?')) return;
    this.landingService.deleteFormateur(id).subscribe({
      next: () => {
        this.toast.success('Formateur supprimé.');
        this.rechargerFormateurs();
      },
      error: () => this.toast.error('Erreur lors de la suppression.'),
    });
  }

  // --- GESTION DU CAMPUS & ATELIERS ---
  rechargerCampus(): void {
    this.landingService.getCampus().subscribe({
      next: (list) => {
        this.campusList = (list || []).sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des espaces campus.'),
    });
  }

  ouvrirModalCampus(): void {
    this.campusEnCours = {
      titre: '',
      description: '',
      badge: '',
      equipements: '',
      photoUrl: '',
      photoUrlMobile: '',
      photoAlt: '',
      statut: 'BROUILLON',
      droitImageConfirme: false,
      afficherLanding: true,
      ordre: this.campusList.length + 1,
      actif: true,
    };
    this.modalCampusVisible = true;
  }

  editerCampus(c: LandingPageCampus): void {
    this.campusEnCours = { ...c };
    this.modalCampusVisible = true;
  }

  toggleCampusActif(c: LandingPageCampus): void {
    if (!c.id) return;
    const nouveauStatut = c.actif === false;
    this.landingService.updateCampus(c.id, { actif: nouveauStatut }).subscribe({
      next: () => {
        c.actif = nouveauStatut;
        this.toast.success(nouveauStatut ? 'Espace visible.' : 'Espace masqué.');
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du changement de visibilité.'),
    });
  }

  onCampusPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.toast.info('Traitement Sharp et téléversement en cours...');
      this.landingService.uploadCampusPhoto(file).subscribe({
        next: (res) => {
          this.campusEnCours.photoUrl = res.photoUrl;
          this.campusEnCours.photoUrlMobile = res.photoUrlMobile;
          // Règle 10 : réinitialisation du droit à l'image à false lors du changement d'image
          this.campusEnCours.droitImageConfirme = false;
          this.toast.success('Photo traitée avec succès (WebP desktop 800x600 et mobile 480x360).');
          this.toast.info('Attention : le droit à l\'image a été réinitialisé. Veuillez cocher la case d\'attestation avant de publier.');
          this.cdr.markForCheck();
        },
        error: (err) => {
          const msg = err?.error?.message || 'Erreur lors du téléversement de la photo.';
          this.toast.error(msg);
        },
      });
    }
  }

  sauvegarderCampusModal(): void {
    if (!this.campusEnCours.titre || !this.campusEnCours.description || !this.campusEnCours.equipements) {
      this.toast.error('Veuillez remplir les champs obligatoires (Titre, Description, Équipements).');
      return;
    }

    const isPublie = this.campusEnCours.statut === 'PUBLIE';
    if (isPublie) {
      if (!this.campusEnCours.photoUrl || !this.campusEnCours.photoUrl.startsWith('/uploads/campus/')) {
        this.toast.error('Pour publier un atelier, une photo téléversée (/uploads/campus/...) est obligatoire.');
        return;
      }
      if (!this.campusEnCours.photoAlt || this.campusEnCours.photoAlt.trim().length < 5 || this.campusEnCours.photoAlt.startsWith('[MIGRATION]')) {
        this.toast.error('Pour publier un atelier, le texte alternatif (photoAlt) est obligatoire (au moins 5 caractères, sans préfixe [MIGRATION]).');
        return;
      }
      if (!this.campusEnCours.droitImageConfirme) {
        this.toast.error('Pour publier un atelier, vous devez obligatoirement confirmer la détention des droits à l\'image.');
        return;
      }
    }

    const payload: Partial<LandingPageCampus> = {
      titre: this.campusEnCours.titre,
      description: this.campusEnCours.description,
      badge: this.campusEnCours.badge || '',
      equipements: this.campusEnCours.equipements,
      photoUrl: this.campusEnCours.photoUrl || '',
      photoUrlMobile: this.campusEnCours.photoUrlMobile || '',
      photoAlt: this.campusEnCours.photoAlt || '',
      statut: this.campusEnCours.statut || 'BROUILLON',
      droitImageConfirme: Boolean(this.campusEnCours.droitImageConfirme),
      afficherLanding: this.campusEnCours.afficherLanding !== undefined ? Boolean(this.campusEnCours.afficherLanding) : true,
      ordre: Number(this.campusEnCours.ordre) || 0,
      actif: this.campusEnCours.actif !== undefined ? Boolean(this.campusEnCours.actif) : true,
    };

    if (this.campusEnCours.id) {
      this.landingService.updateCampus(this.campusEnCours.id, payload).subscribe({
        next: () => {
          this.toast.success('Espace campus mis à jour avec succès.');
          this.modalCampusVisible = false;
          this.rechargerCampus();
        },
        error: (err) => {
          const msg = err?.error?.message || 'Erreur lors de la mise à jour.';
          this.toast.error(msg);
        },
      });
    } else {
      this.landingService.createCampus(payload as any).subscribe({
        next: () => {
          this.toast.success('Espace campus créé avec succès.');
          this.modalCampusVisible = false;
          this.rechargerCampus();
        },
        error: (err) => {
          const msg = err?.error?.message || 'Erreur lors de la création.';
          this.toast.error(msg);
        },
      });
    }
  }

  supprimerCampus(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet espace campus ?')) return;
    this.landingService.deleteCampus(id).subscribe({
      next: () => {
        this.toast.success('Espace supprimé.');
        this.rechargerCampus();
      },
      error: () => this.toast.error('Erreur lors de la suppression.'),
    });
  }

  getNombreCampusPublies(): number {
    return (this.campusList || []).filter((c) => c.statut === 'PUBLIE').length;
  }

  isPremierCampus(c: LandingPageCampus): boolean {
    if (!this.campusList || this.campusList.length === 0) return true;
    return this.campusList[0]?.id === c.id;
  }

  isDernierCampus(c: LandingPageCampus): boolean {
    if (!this.campusList || this.campusList.length === 0) return true;
    return this.campusList[this.campusList.length - 1]?.id === c.id;
  }

  monterCampus(c: LandingPageCampus): void {
    const idx = this.campusList.findIndex((item) => item.id === c.id);
    if (idx <= 0) return;
    const prev = this.campusList[idx - 1];
    const prevOrdre = prev.ordre ?? idx - 1;
    const currentOrdre = c.ordre ?? idx;

    const newCurrentOrdre = prevOrdre;
    const newPrevOrdre = currentOrdre === prevOrdre ? prevOrdre + 1 : currentOrdre;

    this.landingService.updateCampus(c.id!, { ordre: newCurrentOrdre }).subscribe({
      next: () => {
        this.landingService.updateCampus(prev.id!, { ordre: newPrevOrdre }).subscribe({
          next: () => {
            this.toast.success(`Ordre modifié : « ${c.titre} » déplacé vers le haut.`);
            this.rechargerCampus();
          },
          error: () => this.rechargerCampus(),
        });
      },
      error: () => this.toast.error('Erreur lors du changement d’ordre.'),
    });
  }

  descendreCampus(c: LandingPageCampus): void {
    const idx = this.campusList.findIndex((item) => item.id === c.id);
    if (idx < 0 || idx >= this.campusList.length - 1) return;
    const next = this.campusList[idx + 1];
    const nextOrdre = next.ordre ?? idx + 1;
    const currentOrdre = c.ordre ?? idx;

    const newCurrentOrdre = nextOrdre;
    const newNextOrdre = currentOrdre === nextOrdre ? nextOrdre - 1 : currentOrdre;

    this.landingService.updateCampus(c.id!, { ordre: newCurrentOrdre }).subscribe({
      next: () => {
        this.landingService.updateCampus(next.id!, { ordre: newNextOrdre }).subscribe({
          next: () => {
            this.toast.success(`Ordre modifié : « ${c.titre} » déplacé vers le bas.`);
            this.rechargerCampus();
          },
          error: () => this.rechargerCampus(),
        });
      },
      error: () => this.toast.error('Erreur lors du changement d’ordre.'),
    });
  }

  // --- GESTION DES PARTENAIRES ---
  rechargerPartenaires(): void {
    this.landingService.getPartenaires().subscribe({
      next: (list) => {
        this.partenairesList = list;
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des partenaires.'),
    });
  }

  ouvrirModalPartenaire(): void {
    this.partenaireEnCours = {
      nom: '',
      secteur: '',
      siteWeb: '',
      logoUrl: '',
      ordre: this.partenairesList.length + 1,
      actif: true,
    };
    this.modalPartenaireVisible = true;
  }

  editerPartenaire(p: LandingPagePartenaire): void {
    this.partenaireEnCours = { ...p };
    this.modalPartenaireVisible = true;
  }

  onPartenaireLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.landingService.uploadActualiteMedia(input.files[0]).subscribe({
        next: (res) => {
          this.partenaireEnCours.logoUrl = res.url;
          this.toast.success('Logo partenaire téléversé.');
          this.cdr.markForCheck();
        },
        error: () => this.toast.error('Erreur lors du téléversement du logo.'),
      });
    }
  }

  sauvegarderPartenaireModal(): void {
    if (!this.partenaireEnCours.nom) {
      this.toast.error('Veuillez renseigner le nom du partenaire.');
      return;
    }

    const payload: Partial<LandingPagePartenaire> = {
      nom: this.partenaireEnCours.nom,
      secteur: this.partenaireEnCours.secteur || '',
      siteWeb: this.partenaireEnCours.siteWeb || '',
      logoUrl: this.partenaireEnCours.logoUrl || '',
      ordre: Number(this.partenaireEnCours.ordre) || 0,
      actif: this.partenaireEnCours.actif !== undefined ? Boolean(this.partenaireEnCours.actif) : true,
    };

    if (this.partenaireEnCours.id) {
      this.landingService.updatePartenaire(this.partenaireEnCours.id, payload).subscribe({
        next: () => {
          this.toast.success('Partenaire mis à jour avec succès.');
          this.modalPartenaireVisible = false;
          this.rechargerPartenaires();
        },
        error: () => this.toast.error('Erreur lors de la mise à jour.'),
      });
    } else {
      this.landingService.createPartenaire(payload as any).subscribe({
        next: () => {
          this.toast.success('Partenaire ajouté avec succès.');
          this.modalPartenaireVisible = false;
          this.rechargerPartenaires();
        },
        error: () => this.toast.error('Erreur lors de la création.'),
      });
    }
  }

  supprimerPartenaire(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce partenaire ?')) return;
    this.landingService.deletePartenaire(id).subscribe({
      next: () => {
        this.toast.success('Partenaire supprimé.');
        this.rechargerPartenaires();
      },
      error: () => this.toast.error('Erreur lors de la suppression.'),
    });
  }

  // --- GESTION DES TÉMOIGNAGES ENRICHIS ---
  rechargerTemoignages(): void {
    this.landingService.getTemoignages().subscribe({
      next: (t) => {
        this.temoignagesList = t;
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des témoignages.'),
    });
  }

  ouvrirModalTemoignageEnrichi(): void {
    this.temoignageEnCours = {
      nom: '',
      role: '',
      entreprise: '',
      promotion: 'Promotion 2024',
      note: 5,
      citation: '',
      photoUrl: '',
      ordre: this.temoignagesList.length + 1,
      actif: true,
    };
    this.modalTemoignageVisible = true;
  }

  editerTemoignageEnrichi(tem: LandingPageTemoignage): void {
    this.temoignageEnCours = { ...tem };
    this.modalTemoignageVisible = true;
  }

  toggleTemoignageActif(t: LandingPageTemoignage): void {
    if (!t.id) return;
    const nouveauStatut = t.actif === false;
    this.landingService.updateTemoignage(t.id, { actif: nouveauStatut }).subscribe({
      next: () => {
        t.actif = nouveauStatut;
        this.toast.success(nouveauStatut ? 'Témoignage visible.' : 'Témoignage masqué.');
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du changement de statut.'),
    });
  }

  onTemoignagePhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.landingService.uploadActualiteMedia(input.files[0]).subscribe({
        next: (res) => {
          this.temoignageEnCours.photoUrl = res.url;
          this.toast.success('Photo du diplômé téléversée.');
          this.cdr.markForCheck();
        },
        error: () => this.toast.error('Erreur lors du téléversement de la photo.'),
      });
    }
  }

  sauvegarderTemoignageEnrichiModal(): void {
    if (!this.temoignageEnCours.nom || !this.temoignageEnCours.citation) {
      this.toast.error('Veuillez renseigner le nom et la citation.');
      return;
    }

    const payload: Partial<LandingPageTemoignage> = {
      nom: this.temoignageEnCours.nom,
      role: this.temoignageEnCours.role || '',
      entreprise: this.temoignageEnCours.entreprise || '',
      promotion: this.temoignageEnCours.promotion || '',
      note: Number(this.temoignageEnCours.note) || 5,
      citation: this.temoignageEnCours.citation,
      photoUrl: this.temoignageEnCours.photoUrl || '',
      ordre: Number(this.temoignageEnCours.ordre) || 0,
      actif: this.temoignageEnCours.actif !== undefined ? Boolean(this.temoignageEnCours.actif) : true,
    };

    if (this.temoignageEnCours.id) {
      this.landingService.updateTemoignage(this.temoignageEnCours.id, payload).subscribe({
        next: () => {
          this.toast.success('Témoignage mis à jour avec succès.');
          this.modalTemoignageVisible = false;
          this.rechargerTemoignages();
        },
        error: () => this.toast.error('Erreur lors de la mise à jour.'),
      });
    } else {
      this.landingService.createTemoignage(payload as any).subscribe({
        next: () => {
          this.toast.success('Témoignage ajouté avec succès.');
          this.modalTemoignageVisible = false;
          this.rechargerTemoignages();
        },
        error: () => this.toast.error('Erreur lors de l\'ajout.'),
      });
    }
  }

  supprimerTemoignage(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce témoignage ?')) return;
    this.landingService.deleteTemoignage(id).subscribe({
      next: () => {
        this.toast.success('Témoignage supprimé.');
        this.rechargerTemoignages();
      },
      error: () => this.toast.error('Erreur lors de la suppression.'),
    });
  }

  // --- GESTION DES ABONNÉS NEWSLETTER ---
  chargerNewsletterAbonnes(): void {
    this.landingService.getNewsletterAbonnes().subscribe({
      next: (list) => {
        this.newsletterAbonnesList = list;
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du chargement des abonnés newsletter.'),
    });
  }

  supprimerNewsletterAbonne(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir retirer cet abonné de la liste ?')) return;
    this.landingService.deleteNewsletterAbonne(id).subscribe({
      next: () => {
        this.toast.success('Abonné retiré de la liste.');
        this.chargerNewsletterAbonnes();
      },
      error: () => this.toast.error('Erreur lors de la suppression de l\'abonné.'),
    });
  }

  // --- GESTION DES SECTIONS MODULAIRES & FAQ ---
  ouvrirModalSection(): void {
    this.sectionEnCours = {
      typeSection: this.activeTab,
      titre: '',
      sousTitre: '',
      description: '',
      categorie: this.activeTab === 'faq' ? 'ADMISSIONS' : undefined,
      ordre: this.sectionsFiltrees.length + 1,
      couleur: '#1C75BC',
      icone: '',
      actif: true,
    };
    this.modalSectionVisible = true;
  }

  editerSection(sec: LandingPageSection): void {
    this.sectionEnCours = { ...sec };
    this.modalSectionVisible = true;
  }

  toggleSectionActif(sec: LandingPageSection): void {
    if (!sec.id) return;
    const nouveauStatut = !sec.actif;
    this.landingService.updateSection(sec.id, { actif: nouveauStatut }).subscribe({
      next: () => {
        sec.actif = nouveauStatut;
        this.toast.success(nouveauStatut ? 'Élément activé et visible.' : 'Élément masqué.');
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Erreur lors du changement de visibilité.'),
    });
  }

  sauvegarderSectionModal(): void {
    if (!this.sectionEnCours.titre) return;

    const payload: Partial<LandingPageSection> = {
      typeSection: this.sectionEnCours.typeSection || this.activeTab,
      titre: this.sectionEnCours.titre,
      sousTitre: this.sectionEnCours.sousTitre || '',
      description: this.sectionEnCours.description || '',
      categorie: this.sectionEnCours.categorie || '',
      ordre: Number(this.sectionEnCours.ordre) || 0,
      couleur: this.sectionEnCours.couleur || '#1C75BC',
      icone: this.sectionEnCours.icone || '',
      actif: this.sectionEnCours.actif !== undefined ? Boolean(this.sectionEnCours.actif) : true,
    };

    if (this.sectionEnCours.id) {
      this.landingService.updateSection(this.sectionEnCours.id, payload).subscribe({
        next: () => {
          this.toast.success('Élément mis à jour avec succès.');
          this.modalSectionVisible = false;
          this.rechargerSections();
        },
        error: () => this.toast.error('Erreur lors de la mise à jour.'),
      });
    } else {
      this.landingService.createSection(payload as any).subscribe({
        next: () => {
          this.toast.success('Nouvel élément ajouté avec succès.');
          this.modalSectionVisible = false;
          this.rechargerSections();
        },
        error: () => this.toast.error('Erreur lors de la création.'),
      });
    }
  }

  supprimerSection(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet élément ?')) return;
    this.landingService.deleteSection(id).subscribe({
      next: () => {
        this.toast.success('Élément supprimé.');
        this.rechargerSections();
      },
      error: () => this.toast.error('Erreur lors de la suppression.'),
    });
  }

  private rechargerSections(): void {
    this.landingService.getSections().subscribe({
      next: (sec) => {
        this.allSections = sec;
        this.cdr.markForCheck();
      },
    });
  }

  // --- GESTION DES ACTUALITÉS DU CENTRE VITALIS ---
  rechargerActualites(): void {
    this.landingService.getActualites().subscribe({
      next: (acts) => {
        this.actualitesList = acts;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.toast.error('Erreur lors du chargement des actualités.');
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  getCategorieLabel(cat?: string): string {
    switch ((cat || '').toUpperCase()) {
      case 'INNOVATION': return 'Innovation & Tech';
      case 'ADMISSIONS': return 'Admissions';
      case 'PARTENARIAT': return 'Partenariat';
      case 'PEDAGOGIE': return 'Pédagogie APC';
      case 'VIE_DU_CENTRE': return 'Vie du Centre';
      case 'COMMUNIQUE_OFFICIEL': return 'Communiqué';
      default: return cat || 'Actualité';
    }
  }

  getCategorieBadgeColor(cat?: string, fallback?: string): string {
    if (fallback && fallback.startsWith('#')) return fallback;
    switch ((cat || '').toUpperCase()) {
      case 'INNOVATION': return '#1C75BC';
      case 'ADMISSIONS': return '#F0791E';
      case 'PARTENARIAT': return '#276B44';
      case 'PEDAGOGIE': return '#124F80';
      case 'VIE_DU_CENTRE': return '#2AA9A0';
      case 'COMMUNIQUE_OFFICIEL': return '#ED1C24';
      default: return '#1C75BC';
    }
  }

  // Hero Photo Helpers
  declencherInputHeroImage(): void {
    const el = document.getElementById('heroImageFileInput') as HTMLInputElement;
    el?.click();
  }

  onHeroImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const fileName = file.name;
      this.uploadingHeroImage = true;
      this.toast.info('Traitement Sharp du Hero en cours (1920x1080 + mobile 768x1024)...');
      this.cdr.markForCheck();
      this.landingService.uploadHeroImage(file).subscribe({
        next: (res) => {
          this.settings.heroImage = res.heroImage;
          this.settings.heroImageMobile = res.heroImageMobile;
          // Règle 10 : à chaque changement d'image, le droit à l'image repasse à false
          this.settings.heroImageDroitConfirme = false;

          // Sauvegarde automatique en base de données
          this.landingService.updateSettings({
            heroImage: res.heroImage,
            heroImageMobile: res.heroImageMobile,
            heroImageDroitConfirme: false,
          }).subscribe({
            next: (saved) => {
              this.settings = { ...this.settings, ...saved };
              this.uploadingHeroImage = false;
              notifyLandingSettingsChanged();
              this.toast.success(`Photo du Hero « ${fileName} » optimisée et enregistrée !`);
              this.toast.info('Attention : cochez la case d\'attestation des droits à l\'image pour autoriser son affichage sur la vitrine publique.');
              this.cdr.markForCheck();
            },
            error: () => {
              this.uploadingHeroImage = false;
              this.toast.info('Photo téléversée mais non enregistrée automatiquement. Pensez à cliquer sur « Enregistrer tous les paramètres ».');
              this.cdr.markForCheck();
            },
          });
        },
        error: (err) => {
          this.uploadingHeroImage = false;
          const msg = err?.error?.message || 'Erreur lors du téléversement de la photo.';
          this.toast.error(msg);
          this.cdr.markForCheck();
        },
      });
    }
  }

  onHeroDroitImageChange(): void {
    const confirme = Boolean(this.settings.heroImageDroitConfirme);
    if (confirme && (!this.settings.heroImageAlt || !this.settings.heroImageAlt.trim())) {
      this.toast.error('Le texte alternatif (Alt) de l\'image est obligatoire avant de confirmer le droit à l\'image.');
      this.settings.heroImageDroitConfirme = false;
      this.cdr.markForCheck();
      return;
    }
    this.landingService.updateSettings({
      heroImageDroitConfirme: confirme,
      heroImageAlt: this.settings.heroImageAlt || '',
    }).subscribe({
      next: (saved) => {
        this.settings = { ...this.settings, ...saved };
        notifyLandingSettingsChanged();
        if (confirme) {
          this.toast.success('Droits à l\'image confirmés : l\'image du Hero est désormais visible en vitrine publique.');
        } else {
          this.toast.info('Droits retirés : l\'image du Hero est désormais masquée sur la vitrine publique.');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.toast.error('Erreur lors de la mise à jour des droits à l\'image.');
      },
    });
  }

  supprimerHeroImage(): void {
    this.settings.heroImage = '';
    this.landingService.updateSettings({ heroImage: '' }).subscribe({
      next: (saved) => {
        this.settings = { ...this.settings, ...saved };
        notifyLandingSettingsChanged();
        this.toast.info('Photo personnalisée réinitialisée et enregistrée. L\'image officielle par défaut sera affichée.');
        this.cdr.markForCheck();
      },
      error: () => {
        this.toast.info('Photo retirée localement. Cliquez sur Enregistrer en bas pour confirmer.');
        this.cdr.markForCheck();
      },
    });
  }

  sauvegarderHeroImageDirecte(): void {
    const url = (this.settings.heroImage || '').trim();
    this.sauvegardantHeroImageDirecte = true;
    this.cdr.markForCheck();
    this.landingService.updateSettings({ heroImage: url }).subscribe({
      next: (saved) => {
        this.settings = { ...this.settings, ...saved };
        this.sauvegardantHeroImageDirecte = false;
        notifyLandingSettingsChanged();
        this.toast.success('Photo du Hero enregistrée avec succès !');
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.sauvegardantHeroImageDirecte = false;
        const msg = err?.error?.message || 'Erreur lors de l\'enregistrement de la photo.';
        this.toast.error(msg);
        this.cdr.markForCheck();
      },
    });
  }

  // Video Poster & URL Helpers
  onVideoPosterSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.uploadingVideoPoster = true;
      this.landingService.uploadActualiteMedia(input.files[0]).subscribe({
        next: (res) => {
          this.uploadingVideoPoster = false;
          this.settings.videoPosterUrl = res.url;
          this.toast.success(`Miniature vidéo « ${input.files![0].name} » téléversée avec succès.`);
          this.cdr.markForCheck();
        },
        error: () => {
          this.uploadingVideoPoster = false;
          this.toast.error('Erreur lors du téléversement de la miniature.');
          this.cdr.markForCheck();
        },
      });
    }
  }

  // Video Presentation Upload (fichier local)
  onVideoPresentationSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      // Vérification côté client : max 200 Mo
      const maxSize = 200 * 1024 * 1024;
      if (file.size > maxSize) {
        this.toast.error(`Le fichier est trop volumineux (${(file.size / 1024 / 1024).toFixed(1)} Mo). Maximum autorisé : 200 Mo.`);
        input.value = '';
        return;
      }
      this.uploadingVideoPresentation = true;
      this.cdr.markForCheck();
      this.landingService.uploadActualiteMedia(file).subscribe({
        next: (res) => {
          this.uploadingVideoPresentation = false;
          this.settings.videoPresentationUrl = res.url;
          this.toast.success(`Vidéo « ${file.name} » téléversée avec succès. Elle sera lue en lecteur natif.`);
          input.value = '';
          this.cdr.markForCheck();
        },
        error: () => {
          this.uploadingVideoPresentation = false;
          this.toast.error('Erreur lors du téléversement de la vidéo. Vérifiez la taille et le format du fichier.');
          input.value = '';
          this.cdr.markForCheck();
        },
      });
    }
  }

  formatVideoUrlInput(): void {
    if (this.settings.videoPresentationUrl) {
      const url = this.settings.videoPresentationUrl.trim();
      const ytWatchMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
      if (ytWatchMatch && ytWatchMatch[1]) {
        this.settings.videoPresentationUrl = `https://www.youtube-nocookie.com/embed/${ytWatchMatch[1]}?rel=0`;
      }
    }
  }

  getHeroImagePreview(): string {
    const url = this.settings.heroImage;
    if (!url) {
      return 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80';
    }
    return this.getMediaUrl(url);
  }

  // Actualités Media Helpers
  declencherInputImage(): void {
    const el = document.getElementById('actualiteImgInput') as HTMLInputElement;
    el?.click();
  }

  supprimerImageActuelle(): void {
    this.actualiteEnCours.imageUrl = '';
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.uploadingImage = true;
      this.landingService.uploadActualiteMedia(input.files[0]).subscribe({
        next: (res) => {
          this.uploadingImage = false;
          this.actualiteEnCours.imageUrl = res.url;
          this.toast.success(`Photo « ${input.files![0].name} » importée avec succès.`);
          this.cdr.markForCheck();
        },
        error: () => {
          this.uploadingImage = false;
          this.toast.error('Erreur lors du téléversement de la photo.');
          this.cdr.markForCheck();
        },
      });
    }
  }

  getMediaUrl(url?: string): string {
    if (!url) return '';
    if (url.startsWith('/uploads/')) {
      const backendBase = environment.apiUrl.replace(/\/api\/?$/, '');
      return `${backendBase}${url}`;
    }
    return url;
  }

  onImageError(event: Event, fallback = 'https://images.unsplash.com/photo-1531482615713-2afd69097998?q=80&w=800&auto=format&fit=crop'): void {
    const target = event.target as HTMLImageElement;
    if (target && target.src !== fallback) {
      target.src = fallback;
    }
  }

  ouvrirModalActualite(): void {
    this.actualiteEnCours = {
      titre: '',
      chapeau: '',
      contenu: '',
      categorie: 'INNOVATION',
      imageUrl: '',
      videoUrl: '',
      badgeCouleur: '#1C75BC',
      datePublication: new Date(),
      auteur: 'Direction de la Communication',
      aLaUne: false,
      ordre: this.actualitesList.length + 1,
      actif: true,
    };
    this.modalActualiteVisible = true;
  }

  editerActualite(act: LandingPageActualite): void {
    this.actualiteEnCours = { ...act };
    this.modalActualiteVisible = true;
  }

  sauvegarderActualiteModal(): void {
    if (!this.actualiteEnCours.titre || !this.actualiteEnCours.chapeau) {
      this.toast.error('Veuillez renseigner le titre et le chapeau de l\'actualité.');
      return;
    }

    const payload: Partial<LandingPageActualite> = {
      titre: this.actualiteEnCours.titre,
      chapeau: this.actualiteEnCours.chapeau || '',
      contenu: this.actualiteEnCours.contenu || '',
      categorie: this.actualiteEnCours.categorie || 'VIE_DU_CENTRE',
      imageUrl: this.actualiteEnCours.imageUrl || '',
      videoUrl: this.actualiteEnCours.videoUrl || '',
      badgeCouleur: this.actualiteEnCours.badgeCouleur || '#1C75BC',
      auteur: this.actualiteEnCours.auteur || 'Direction Vitalis',
      aLaUne: this.actualiteEnCours.aLaUne !== undefined ? Boolean(this.actualiteEnCours.aLaUne) : false,
      ordre: Number(this.actualiteEnCours.ordre) || 0,
      actif: this.actualiteEnCours.actif !== undefined ? Boolean(this.actualiteEnCours.actif) : true,
    };

    if (this.actualiteEnCours.id) {
      this.landingService.updateActualite(this.actualiteEnCours.id, payload).subscribe({
        next: () => {
          this.toast.success('Actualité mise à jour avec succès.');
          this.modalActualiteVisible = false;
          this.rechargerActualites();
        },
        error: () => this.toast.error('Erreur lors de la mise à jour.'),
      });
    } else {
      this.landingService.createActualite(payload as any).subscribe({
        next: () => {
          this.toast.success('Actualité publiée avec succès.');
          this.modalActualiteVisible = false;
          this.rechargerActualites();
        },
        error: () => this.toast.error('Erreur lors de la création.'),
      });
    }
  }

  supprimerActualite(id: string): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette actualité ?')) return;
    this.landingService.deleteActualite(id).subscribe({
      next: () => {
        this.toast.success('Actualité supprimée.');
        this.rechargerActualites();
      },
      error: () => this.toast.error('Erreur lors de la suppression.'),
    });
  }

  toggleAlaUne(act: LandingPageActualite): void {
    this.landingService.updateActualite(act.id!, { aLaUne: !act.aLaUne }).subscribe({
      next: () => {
        this.toast.success(`Article ${!act.aLaUne ? 'mis à la une' : 'retiré de la une'}.`);
        this.rechargerActualites();
      },
      error: () => this.toast.error('Erreur lors de la mise à jour.'),
    });
  }

  toggleActifActualite(act: LandingPageActualite): void {
    this.landingService.updateActualite(act.id!, { actif: !act.actif }).subscribe({
      next: () => {
        this.toast.success(`Statut modifié : ${!act.actif ? 'Publié' : 'Masqué'}.`);
        this.rechargerActualites();
      },
      error: () => this.toast.error('Erreur lors de la mise à jour.'),
    });
  }

  // --- DEMANDES D'ORIENTATION ---
  openMessageModal(msg: ContactMessageItem): void {
    this.selectedMessage = msg;
  }

  closeMessageModal(): void {
    this.selectedMessage = null;
  }

  getInitials(name: string): string {
    if (!name) return '??';
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }

  copierTexte(texte: string, messageSucces = 'Copié dans le presse-papier'): void {
    if (!texte) return;
    navigator.clipboard.writeText(texte).then(
      () => this.toast.success(messageSucces),
      () => this.toast.info(`Texte : ${texte}`)
    );
  }

  countMessagesWithFiliere(): number {
    return this.contactMessages.filter((m) => !!m.filiere && m.filiere.trim().length > 0).length;
  }

  get filteredContactMessages(): ContactMessageItem[] {
    if (!this.searchMessages?.trim()) {
      return this.contactMessages;
    }
    const q = this.searchMessages.toLowerCase().trim();
    return this.contactMessages.filter((m) => {
      return (
        (m.nom && m.nom.toLowerCase().includes(q)) ||
        (m.telephone && m.telephone.toLowerCase().includes(q)) ||
        (m.filiere && m.filiere.toLowerCase().includes(q)) ||
        (m.message && m.message.toLowerCase().includes(q))
      );
    });
  }

  chargerMessages(): void {
    this.landingService.getContactMessages().subscribe({
      next: (msgs) => {
        this.contactMessages = msgs || [];
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Impossible de charger les demandes d\'orientation.'),
    });
  }

  supprimerMessage(id: string): void {
    if (!confirm('Voulez-vous marquer cette demande comme traitée / la supprimer ?')) return;
    this.landingService.deleteContactMessage(id).subscribe({
      next: () => {
        this.toast.success('Demande d\'orientation retirée.');
        this.chargerMessages();
      },
      error: () => this.toast.error('Erreur lors du traitement de la demande.'),
    });
  }
}
