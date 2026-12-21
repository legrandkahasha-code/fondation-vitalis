import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { UtilisateursService } from '../../../core/services/utilisateurs.service';
import { EtablissementsService } from '../../../core/services/etablissements.service';
import { ToastService } from '../../../core/services/toast.service';
import { NotificationsService, NotificationPayload } from '../../../core/services/notifications.service';
import { MainLayoutComponent } from '../../../shared/layout/main-layout.component';
import { Utilisateur, Etablissement } from '../../../core/models';

type SousModuleType = 'ADMINISTRATIF' | 'TECHNIQUE' | 'APPRENANTS' | 'SECURITE';

@Component({
  selector: 'app-utilisateurs',
  standalone: true,
  imports: [CommonModule, FormsModule, MainLayoutComponent],
  templateUrl: './utilisateurs.component.html',
})
export class UtilisateursComponent implements OnInit, OnDestroy {
  utilisateurs: Utilisateur[] = [];
  etablissements: Etablissement[] = [];
  loading = false;
  refreshing = false;
  submitting = false;
  submittingEdition = false;
  submittingReset = false;
  actionEnCours: string | null = null;
  
  // Navigation sous-modules
  ongletActif: SousModuleType = 'ADMINISTRATIF';

  // Filtres
  recherche = '';
  filtreEtablissement = '';
  filtreStatut = '';

  // Dossier sélectionné
  dossierSelectionne: any | null = null;

  // Modal Enrôlement
  modalOuvert = false;
  formulaire = {
    nom: '',
    prenom: '',
    email: '',
    password: '',
    role: 'PERSONNEL_ADMINISTRATIF',
    etablissementId: '',
  };

  // Modal Édition
  modalEditionOuvert = false;
  editingUser: Utilisateur | null = null;
  formulaireEdition = {
    nom: '',
    prenom: '',
    role: 'PERSONNEL_ADMINISTRATIF',
    etablissementId: '',
  };

  // Modal Reset Password
  modalResetPasswordOuvert = false;
  userToReset: Utilisateur | null = null;
  nouveauMotDePasse = '';
  motDePasseReinitialiseResult = '';

  // ─── Dossier Documents ────────────────────────────────────────────────────────
  documentsDossier: any[] = [];
  loadingDocuments = false;
  modalAjoutDocumentOuvert = false;
  ajoutDocumentFichier: File | null = null;
  ajoutDocumentTitre = '';
  ajoutDocumentType = 'CONTRAT';
  ajoutDocumentCommentaire = '';
  submittingDocument = false;

  // ─── Demandes de Régularisation ───────────────────────────────────────────────
  regularisations: any[] = [];
  loadingRegularisations = false;
  modalRegularisationOuvert = false;
  demandeRegularisation = {
    motif: '',
    description: '',
    piecesDemandees: [] as string[],
    dateLimite: '',
  };
  nouvellePiece = '';
  submittingRegularisation = false;
  modalDecisionRegularisationOuvert = false;
  demandeSelectionnee: any | null = null;
  decisionRegularisation = { statut: 'REGULARISE', commentaire: '' };
  submittingDecision = false;
  ongletDossier: 'IDENTITE' | 'SECURITE' | 'DOCUMENTS' | 'REGULARISATIONS' = 'IDENTITE';

  private streamUsersSub?: Subscription;
  private streamEtabsSub?: Subscription;
  private sseSub?: Subscription;

  constructor(
    private service: UtilisateursService,
    private etablissementsService: EtablissementsService,
    private toast: ToastService,
    private notifications: NotificationsService
  ) {}

