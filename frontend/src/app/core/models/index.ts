export type UUID = string;

export interface Etablissement {
  id: string;
  nom: string;
  codeAntenne?: string;
  adresse?: string;
  pays?: string;
  statut?: 'ACTIF' | 'SUSPENDU' | 'FERME' | string;
  typeEtablissement?: string;
  parentEtablissementId?: string | null;
  parent?: { id: string; nom: string } | null;
  createdAt?: string;
  _count?: { utilisateurs: number; formations: number };
}

export interface Utilisateur {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  role: string;
  etablissementId: string;
  actif?: boolean;
  createdAt?: string;
  etablissement?: { nom: string };
}

export interface Formation {
  id: string;
  titre: string;
  code?: string;
  description?: string;
  duree?: string;
  categorie?: 'tech' | 'gestion' | 'technique' | string;
  debouches?: string;
  prerequis?: string;
  objectifs?: string;
  publieSurLanding?: boolean;
  aLaUne?: boolean;
  badgeTexte?: string;
  ordre?: number;
  actif?: boolean;
  fraisInscription?: number | null;
  etablissementId: string;
  formationReferentielId?: string | null;
  syllabusUrl?: string | null;
  syllabusNomFichier?: string | null;
  imageUrl?: string | null;
  createdAt?: string;
  modules?: Module[];
  etablissement?: { id?: string; nom: string; codeAntenne?: string; typeEtablissement?: string };
  formationReferentiel?: {
    id?: string;
    filiere?: { id: string; code: string; libelle: string; description?: string | null };
    niveau?: { id: string; code: string; libelle: string };
  };
  _count?: {
    modules?: number;
    inscriptions?: number;
    sessionsAdmission?: number;
  };
}

export interface CategorieFormation {
  id: string;
  code: string;
  libelle: string;
  description?: string | null;
  couleur?: string;
  icone?: string;
  ordre?: number;
  actif?: boolean;
  createdAt?: string;
}

export interface FiliereReferentiel {
  id: string;
  code: string;
  libelle: string;
  description?: string | null;
  ordre?: number;
  actif?: boolean;
  createdAt?: string;
  formationsReferentiel?: any[];
  _count?: {
    formationsReferentiel?: number;
    sessionsAdmission?: number;
  };
}


export interface Module {
  id: string;
  formationId?: string;
  titre: string;
  ordre: number;
  coefficient?: number;
  cours?: Cours[];
  evaluations?: Evaluation[];
  quiz?: any[];
  devoirs?: any[];
  _count?: { cours?: number; evaluations?: number; quiz?: number; devoirs?: number };
}

export interface Cours {
  id: string;
  titre: string;
  contenu?: string;
  fileUrl?: string;
  dureeMinutes?: number | null;
  moduleId?: string;
  complete?: boolean;
  module?: { formation?: Formation };
}

export interface Evaluation {
  id: string;
  titre: string;
  noteMaximale?: number;
  moduleId?: string;
  notes?: Note[];
}

export interface Note {
  id: string;
  valeur: number;
  utilisateurId: string;
  evaluationId: string;
}

export interface Certificat {
  id: string;
  numeroSerie: string;
  urlPdfS3: string;
  moyenneGenerale: number;
  dateEmission: string;
  formation?: { titre: string };
}

export interface Seance {
  id: string;
  titreActivite: string;
  typeSession: string;
  dateHeureDebut: string;
  dateHeureFin: string;
  salleOuLien?: string;
  moduleId: string;
  formateur?: { nom: string; prenom: string };
  module?: { formation?: { titre: string } };
  presences?: Presence[];
  _count?: { presences: number };
}

export interface Presence {
  seanceId: string;
  utilisateurId: string;
  statut: 'PRESENT' | 'ABSENT' | 'RETARD' | 'JUSTIFIE';
  remarqueJustification?: string;
  utilisateur?: { id: string; nom: string; prenom: string; email: string };
}

export interface KpiGlobal {
  etablissements: number;
  apprenants: number;
  formateurs: number;
  formations: number;
  certificatsEmis: number;
  seancesPlanifiees: number;
}

export interface KpiEtablissement {
  etablissementId: string;
  apprenants: number;
  formations: number;
  certificatsEmis: number;
  tauxAssiduite: number;
  tauxCompletion: number;
  moyenneGenerale: number;
}