  ngOnInit() {
    const cachedUsers = this.service.getCached();
    if (cachedUsers && cachedUsers.length > 0) {
      this.utilisateurs = [...cachedUsers];
      this.loading = false;
    } else {
      this.loading = true;
    }

    const cachedEtabs = this.etablissementsService.getCached();
    if (cachedEtabs && cachedEtabs.length > 0) {
      this.etablissements = [...cachedEtabs];
      if (!this.formulaire.etablissementId) {
        this.formulaire.etablissementId = cachedEtabs[0].id;
      }
    }

    // Flux réactifs continus (0ms)
    this.streamUsersSub = this.service.utilisateurs$.subscribe((list) => {
      if (list) {
        this.utilisateurs = list;
        this.loading = false;
        this.refreshing = false;
      }
    });

    this.streamEtabsSub = this.etablissementsService.etablissements$.subscribe((list) => {
      if (list && list.length > 0) {
        this.etablissements = list;
        if (!this.formulaire.etablissementId) {
          this.formulaire.etablissementId = list[0].id;
        }
      }
    });

    // Écoute temps réel SSE pour synchronisation instantanée des dossiers et utilisateurs
    this.sseSub = this.notifications.messages().subscribe({
      next: (msg: NotificationPayload) => {
        if (!msg || typeof msg !== 'object') return;

        // 1. Événements Dossiers & Documents
        if (
          msg.type === 'DOSSIER_DOCUMENT_AJOUTE' ||
          msg.type === 'DOSSIER_DOCUMENT_SUPPRIME' ||
          msg.type === 'DOCUMENT_REGULARISATION_SOUMIS'
        ) {
          const targetId = msg.recipientUserId || msg.data?.['userId'];
          if (this.dossierSelectionne && targetId && this.dossierSelectionne.id === targetId) {
            this.chargerDocuments(targetId);
            this.service.getDossier(targetId).subscribe({
              next: (d) => { this.dossierSelectionne = d; }
            });
            this.toast.info(`⚡ Dossier mis à jour en direct : ${msg.message || msg.title}`);
          }
        }

        // 2. Événements de Régularisation
        if (
          msg.type === 'DEMANDE_REGULARISATION' ||
          msg.type === 'REGULARISATION_DECISION' ||
          msg.type === 'DOCUMENT_REGULARISATION_SOUMIS'
        ) {
          const targetId = msg.recipientUserId || msg.data?.['userId'];
          if (this.dossierSelectionne && targetId && this.dossierSelectionne.id === targetId) {
            this.chargerRegularisations(targetId);
            if (msg.type === 'DOCUMENT_REGULARISATION_SOUMIS') {
              this.toast.info(`📥 Nouvelle pièce justificative transmise par l'utilisateur.`);
            }
          }
        }

        // 3. Cycle de vie utilisateur (enrôlement, rôles, activation, etc.)
        if (
          msg.type === 'UTILISATEUR_UPDATE' ||
          msg.type === 'UTILISATEUR_ENROLE' ||
          msg.type === 'auth'
        ) {
          this.service.getAll(true).subscribe();
          if (msg.type === 'UTILISATEUR_ENROLE') {
            this.toast.info(`👤 ${msg.message || 'Nouvel utilisateur enrôlé.'}`);
          }
        }
      },
    });

    this.chargerDonnees(false);
    this.chargerEtablissements();
  }

  ngOnDestroy() {
    this.streamUsersSub?.unsubscribe();
    this.streamEtabsSub?.unsubscribe();
    this.sseSub?.unsubscribe();
  }

  chargerDonnees(forceRefresh = false) {
    if (this.utilisateurs.length === 0) {
      this.loading = true;
    } else {
      this.refreshing = true;
    }

    this.service.getAll(forceRefresh).subscribe({
      next: (d) => {
        this.utilisateurs = d;
        this.loading = false;
        this.refreshing = false;
      },
      error: () => {
        if (this.utilisateurs.length === 0) {
          this.toast.error('Erreur lors du chargement des utilisateurs');
        }
        this.loading = false;
        this.refreshing = false;
      },
    });
  }

  chargerEtablissements() {
    this.etablissementsService.getAll().subscribe({
      next: (etabs) => {
        this.etablissements = etabs;
        if (etabs.length > 0 && !this.formulaire.etablissementId) {
          this.formulaire.etablissementId = etabs[0].id;
        }
      },
    });
  }

  changerSousModule(onglet: SousModuleType) {
    this.ongletActif = onglet;
    this.recherche = '';
    this.filtreStatut = '';
  }

  getTitreSousModule(): string {
    switch (this.ongletActif) {
      case 'ADMINISTRATIF': return 'Personnel Administratif & Direction';
      case 'TECHNIQUE': return 'Personnel Technique & Formateurs';
      case 'APPRENANTS': return 'Apprenants & Stagiaires';
      case 'SECURITE': return 'Gouvernance & Droits d’Accès (RBAC)';
    }
  }

  getLabelEnrolement(): string {
    switch (this.ongletActif) {
      case 'ADMINISTRATIF': return 'Enrôler un Administratif';
      case 'TECHNIQUE': return 'Enrôler un Formateur';
      case 'APPRENANTS': return 'Inscrire un Apprenant';
      default: return 'Enrôler un Utilisateur';
    }
  }

  getTitreEnrolementModal(): string {
    switch (this.ongletActif) {
      case 'ADMINISTRATIF': return 'Enrôlement d’un Cadre ou Agent Administratif';
      case 'TECHNIQUE': return 'Enrôlement d’un Formateur / Encadreur';
      case 'APPRENANTS': return 'Enrôlement d’un Apprenant';
      default: return 'Enrôlement d’un Nouvel Utilisateur';
    }
  }

  // Filtrage intelligent par sous-module
  get utilisateursFiltres(): Utilisateur[] {
    return this.utilisateurs.filter((u) => {
      // 1. Filtrage par Sous-Module
      if (this.ongletActif === 'ADMINISTRATIF') {
        const estAdmin = u.role === 'ADMIN_CENTRE' || u.role === 'ADMIN_ETABLISSEMENT' || u.role === 'PERSONNEL_ADMINISTRATIF';
        if (!estAdmin) return false;
      } else if (this.ongletActif === 'TECHNIQUE') {
        if (u.role !== 'FORMATEUR') return false;
      } else if (this.ongletActif === 'APPRENANTS') {
        if (u.role !== 'APPRENANT') return false;
      }

      // 2. Recherche textuelle
      if (this.recherche.trim()) {
        const query = this.recherche.toLowerCase().trim();
        const matchNom = u.nom?.toLowerCase().includes(query);
        const matchPrenom = u.prenom?.toLowerCase().includes(query);
        const matchEmail = u.email?.toLowerCase().includes(query);
        if (!matchNom && !matchPrenom && !matchEmail) return false;
      }

      // 3. Établissement
      if (this.filtreEtablissement && u.etablissementId !== this.filtreEtablissement) {
        return false;
      }

      // 4. Statut
      if (this.filtreStatut === 'actif' && u.actif === false) return false;
      if (this.filtreStatut === 'inactif' && u.actif !== false) return false;

      return true;
    });
  }

  // Calculs de compteurs
  countAdministratifs(): number {
    return this.utilisateurs.filter((u) => 
      u.role === 'ADMIN_CENTRE' || u.role === 'ADMIN_ETABLISSEMENT' || u.role === 'PERSONNEL_ADMINISTRATIF'
    ).length;
  }

  countTechniques(): number {
    return this.utilisateurs.filter((u) => u.role === 'FORMATEUR').length;
  }

  countTechniquesActifs(): number {
    return this.utilisateurs.filter((u) => u.role === 'FORMATEUR' && u.actif !== false).length;
  }

  countApprenants(): number {
    return this.utilisateurs.filter((u) => u.role === 'APPRENANT').length;
  }

  countApprenantsActifs(): number {
    return this.utilisateurs.filter((u) => u.role === 'APPRENANT' && u.actif !== false).length;
  }

  countTotalActifs(): number {
    return this.utilisateurs.filter((u) => u.actif !== false).length;
  }

  countRole(role: string): number {
    return this.utilisateurs.filter((u) => u.role === role).length;
  }

  countEtablissementsAvecFormateurs(): number {
    const etabs = new Set(this.utilisateurs.filter((u) => u.role === 'FORMATEUR' && u.etablissementId).map((u) => u.etablissementId));
    return etabs.size;
  }