export interface ProgressInfo {
  totalCours: number;
  totalObligatoire: number;
  completedObligatoire: number;
  completionRate: number;
}

export interface LandingPageSettings {
  id?: string;
  heroTitre: string;
  heroSousTitre: string;
  heroNumeroAgrement: string;
  heroImage?: string;
  heroImageMobile?: string;
  heroImageAlt?: string;
  heroImageDroitConfirme?: boolean;
  heroImageDroitDate?: string;
  heroImageDroitAuteur?: string;
  heroTutelleVisible?: boolean;
  heroTutelleVisibleMobile?: boolean;
  heroStatsVisible?: boolean;
  heroStatsVisibleMobile?: boolean;
  heroReassurancesVisible?: boolean;
  heroReassurancesVisibleMobile?: boolean;
  heroProfilsVisible?: boolean;
  heroProfilsVisibleMobile?: boolean;
  statsTauxSource?: string;
  campusEyebrow?: string;
  campusTitre?: string;
  campusSousTitre?: string;
  heroBadge1Texte?: string;
  heroBadge2Texte?: string;
  heroBadge3Texte?: string;
  heroCtaTexte?: string;
  heroCtaLien?: string;
  heroCtaSecondaireTexte?: string;
  heroCtaSecondaireLien?: string;
  heroReassurance1?: string;
  heroReassurance2?: string;
  heroReassurance3?: string;
  topbarTexte?: string;
  statsLaureats: number;
  statsTauxReussite: number;
  statsFilieres: number;
  statsTitresVerif: number;
  ctaTitre: string;
  ctaSousTitre: string;
  formationsSurMesureTitre?: string;
  formationsSurMesureDescription?: string;
  verifTitre?: string;
  verifSousTitre?: string;
  verifExempleNumero?: string;
  contactAdresse: string;
  contactEmail: string;
  contactHoraires: string;
  contactTelephone: string;
  contactWhatsapp?: string;
  whatsappMessage?: string;
  whatsappActif?: boolean;
  videoActif?: boolean;
  videoSousTitre?: string;
  videoTitre?: string;
  videoDescription?: string;
  videoBoutonPrincipal?: string;
  videoBoutonSecondaire?: string;
  videoBoutonSecondaireUrl?: string;
  videoPresentationUrl?: string;
  videoPosterUrl?: string;
  videoBadgeHaut?: string;
  videoBadgeBas?: string;
  videoTitreOverlay?: string;
  videoSousTitreOverlay?: string;
  videoLegende?: string;
  videoDuree?: string;
  socialLinkedin?: string;
  socialFacebook?: string;
  socialYoutube?: string;
  mapEmbedUrl?: string;
  liveActivityTexte?: string;
  footerDescription?: string;
  footerTutelleTexte?: string;
  footerCopyright?: string;
  footerBarreTexte?: string;
  updatedAt?: string;
}

export interface WhatsappWidget {
  actif: boolean;
  url: string;
  numero?: string | null;
}