  getTauxActivationApprenants(): number {
    const total = this.countApprenants();
    if (!total) return 100;
    return Math.round((this.countApprenantsActifs() / total) * 100);
  }

  getNomEtablissement(id?: string): string {
    if (!id) return 'Siège National Vitalis Center';
    const e = this.etablissements.find((item) => item.id === id);
    return e?.nom || 'Antenne Locale';
  }

  formatRole(role: string): string {
    const map: Record<string, string> = {
      ADMIN_CENTRE: 'Admin Central',
      ADMIN_ETABLISSEMENT: 'Directeur d’Antenne',
      FORMATEUR: 'Formateur / Technique',
      PERSONNEL_ADMINISTRATIF: 'Personnel Administratif',
      APPRENANT: 'Apprenant / Stagiaire',
    };
    return map[role] || role;
  }

  getBadgeRoleClass(role: string): string {
    switch (role) {
      case 'ADMIN_CENTRE':
        return 'bg-purple-100 text-purple-800 border border-purple-200';
      case 'ADMIN_ETABLISSEMENT':
        return 'bg-blue-100 text-blue-800 border border-blue-200';
      case 'FORMATEUR':
        return 'bg-amber-100 text-amber-800 border border-amber-200';
      case 'PERSONNEL_ADMINISTRATIF':
        return 'bg-cyan-100 text-cyan-800 border border-cyan-200';
      case 'APPRENANT':
      default:
        return 'bg-slate-100 text-slate-800 border border-slate-200';
    }
  }

  // Consultation du dossier individuel complet
  ouvrirDossier(u: Utilisateur) {
    this.service.getDossier(u.id).subscribe({
      next: (dossier) => {
        this.dossierSelectionne = dossier;
        this.ongletDossier = 'IDENTITE';
        this.chargerDocuments(dossier.id);
        this.chargerRegularisations(dossier.id);
      },
      error: () => {
        this.toast.error('Impossible de charger le dossier complet de cet utilisateur.');
      },
    });
  }

  fermerDossier() {
    this.dossierSelectionne = null;
  }

  // Déverrouillage compte ANSSI
  deverrouillerCompte(userId: string) {
    this.service.deverrouillerCompte(userId).subscribe({
      next: (res) => {
        this.toast.success(res.message);
        if (this.dossierSelectionne && this.dossierSelectionne.id === userId) {
          this.dossierSelectionne.securite.estVerrouille = false;
        }
      },
      error: () => {
        this.toast.error('Erreur lors du déverrouillage du compte.');
      },
    });
  }

  // Réinitialisation mot de passe
  ouvrirModalResetPassword(u: Utilisateur) {
    this.userToReset = u;
    this.nouveauMotDePasse = '';
    this.motDePasseReinitialiseResult = '';
    this.modalResetPasswordOuvert = true;
  }

  fermerModalResetPassword() {
    this.modalResetPasswordOuvert = false;
    this.userToReset = null;
    this.nouveauMotDePasse = '';
    this.motDePasseReinitialiseResult = '';
  }

  confirmerResetPassword() {
    if (!this.userToReset) return;
    this.submittingReset = true;
    this.service.reinitialiserAcces(this.userToReset.id, this.nouveauMotDePasse || undefined).subscribe({
      next: (res) => {
        this.toast.success('Mot de passe réinitialisé avec succès');
        this.motDePasseReinitialiseResult = res.motDePasseTemporaire || 'Vitalis2026!';
        this.submittingReset = false;
      },
      error: () => {
        this.toast.error('Erreur lors de la réinitialisation du mot de passe');
        this.submittingReset = false;
      },
    });
  }

  // Activation / Suspension de compte
  toggleActif(u: Utilisateur) {
    const nouvelEtat = u.actif === false;
    this.actionEnCours = u.id;
    this.service.setActif(u.id, nouvelEtat).subscribe({
      next: () => {
        u.actif = nouvelEtat;
        const idx = this.utilisateurs.findIndex((item) => item.id === u.id);
        if (idx !== -1) {
          this.utilisateurs[idx] = { ...this.utilisateurs[idx], actif: nouvelEtat };
          this.utilisateurs = [...this.utilisateurs];
        }
        if (this.dossierSelectionne && this.dossierSelectionne.id === u.id) {
          this.dossierSelectionne.actif = nouvelEtat;
        }
        this.actionEnCours = null;
        this.toast.success(`Compte ${nouvelEtat ? 'activé' : 'suspendu'} avec succès`);
      },
      error: () => {
        this.actionEnCours = null;
        this.toast.error('Erreur lors du changement de statut du compte');
      },
    });
  }

  // Modal Enrôlement
  ouvrirModalEnrolement() {
    let roleDefaut = 'PERSONNEL_ADMINISTRATIF';
    if (this.ongletActif === 'TECHNIQUE') roleDefaut = 'FORMATEUR';
    else if (this.ongletActif === 'APPRENANTS') roleDefaut = 'APPRENANT';

    this.formulaire = {
      nom: '',
      prenom: '',
      email: '',
      password: '',
      role: roleDefaut,
      etablissementId: this.etablissements.length > 0 ? this.etablissements[0].id : '',
    };
    this.modalOuvert = true;
  }

  fermerModalEnrolement() {
    this.modalOuvert = false;
  }