export interface LandingPageSection {
  id?: string;
  typeSection: 'avantage' | 'pedagogie' | 'admission' | 'secteur' | 'faq' | string;
  titre: string;
  sousTitre?: string;
  description?: string;
  categorie?: string;
  ordre: number;
  couleur?: string;
  icone?: string;
  actif?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingPageTemoignage {
  id?: string;
  // Champs originaux (rétrocompatibilité)
  nom?: string;
  initiales?: string;
  role?: string;
  citation?: string;
  // Champs enrichis (touche humaine réelle)
  nomPrenom?: string;    // Prénom + Nom complet
  photo?: string;         // URL photo portrait réelle
  photoUrl?: string;
  fonction?: string;      // Poste actuel
  entreprise?: string;    // Employeur actuel
  texte?: string;         // Citation longue humanisée
  note?: number;          // Note sur 5
  promotion?: string;     // Ex: "Promotion 2024 — Dev Web"
  couleur?: string;
  ordre: number;
  actif?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingPageActualite {
  id?: string;
  titre: string;
  chapeau?: string;
  contenu?: string;
  categorie?: string;
  imageUrl?: string;
  videoUrl?: string;
  badgeCouleur?: string;
  datePublication?: string | Date;
  auteur?: string;
  aLaUne?: boolean;
  ordre: number;
  actif?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingPageFormateur {
  id?: string;
  nom: string;
  titre: string;
  specialite: string;
  experience: string;
  photoUrl?: string;
  photo?: string;
  linkedin?: string;
  ordre?: number;
  actif?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingPageCampus {
  id?: string;
  titre: string;
  description: string;
  photoUrl?: string;
  photoUrlMobile?: string;
  photoAlt?: string;
  droitImageConfirme?: boolean;
  droitImageDate?: string;
  droitImageAuteur?: string;
  afficherMobile?: boolean;
  afficherLanding?: boolean;
  statut?: string;
  photo?: string;
  badge?: string;
  equipements: string;
  ordre?: number;
  actif?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingPagePartenaire {
  id?: string;
  nom: string;
  logoUrl?: string;
  logo?: string;
  secteur?: string;
  siteWeb?: string;
  ordre?: number;
  actif?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingNewsletterAbonne {
  id: string;
  email: string;
  actif: boolean;
  createdAt: string;
}

export interface PublicLandingData {
  settings: LandingPageSettings;
  sections: {
    avantages: LandingPageSection[];
    pedagogie: LandingPageSection[];
    admission: LandingPageSection[];
    secteurs: LandingPageSection[];
    faq: LandingPageSection[];
  };
  temoignages?: LandingPageTemoignage[];
  actualites?: LandingPageActualite[];
  formateurs?: LandingPageFormateur[];
  campus?: LandingPageCampus[];
  partenaires?: LandingPagePartenaire[];
  categories?: CategorieFormation[];
  sessionAnnee?: string;
  formationsTotal?: number;
  formations: Array<{
    id: string;
    titre: string;
    code?: string | null;
    description?: string | null;
    objectifs?: string | null;
    duree?: string | null;
    debouches?: string | null;
    prerequis?: string | null;
    badgeTexte?: string | null;
    aLaUne?: boolean;
    fraisInscription?: number | string | null;
    modules?: Array<{ id: string; titre: string }>;
    modulesCount: number;
    categorie?: string | null;
    categorieOfficielle?: string | null;
    filiereNom?: string | null;
    niveauNom?: string | null;
    imageUrl?: string | null;
  }>;
}

export interface ContactMessageItem {
  id: string;
  nom: string;
  telephone: string;
  filiere?: string | null;
  message?: string | null;
  createdAt: string;
}

export interface FiliereInscriptionItem {
  id: string;
  apprenantId: string;
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  statut: string;
  dateDebut: string | Date;
}

export interface FiliereFormateurItem {
  id: string;
  nom: string;
  prenom: string;
  email: string;
}

export interface FiliereSuiviItem {
  id: string;
  titre: string;
  description: string | null;
  createdAt: string | Date | null;
  etablissementId: string;
  etablissement: {
    id: string;
    nom: string;
    codeAntenne: string;
    pays: string | null;
  };
  formationReferentiel?: {
    id: string;
    libelle: string;
    filiere?: { id: string; code: string; libelle: string; description?: string | null };
    niveau?: { id: string; code: string; libelle: string };
  } | null;
  statut: 'EN_PREPARATION' | 'OUVERTE' | 'EN_COURS' | 'CLOTUREE';
  effectifApprenants: number;
  inscriptionsActivesCount: number;
  inscriptions: FiliereInscriptionItem[];
  formateurs: FiliereFormateurItem[];
  modulesCount: number;
  coursCount: number;
  avancementMoyen: number;
  evaluationsCount: number;
  moyenneGenerale: number;
  certificatsCount: number;
}

export interface FiliereApprenantDetailItem {
  inscriptionId: string;
  apprenantId: string;
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  statut: string;
  dateDebut: string | Date;
  coursCompletes: number;
  totalCours: number;
  progressionPct: number;
  moyenne: number;
  certificatEmis: boolean;
  certificatNumero: string | null;
}

export interface FiliereSuiviDetail extends FiliereSuiviItem {
  modules: any[];
  certificats: any[];
  apprenantsDetails: FiliereApprenantDetailItem[];
}