  soumettreEnrolement() {
    if (!this.formulaire.nom || !this.formulaire.prenom || !this.formulaire.email || !this.formulaire.password || !this.formulaire.etablissementId) {
      this.toast.error('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    if (this.formulaire.password.length < 12) {
      this.toast.error('Le mot de passe doit comporter au moins 12 caractères.');
      return;
    }

    this.submitting = true;
    this.service.enroler(this.formulaire).subscribe({
      next: (res: any) => {
        this.toast.success('Utilisateur enrôlé avec succès');
        const etab = this.etablissements.find((e) => e.id === this.formulaire.etablissementId);
        const newUser: Utilisateur = {
          id: (res && res.id) ? res.id : 'user-' + Date.now(),
          nom: this.formulaire.nom,
          prenom: this.formulaire.prenom,
          email: this.formulaire.email,
          role: this.formulaire.role as any,
          etablissementId: this.formulaire.etablissementId,
          etablissement: etab ? { id: etab.id, nom: etab.nom, codeAntenne: etab.codeAntenne } : undefined,
          actif: true,
          createdAt: new Date().toISOString(),
          ...(res || {}),
        };
        this.utilisateurs = [newUser, ...this.utilisateurs];
        this.fermerModalEnrolement();
        this.submitting = false;
      },
      error: (err) => {
        const message = err?.error?.message || "Erreur lors de l'enrôlement";
        this.toast.error(message);
        this.submitting = false;
      },
    });
  }

  // Modal Édition
  ouvrirModalEdition(u: Utilisateur) {
    this.editingUser = u;
    this.formulaireEdition = {
      nom: u.nom,
      prenom: u.prenom,
      role: u.role || 'PERSONNEL_ADMINISTRATIF',
      etablissementId: u.etablissementId || (this.etablissements.length > 0 ? this.etablissements[0].id : ''),
    };
    this.modalEditionOuvert = true;
  }

  fermerModalEdition() {
    this.modalEditionOuvert = false;
    this.editingUser = null;
  }

  soumettreModification() {
    if (!this.editingUser) return;
    if (!this.formulaireEdition.nom.trim() || !this.formulaireEdition.prenom.trim() || !this.formulaireEdition.etablissementId) {
      this.toast.error('Veuillez renseigner le nom, prénom et établissement.');
      return;
    }

    this.submittingEdition = true;
    this.service.updateUser(this.editingUser.id, this.formulaireEdition).subscribe({
      next: (res: any) => {
        const etab = this.etablissements.find((e) => e.id === this.formulaireEdition.etablissementId);
        const idx = this.utilisateurs.findIndex((item) => item.id === this.editingUser!.id);
        if (idx !== -1) {
          this.utilisateurs[idx] = {
            ...this.utilisateurs[idx],
            nom: this.formulaireEdition.nom,
            prenom: this.formulaireEdition.prenom,
            role: this.formulaireEdition.role as any,
            etablissementId: this.formulaireEdition.etablissementId,
            etablissement: etab ? { id: etab.id, nom: etab.nom, codeAntenne: etab.codeAntenne } : this.utilisateurs[idx].etablissement,
            ...(res || {}),
          };
          this.utilisateurs = [...this.utilisateurs];
        }
        if (this.dossierSelectionne && this.dossierSelectionne.id === this.editingUser!.id) {
          this.dossierSelectionne.nom = this.formulaireEdition.nom;
          this.dossierSelectionne.prenom = this.formulaireEdition.prenom;
          this.dossierSelectionne.role = this.formulaireEdition.role;
          this.dossierSelectionne.etablissement = etab ? { id: etab.id, nom: etab.nom } : undefined;
        }
        this.toast.success('Habilitations et informations mises à jour avec succès');
        this.fermerModalEdition();
        this.submittingEdition = false;
      },
      error: (err) => {
        const msg = err?.error?.message || "Erreur lors de la mise à jour";
        this.toast.error(msg);
        this.submittingEdition = false;
      },
    });
  }

  // ─── Documents Dossier ────────────────────────────────────────────────────────

  changerOngletDossier(onglet: 'IDENTITE' | 'SECURITE' | 'DOCUMENTS' | 'REGULARISATIONS') {
    this.ongletDossier = onglet;
    if (onglet === 'DOCUMENTS' && this.dossierSelectionne) {
      this.chargerDocuments(this.dossierSelectionne.id);
    }
    if (onglet === 'REGULARISATIONS' && this.dossierSelectionne) {
      this.chargerRegularisations(this.dossierSelectionne.id);
    }
  }

  chargerDocuments(userId: string) {
    this.loadingDocuments = true;
    this.service.getDocuments(userId).subscribe({
      next: (docs) => { this.documentsDossier = docs; this.loadingDocuments = false; },
      error: () => { this.loadingDocuments = false; },
    });
  }

  chargerRegularisations(userId: string) {
    this.loadingRegularisations = true;
    this.service.getRegularisations(userId).subscribe({
      next: (regs) => { this.regularisations = regs; this.loadingRegularisations = false; },
      error: () => { this.loadingRegularisations = false; },
    });
  }

  ouvrirModalAjoutDocument() {
    this.ajoutDocumentTitre = '';
    this.ajoutDocumentType = 'CONTRAT';
    this.ajoutDocumentCommentaire = '';
    this.ajoutDocumentFichier = null;
    this.modalAjoutDocumentOuvert = true;
  }

  fermerModalAjoutDocument() { this.modalAjoutDocumentOuvert = false; }

  onFichierDocumentChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.ajoutDocumentFichier = input.files[0];
    }
  }

  soumettreAjoutDocument() {
    if (!this.dossierSelectionne || !this.ajoutDocumentFichier || !this.ajoutDocumentTitre.trim()) {
      this.toast.error('Veuillez remplir le titre et sélectionner un fichier.');
      return;
    }
    this.submittingDocument = true;
    this.service.ajouterDocument(
      this.dossierSelectionne.id,
      this.ajoutDocumentFichier,
      this.ajoutDocumentTitre.trim(),
      this.ajoutDocumentType,
      this.ajoutDocumentCommentaire || undefined,
    ).subscribe({
      next: (res) => {
        this.toast.success('Document ajouté avec succès au dossier');
        this.chargerDocuments(this.dossierSelectionne.id);
        this.fermerModalAjoutDocument();
        this.submittingDocument = false;
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Erreur lors de l\'ajout du document');
        this.submittingDocument = false;
      },
    });
  }

  supprimerDocument(docId: string) {
    if (!this.dossierSelectionne) return;
    if (!confirm('Confirmer la suppression de ce document ?')) return;
    this.service.supprimerDocument(this.dossierSelectionne.id, docId).subscribe({
      next: () => {
        this.toast.success('Document supprimé');
        this.chargerDocuments(this.dossierSelectionne.id);
      },
      error: () => this.toast.error('Erreur lors de la suppression'),
    });
  }

  // ─── Demandes de Régularisation ───────────────────────────────────────────────

  ouvrirModalRegularisation() {
    this.demandeRegularisation = { motif: '', description: '', piecesDemandees: [], dateLimite: '' };
    this.nouvellePiece = '';
    this.modalRegularisationOuvert = true;
  }

  fermerModalRegularisation() { this.modalRegularisationOuvert = false; }

  ajouterPieceDemandee() {
    if (this.nouvellePiece.trim()) {
      this.demandeRegularisation.piecesDemandees.push(this.nouvellePiece.trim());
      this.nouvellePiece = '';
    }
  }

  retirerPieceDemandee(index: number) {
    this.demandeRegularisation.piecesDemandees.splice(index, 1);
  }

  soumettreDemandeRegularisation() {
    if (!this.dossierSelectionne) return;
    const { motif, description, dateLimite } = this.demandeRegularisation;
    if (!motif.trim() || !description.trim() || !dateLimite) {
      this.toast.error('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    this.submittingRegularisation = true;
    this.service.creerDemandeRegularisation(this.dossierSelectionne.id, {
      motif: motif.trim(),
      description: description.trim(),
      piecesDemandees: this.demandeRegularisation.piecesDemandees,
      dateLimite,
    }).subscribe({
      next: () => {
        this.toast.success('Demande de régularisation envoyée avec succès');
        this.chargerRegularisations(this.dossierSelectionne.id);
        this.fermerModalRegularisation();
        this.submittingRegularisation = false;
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Erreur lors de l\'envoi de la demande');
        this.submittingRegularisation = false;
      },
    });
  }

  ouvrirModalDecision(demande: any) {
    this.demandeSelectionnee = demande;
    this.decisionRegularisation = { statut: 'REGULARISE', commentaire: '' };
    this.modalDecisionRegularisationOuvert = true;
  }

  fermerModalDecision() {
    this.modalDecisionRegularisationOuvert = false;
    this.demandeSelectionnee = null;
  }

  soumettreDecision() {
    if (!this.demandeSelectionnee) return;
    this.submittingDecision = true;
    this.service.decisionRegularisation(this.demandeSelectionnee.id, {
      statut: this.decisionRegularisation.statut,
      commentaire: this.decisionRegularisation.commentaire || undefined,
    }).subscribe({
      next: () => {
        this.toast.success('Décision enregistrée avec succès');
        this.chargerRegularisations(this.dossierSelectionne.id);
        this.fermerModalDecision();
        this.submittingDecision = false;
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Erreur lors de l\'enregistrement de la décision');
        this.submittingDecision = false;
      },
    });
  }

  getStatutRegularisationClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'REGULARISE': return 'bg-green-100 text-green-800 border-green-200';
      case 'REJETE': return 'bg-red-100 text-red-800 border-red-200';
      case 'CLOTURE': return 'bg-gray-100 text-gray-700 border-gray-200';
      default: return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  }

  getStatutRegularisationLabel(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return '⏳ En attente';
      case 'REGULARISE': return '✅ Régularisé';
      case 'REJETE': return '❌ Rejeté';
      case 'CLOTURE': return '🔒 Clôturé';
      default: return statut;
    }
  }

  getConformiteBadge(userId: string): { label: string; class: string } {
    const regs = this.regularisations;
    const enAttente = regs.some(r => r.statut === 'EN_ATTENTE');
    const docs = this.documentsDossier;
    if (enAttente) {
      return { label: '⚠️ Régularisation demandée', class: 'bg-amber-100 text-amber-800 border-amber-300' };
    }
    if (docs.length === 0) {
      return { label: '📂 Dossier vide', class: 'bg-gray-100 text-gray-700 border-gray-300' };
    }
    return { label: '✅ Conforme', class: 'bg-green-100 text-green-800 border-green-300' };
  }
}

