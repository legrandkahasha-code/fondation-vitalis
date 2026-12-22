import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { createHash } from 'crypto';
import { Observable } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  UpdateLandingSettingsDto,
  CreateLandingSectionDto,
  UpdateLandingSectionDto,
  CreateLandingTemoignageDto,
  UpdateLandingTemoignageDto,
  CreateLandingActualiteDto,
  UpdateLandingActualiteDto,
  CreateLandingFormateurDto,
  UpdateLandingFormateurDto,
  CreateLandingCampusDto,
  UpdateLandingCampusDto,
  CreateLandingPartenaireDto,
  UpdateLandingPartenaireDto,
  NewsletterSubscribeDto,
  ContactMessageDto,
} from './dto/landing.dto';
import { DEFAULT_WHATSAPP_MESSAGE, toWhatsappE164, buildWhatsappUrlLenient, isWhatsappEnabled } from '../../common/utils/whatsapp.util';
import { StorageService } from '../../common/services/storage.service';
import { PdfService } from '../../common/services/pdf.service';
import { buildDefaultLandingSettings, buildDefaultLandingSections } from './landing.seed';

interface CachedLandingEntry {
  data: any;
  etag: string;
  expiry: number;
}

@Injectable()
export class LandingService {
  private static cachedLandingData: CachedLandingEntry | null = null;
  private static readonly TTL_MS = 5 * 60 * 1000; // 5 minutes

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private storage: StorageService,
    private pdfService: PdfService,
  ) { }

  private get db(): any {
    return this.prisma;
  }

  public static invalidateCache() {
    LandingService.cachedLandingData = null;
  }

  public invalidateLandingCache() {
    LandingService.invalidateCache();
  }

  public getCachedLandingEtag(): string | null {
    return LandingService.cachedLandingData?.etag || null;
  }

  /** Flux public : les visiteurs reçoivent l'activation/désactivation sans recharger la page. */
  streamPublicUpdates(): Observable<MessageEvent> {
    return this.notificationsService.stream().pipe(
      filter(
        (payload) =>
          payload.type === 'LANDING_UPDATE' ||
          payload.type === 'FORMATION_UPDATE' ||
          payload.type === 'ACTUALITE_UPDATE' ||
          payload.type === 'HEARTBEAT',
      ),
      map((payload) => ({ data: payload }) as unknown as MessageEvent),
    );
  }

  /**
   * Retourne toutes les données de la landing page pour les visiteurs publics en 1 seul appel (< 1ms avec RAM Cache)
   */
  async getPublicLandingData() {
    if (LandingService.cachedLandingData && LandingService.cachedLandingData.expiry > Date.now()) {
      return LandingService.cachedLandingData.data;
    }

    // 1. Récupérer les paramètres publics avec projection explicite (select restreint)
    const publicSettingsSelect = {
      id: true,
      topbarTexte: true,
      heroTitre: true,
      heroSousTitre: true,
      heroNumeroAgrement: true,
      heroImage: true,
      heroImageMobile: true,
      heroImageAlt: true,
      heroImageDroitConfirme: true,
      heroBadge1Texte: true,
      heroBadge2Texte: true,
      heroBadge3Texte: true,
      liveActivityTexte: true,
      heroCtaTexte: true,
      heroCtaLien: true,
      heroCtaSecondaireTexte: true,
      heroCtaSecondaireLien: true,
      heroReassurance1: true,
      heroReassurance2: true,
      heroReassurance3: true,
      heroTutelleVisible: true,
      heroTutelleVisibleMobile: true,
      heroStatsVisible: true,
      heroStatsVisibleMobile: true,
      heroReassurancesVisible: true,
      heroReassurancesVisibleMobile: true,
      heroProfilsVisible: true,
      heroProfilsVisibleMobile: true,
      statsLaureats: true,
      statsTauxReussite: true,
      statsFilieres: true,
      statsTitresVerif: true,
      statsTauxSource: true,
      campusEyebrow: true,
      campusTitre: true,
      campusSousTitre: true,
      ctaTitre: true,
      ctaSousTitre: true,
      formationsSurMesureTitre: true,
      formationsSurMesureDescription: true,
      verifTitre: true,
      verifSousTitre: true,
      verifExempleNumero: true,
      contactAdresse: true,
      contactEmail: true,
      contactTelephone: true,
      contactHoraires: true,
      contactWhatsapp: true,
      whatsappMessage: true,
      whatsappActif: true,
      footerDescription: true,
      footerTutelleTexte: true,
      footerCopyright: true,
      footerBarreTexte: true,
      videoActif: true,
      videoSousTitre: true,
      videoTitre: true,
      videoDescription: true,
      videoBoutonPrincipal: true,
      videoBoutonSecondaire: true,
      videoBoutonSecondaireUrl: true,
      videoPresentationUrl: true,
      videoPosterUrl: true,
      videoBadgeHaut: true,
      videoBadgeBas: true,
      videoTitreOverlay: true,
      videoSousTitreOverlay: true,
      videoLegende: true,
      videoDuree: true,
      socialLinkedin: true,
      socialFacebook: true,
      socialYoutube: true,
      mapEmbedUrl: true,
      updatedAt: true,
    };

    let settings = await this.db.landingPageSettings.findFirst({
      select: publicSettingsSelect,
    });
    if (!settings) {
      await this.seedDefaultSettings();
      settings = await this.db.landingPageSettings.findFirst({
        select: publicSettingsSelect,
      });
    }
    if (settings) {
      if (settings.heroImageDroitConfirme !== true) {
        settings.heroImage = null;
        settings.heroImageMobile = null;
      }
    }

    // 2. Récupérer les sections actives classées par ordre
    let sections = await this.db.landingPageSection.findMany({
      where: { actif: true },
      orderBy: { ordre: 'asc' },
    });

    // 3. Si aucune section n'existe en base, initialiser les sections par défaut
    if (sections.length === 0) {
      const countSections = await this.db.landingPageSection.count();
      if (countSections === 0) {
        await this.seedDefaultSections();
        sections = await this.db.landingPageSection.findMany({
          where: { actif: true },
          orderBy: { ordre: 'asc' },
        });
      }
    }

    const allSections = sections;

    // Grouper les sections par type
    const avantages = allSections.filter((s: any) => s.typeSection === 'avantage');
    const pedagogie = allSections.filter((s: any) => s.typeSection === 'pedagogie');
    const admission = allSections.filter((s: any) => s.typeSection === 'admission');
    const secteurs = allSections.filter((s: any) => s.typeSection === 'secteur');
    const faq = allSections.filter((s: any) => s.typeSection === 'faq');

    // 4. Récupérer les actualités actives (aucun contenu fictif auto-injecté)
    const actualites = await this.db.landingPageActualite.findMany({
      where: { actif: true },
      orderBy: [{ aLaUne: 'desc' }, { ordre: 'asc' }, { datePublication: 'desc' }],
    });

    // 5. Récupérer les témoignages actifs (uniquement ceux validés par l'admin)
    const temoignages = await this.db.landingPageTemoignage.findMany({
      where: { actif: true },
      orderBy: { ordre: 'asc' },
    });

    // 6. Récupérer les formateurs actifs (uniquement ceux renseignés par l'admin)
    const formateurs = await this.db.landingPageFormateur.findMany({
      where: { actif: true },
      orderBy: { ordre: 'asc' },
    });

    // 7. Récupérer les Espaces Campus / Ateliers actifs et publiés (100% contrôlés par l'administrateur)
    const campus = await this.db.landingPageCampus.findMany({
      where: {
        actif: true,
        statut: 'PUBLIE',
        afficherLanding: true,
      },
      orderBy: { ordre: 'asc' },
      take: 4,
      select: {
        id: true,
        titre: true,
        description: true,
        photoUrl: true,
        photoUrlMobile: true,
        photoAlt: true,
        badge: true,
        equipements: true,
        ordre: true,
        afficherMobile: true,
      },
    });

    // 8. Récupérer les logos partenaires actifs (uniquement conventions réelles validées par l'admin)
    const partenaires = await this.db.landingPagePartenaire.findMany({
      where: { actif: true },
      orderBy: { ordre: 'asc' },
    });

    // 9. Récupérer les catégories de formations officielles actives
    const categories = await this.prisma.categorieFormation.findMany({
      where: { actif: true },
      orderBy: [{ ordre: 'asc' }, { libelle: 'asc' }],
    });

    // 10. Récupérer les formations publiées de la base de données avec filière et niveau
    const formationsDb = await this.prisma.formation.findMany({
      where: {
        actif: true,
        publieSurLanding: true,
      },
      include: {
        _count: {
          select: { modules: true },
        },
        formationReferentiel: {
          include: {
            filiere: true,
            niveau: true,
          },
        },
      },
      orderBy: [
        { aLaUne: 'desc' },
        { ordre: 'asc' },
        { createdAt: 'desc' },
      ],
      take: 50,
    });

    const result = {
      settings: {
        ...settings,
        whatsappActif: isWhatsappEnabled(settings?.whatsappActif),
      },
      sections: {
        avantages,
        pedagogie,
        admission,
        secteurs,
        faq,
      },
      temoignages,
      actualites,
      formateurs,
      campus,
      partenaires,
      categories,
      formations: formationsDb.map((f: any) => {
        const ref = f.formationReferentiel;
        const filiere = ref?.filiere;
        const niveau = ref?.niveau;

        // Catégorisation avec priorité à la catégorie explicite
        let categorieCode: string = f.categorie || 'tech';
        let filiereNom = filiere?.libelle || '';
        const fCode = (filiere?.code || '').toUpperCase();
        const fLib = filiereNom.toLowerCase();
        const titreLower = (f.titre || '').toLowerCase();

        if (!f.categorie) {
          if (
            fCode.includes('GEST') ||
            fCode.includes('MGT') ||
            fLib.includes('gestion') ||
            fLib.includes('management') ||
            fLib.includes('finance') ||
            titreLower.includes('gestion') ||
            titreLower.includes('marché') ||
            titreLower.includes('compta') ||
            titreLower.includes('management')
          ) {
            categorieCode = 'gestion';
          } else if (
            fCode.includes('TECH') ||
            fCode.includes('ELEC') ||
            fCode.includes('BTP') ||
            fLib.includes('technique') ||
            fLib.includes('électric') ||
            titreLower.includes('électric') ||
            titreLower.includes('btp') ||
            titreLower.includes('énergie') ||
            titreLower.includes('mécanique')
          ) {
            categorieCode = 'technique';
          }
        }

        const debouchesDefaut = categorieCode === 'gestion'
          ? 'Manager, Gestionnaire de projets, Auditeur, Responsable Administratif'
          : categorieCode === 'technique'
            ? 'Technicien Supérieur, Superviseur Technique, Installateur Spécialisé'
            : 'Développeur d\'Applications, Spécialiste Systèmes & Réseaux, Consultant IT';

        return {
          id: f.id,
          titre: f.titre,
          code: f.code,
          description: f.description || '',
          duree: f.duree || '40 Heures',
          debouches: f.debouches || debouchesDefaut,
          prerequis: f.prerequis || (niveau?.libelle ? `Niveau ${niveau.libelle} ou expérience équivalente` : 'Niveau secondaire ou test de positionnement'),
          badgeTexte: f.badgeTexte || (f.aLaUne ? 'Formation à la une' : 'Session ouverte'),
          aLaUne: Boolean(f.aLaUne),
          modulesCount: f._count?.modules || 0,
          filiereId: filiere?.id || null,
          filiereCode: filiere?.code || null,
          filiereNom: filiere?.libelle || null,
          niveauCode: niveau?.code || null,
          niveauNom: niveau?.libelle || null,
          categorieOfficielle: categorieCode,
          imageUrl: f.imageUrl || null,
          syllabusUrl: f.syllabusUrl || null,
          createdAt: f.createdAt,
        };
      }),
    };

    // Calculer le hash ETag pour validation HTTP conditionnelle
    const serialized = JSON.stringify(result);
    const etag = `"${createHash('md5').update(serialized).digest('hex')}"`;
    const payloadWithEtag = { ...result, _etag: etag };

    LandingService.cachedLandingData = {
      data: payloadWithEtag,
      etag,
      expiry: Date.now() + LandingService.TTL_MS,
    };

    return payloadWithEtag;
  }

  // --- CATALOGUE PUBLIC FORMATIONS ---
  async getPublicFilieres() {
    return this.prisma.filiere.findMany({
      where: { actif: true },
      select: {
        id: true,
        libelle: true,
        code: true,
        description: true,
      },
      orderBy: [{ ordre: 'asc' }, { libelle: 'asc' }],
    });
  }

  async getPublicNiveaux() {
    return this.prisma.niveau.findMany({
      where: { actif: true },
      select: {
        id: true,
        libelle: true,
        code: true,
      },
      orderBy: [{ ordre: 'asc' }, { libelle: 'asc' }],
    });
  }

  async getPublicFormationsCatalogue(params: {
    search?: string;
    filiereId?: string;
    niveauId?: string;
    etablissementId?: string;
    page?: number;
    take?: number;
  }) {
    const { search, filiereId, niveauId, etablissementId, page = 1, take = 20 } = params;
    const realTake = Math.min(Math.max(1, Number(take) || 20), 100);
    const realPage = Math.max(1, Number(page) || 1);
    const skip = (realPage - 1) * realTake;

    const where: any = {
      actif: true,
      publieSurLanding: true,
    };

    if (etablissementId) {
      where.etablissementId = etablissementId;
    }

    const andClauses: any[] = [];

    if (search) {
      andClauses.push({
        OR: [
          { titre: { contains: search, mode: 'insensitive' } },
          { code: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (filiereId) {
      const sessionsWithFiliere = await this.prisma.sessionAdmission.findMany({
        where: { filiereId },
        select: { formationId: true },
      });
      const sessionFormationIds = sessionsWithFiliere
        .map((s: any) => s.formationId)
        .filter((x: any) => typeof x === 'string');

      andClauses.push({
        OR: [
          { formationReferentiel: { filiereId } },
          { id: { in: sessionFormationIds } },
        ],
      });
    }

    if (niveauId) {
      const sessionsWithNiveau = await this.prisma.sessionAdmission.findMany({
        where: { niveauId },
        select: { formationId: true },
      });
      const sessionFormationIdsNiv = sessionsWithNiveau
        .map((s: any) => s.formationId)
        .filter((x: any) => typeof x === 'string');

      andClauses.push({
        OR: [
          { formationReferentiel: { niveauId } },
          { id: { in: sessionFormationIdsNiv } },
        ],
      });
    }

    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    const [items, total] = await Promise.all([
      this.prisma.formation.findMany({
        where,
        skip,
        take: realTake,
        orderBy: [
          { aLaUne: 'desc' },
          { ordre: 'asc' },
          { createdAt: 'desc' },
        ],
        include: {
          _count: { select: { modules: true } },
          formationReferentiel: {
            include: {
              filiere: true,
              niveau: true,
            },
          },
        },
      }),
      this.prisma.formation.count({ where }),
    ]);

    const formations = items.map((f: any) => {
      const ref = f.formationReferentiel;
      const filiere = ref?.filiere;
      const niveau = ref?.niveau;

      let categorieCode: string = f.categorie || 'tech';
      const fCode = (filiere?.code || '').toUpperCase();
      const fLib = (filiere?.libelle || '').toLowerCase();
      const titreLower = (f.titre || '').toLowerCase();

      if (!f.categorie) {
        if (
          fCode.includes('GEST') || fCode.includes('MGT') ||
          fLib.includes('gestion') || fLib.includes('management') || fLib.includes('finance') ||
          titreLower.includes('gestion') || titreLower.includes('marché') ||
          titreLower.includes('compta') || titreLower.includes('management')
        ) {
          categorieCode = 'gestion';
        } else if (
          fCode.includes('TECH') || fCode.includes('ELEC') || fCode.includes('BTP') ||
          fLib.includes('technique') || fLib.includes('électric') ||
          titreLower.includes('électric') || titreLower.includes('btp') ||
          titreLower.includes('énergie') || titreLower.includes('mécanique')
        ) {
          categorieCode = 'technique';
        }
      }

      return {
        id: f.id,
        titre: f.titre,
        code: f.code,
        description: f.description || '',
        duree: f.duree || '40 Heures',
        debouches: f.debouches || '',
        prerequis: f.prerequis || '',
        aLaUne: Boolean(f.aLaUne),
        modulesCount: f._count?.modules || 0,
        visibilite: f.visibilite || 'INSCRITS_SEULEMENT',
        filiereId: filiere?.id || null,
        filiereCode: filiere?.code || null,
        filiereNom: filiere?.libelle || null,
        niveauId: niveau?.id || null,
        niveauCode: niveau?.code || null,
        niveauNom: niveau?.libelle || null,
        categorieOfficielle: categorieCode,
        imageUrl: f.imageUrl || null,
        syllabusUrl: f.syllabusUrl || null,
        createdAt: f.createdAt,
      };
    });

    return {
      items: formations,
      total,
      page: realPage,
      take: realTake,
      pages: Math.ceil(total / realTake),
    };
  }

  // --- SETTINGS ---
  async getSettings() {
    let settings = await this.db.landingPageSettings.findFirst();
    if (!settings) {
      settings = await this.seedDefaultSettings();
    } else if (settings.heroCtaLien === '#formations' || !settings.heroCtaLien) {
      try {
        settings = await this.db.landingPageSettings.update({
          where: { id: settings.id },
          data: { heroCtaLien: '#formulaire-orientation' },
        });
      } catch {
        settings.heroCtaLien = '#formulaire-orientation';
      }
    }
    return settings;
  }

  /**
   * P3.1 — Calcul hybride des chiffres clés depuis les données réelles en base.
   * Retourne les compteurs réels que l'admin peut utiliser pour pré-remplir les stats du hero.
   */
  async getStatsReelles() {
    const [countCertificats, countFormationsActives, countFilieres] = await Promise.all([
      this.db.certificat.count(),
      this.db.formation.count({ where: { actif: true } }),
      this.db.filiere.count(),
    ]);

    return {
      laureats: countCertificats,
      formationsActives: countFormationsActives,
      filieres: countFilieres,
      titresVerifiables: 100, // 100% des certificats émis sont vérifiables par QR
      calculeLe: new Date().toISOString(),
    };
  }

  /**
   * Génération de la Brochure Officielle des Formations 2026 (Catalogue dynamique PDF)
   */
  async generateBrochurePdf(origin?: string): Promise<Buffer> {
    const [settings, formationsDb, categories] = await Promise.all([
      this.getSettings(),
      this.prisma.formation.findMany({
        where: {
          actif: true,
          publieSurLanding: true,
        },
        include: {
          _count: {
            select: { modules: true },
          },
          modules: {
            orderBy: [{ ordre: 'asc' }, { titre: 'asc' }],
          },
          formationReferentiel: {
            include: {
              filiere: true,
              niveau: true,
            },
          },
        },
        orderBy: [
          { aLaUne: 'desc' },
          { ordre: 'asc' },
          { createdAt: 'desc' },
        ],
      }),
      this.prisma.categorieFormation.findMany({
        where: { actif: true },
        orderBy: [{ ordre: 'asc' }, { libelle: 'asc' }],
      }),
    ]);

    const catMap = new Map<string, { libelle: string; couleur?: string }>();
    categories.forEach((c: any) => {
      catMap.set(c.code, { libelle: c.libelle, couleur: c.couleur });
    });

    const defaultColors: { [key: string]: string } = {
      tech: '#1C75BC',
      tic: '#1C75BC',
      gestion: '#F0791E',
      technique: '#276B44',
      'technique-electronique': '#D97706',
      sante: '#0D9488',
      btp: '#276B44',
      arts: '#E11D48',
    };

    const formations = formationsDb.map((f: any) => {
      const ref = f.formationReferentiel;
      const catCode = f.categorie || 'tech';
      const catObj = catMap.get(catCode);
      const catNom = catObj?.libelle || f.categorieNom || (catCode === 'tic' ? 'Technologies de l\'Information' : 'Formation Certifiante');
      const catCouleur = catObj?.couleur || defaultColors[catCode] || '#1C75BC';

      const modules = f.modules || ref?.modules || [];
      const dureeStr = f.duree || (ref?.dureeHeures ? `${ref.dureeHeures} heures` : '3 à 6 mois (120h)');
      const debouchesStr = f.debouches || ref?.debouches || 'Insertion professionnelle en entreprise & indépendance';

      return {
        id: f.id,
        code: f.code || ref?.code || undefined,
        titre: f.titre || ref?.titre,
        categorieNom: catNom,
        categorieCouleur: catCouleur,
        description: f.description || ref?.description || '',
        objectifs: f.objectifs || ref?.objectifs || '',
        duree: dureeStr,
        modulesCount: modules.length > 0 ? modules.length : (f.modulesCount || 4),
        debouches: debouchesStr,
        prochaineSession: f.prochaineSession || f.badgeTexte || 'Session 2026 · Inscriptions ouvertes',
        aLaUne: !!f.aLaUne,
        imageUrl: f.imageUrl || null,
        modulesDetails: modules.map((m: any) => ({
          titre: m.titre,
          dureeHeures: m.dureeHeures,
        })),
      };
    });

    // Pôles dynamiques issus des catégories réelles en base
    const poles = categories.length > 0
      ? categories.slice(0, 3).map((c: any) => ({
          code: (c.code || 'POLE').toUpperCase().slice(0, 6),
          couleur: c.couleur || defaultColors[c.code] || '#124F80',
          titre: `Pôle ${c.libelle}`,
          desc: c.description || 'Programmes pratiques animés par des experts sous agrément ministériel.',
        }))
      : [
          { code: 'TECH', couleur: '#124F80', titre: 'Pôle Technologies & Numérique', desc: 'Développement Web & Mobile, Réseaux Informatiques, Cybersécurité, Intelligence Artificielle & Cloud.' },
          { code: 'GEST', couleur: '#C8902A', titre: 'Pôle Gestion, Comptabilité & Management', desc: 'Comptabilité OHADA, Gestion Financière, Secrétariat de Direction, Ressources Humaines & Bureautique.' },
          { code: 'BTP', couleur: '#276B44', titre: 'Pôle Énergie, Électrotechnique & Métiers Urbains', desc: 'Énergie Solaire Photovoltaïque, Électricité Bâtiment & Industrielle, Coupe & Confection Professionnelle.' },
        ];

    // Détermination de l'URL publique de référence
    const publicSiteUrl = origin && !origin.includes('localhost') && !origin.includes('127.0.0.1') && !origin.includes('api.vitaliseup.org')
      ? origin.replace(/\/$/, '')
      : 'https://vitaliseup.org';

    const qrUrl = `${publicSiteUrl}/#formulaire-orientation`;

    return this.pdfService.generateBrochureCataloguePdf({
      anneeSession: '2026',
      agrementNumero: settings?.heroNumeroAgrement || 'N° CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026',
      topbarTexte: settings?.topbarTexte,
      contactAdresse: settings?.contactAdresse || 'Kinshasa / Gombe, Av. Kauka (Réf. Maïcha Park), RD Congo',
      contactEmail: settings?.contactEmail || 'vitaliseup@vitaliseup.org',
      contactTelephone: settings?.contactTelephone || '+243 843 010 337',
      contactWhatsapp: settings?.contactWhatsapp || '+243843010337',
      contactHoraires: settings?.contactHoraires || '07h30 – 16h30',
      qrOrientationUrl: qrUrl,
      siteUrl: publicSiteUrl,
      formationsSurMesureTitre: settings?.formationsSurMesureTitre,
      formationsSurMesureDesc: settings?.formationsSurMesureDescription,
      poles,
      formations,
      stats: {
        laureats: settings?.statsLaureats ?? 200,
        tauxReussite: settings?.statsTauxReussite ?? 100,
        filieres: settings?.statsFilieres ?? 15,
        titresVerif: settings?.statsTitresVerif ?? 100,
      },
    });
  }

  async getWhatsappWidget() {
    const settings = await this.getSettings();
    const actif = isWhatsappEnabled(settings?.whatsappActif);
    const url =
      buildWhatsappUrlLenient(settings?.contactWhatsapp, settings?.whatsappMessage) ||
      buildWhatsappUrlLenient(settings?.contactTelephone, settings?.whatsappMessage);
    return { actif, url: url || '', numero: settings?.contactWhatsapp || null };
  }

  async updateSettings(dto: UpdateLandingSettingsDto | any, user?: any) {
    const existing = await this.getSettings();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};

    if (cleanData.statsLaureats !== undefined) cleanData.statsLaureats = Number(cleanData.statsLaureats);
    if (cleanData.statsTauxReussite !== undefined) cleanData.statsTauxReussite = Number(cleanData.statsTauxReussite);
    if (cleanData.statsFilieres !== undefined) cleanData.statsFilieres = Number(cleanData.statsFilieres);
    if (cleanData.statsTitresVerif !== undefined) cleanData.statsTitresVerif = Number(cleanData.statsTitresVerif);
    if (cleanData.whatsappActif !== undefined) {
      cleanData.whatsappActif = cleanData.whatsappActif === true || cleanData.whatsappActif === 'true';
    }

    if (cleanData.videoActif !== undefined) {
      cleanData.videoActif = cleanData.videoActif === true || cleanData.videoActif === 'true';
    }

    // Sécurité et traçabilité de l'image Hero
    if (cleanData.heroImage !== undefined) {
      if (cleanData.heroImage) {
        if (!this.storage.isValidImageUrl(cleanData.heroImage, 'hero')) {
          throw new BadRequestException('L\'image Hero doit être téléversée via /uploads/hero/ ou le CDN Supabase.');
        }
        if (cleanData.heroImage.includes('..') || cleanData.heroImage.includes('\0')) {
          throw new BadRequestException('Chemin de fichier Hero non autorisé.');
        }
        const fileExists = await this.storage.validateUploadPath(cleanData.heroImage, '/uploads/hero/');
        if (!fileExists) {
          throw new BadRequestException('Le fichier image Hero spécifié est introuvable.');
        }
      }
      if (cleanData.heroImage !== existing?.heroImage) {
        if (existing?.heroImage) await this.storage.deleteLocalUpload(existing.heroImage);
        if (existing?.heroImageMobile) await this.storage.deleteLocalUpload(existing.heroImageMobile);
        cleanData.heroImageDroitConfirme = false;
        cleanData.heroImageDroitDate = null;
        cleanData.heroImageDroitAuteur = null;
      }
    }

    // Gestion rigoureuse du droit à l'image et du texte alternatif (P1.1)
    const droitVoulu = cleanData.heroImageDroitConfirme === true || cleanData.heroImageDroitConfirme === 'true';
    if (cleanData.heroImageDroitConfirme !== undefined && droitVoulu) {
      const alt = (cleanData.heroImageAlt !== undefined ? cleanData.heroImageAlt : existing?.heroImageAlt) || '';
      if (!String(alt).trim()) {
        throw new BadRequestException('Un texte alternatif (heroImageAlt) est obligatoire pour confirmer le droit à l\'image.');
      }
      if (!existing?.heroImageDroitConfirme) {
        cleanData.heroImageDroitDate = new Date();
        cleanData.heroImageDroitAuteur = user?.email || user?.id || 'admin';
      }
      cleanData.heroImageDroitConfirme = true;
    } else if (cleanData.heroImageDroitConfirme !== undefined && !droitVoulu) {
      cleanData.heroImageDroitConfirme = false;
      cleanData.heroImageDroitDate = null;
      cleanData.heroImageDroitAuteur = null;
    } else if (cleanData.heroImageAlt !== undefined && !String(cleanData.heroImageAlt).trim() && existing?.heroImageDroitConfirme) {
      // Révocation implicite de sécurité : l'alt est vidé alors que le droit était confirmé
      cleanData.heroImageDroitConfirme = false;
      cleanData.heroImageDroitDate = null;
      cleanData.heroImageDroitAuteur = null;
    }

    if (cleanData.videoPresentationUrl !== undefined) {
      const videoUrl = String(cleanData.videoPresentationUrl ?? '').trim();
      // Ne PAS convertir les vidéos locales téléversées — elles doivent rester en chemin natif
      if (videoUrl && !videoUrl.startsWith('/uploads/') && !videoUrl.includes('/vitalis-media/')) {
        cleanData.videoPresentationUrl = this.formatVideoEmbedUrl(videoUrl);
      } else {
        cleanData.videoPresentationUrl = videoUrl || null;
      }
    }

    if (cleanData.whatsappMessage !== undefined) {
      const message = String(cleanData.whatsappMessage ?? '').trim();
      cleanData.whatsappMessage = message || DEFAULT_WHATSAPP_MESSAGE;
    }

    if (cleanData.contactWhatsapp !== undefined) {
      const raw = String(cleanData.contactWhatsapp ?? '').trim();
      if (!raw) {
        cleanData.contactWhatsapp = null;
      } else {
        const e164 = toWhatsappE164(raw);
        if (!e164) {
          throw new BadRequestException(
            'Numéro WhatsApp invalide. Saisissez un numéro RDC au format international (ex. +243 843 010 337).',
          );
        }
        cleanData.contactWhatsapp = e164;
      }
    }

    const updated = await this.db.landingPageSettings.update({
      where: { id: existing.id },
      data: cleanData,
    });

    this.invalidateLandingCache();
    try {
      this.notificationsService.emit({
        type: 'LANDING_UPDATE',
        message: 'Paramètres de la page d\'accueil mis à jour',
        data: { whatsappActif: updated.whatsappActif },
      });
    } catch {
      /* le flux SSE n'est pas bloquant */
    }

    return updated;
  }

  // --- SECTIONS ---
  async getSections(typeSection?: string) {
    return this.db.landingPageSection.findMany({
      where: typeSection ? { typeSection } : undefined,
      orderBy: { ordre: 'asc' },
    });
  }

  async createSection(dto: CreateLandingSectionDto | any) {
    this.invalidateLandingCache();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};
    return this.db.landingPageSection.create({
      data: {
        typeSection: cleanData.typeSection,
        titre: cleanData.titre,
        sousTitre: cleanData.sousTitre || null,
        description: cleanData.description || null,
        categorie: cleanData.categorie || null,
        ordre: cleanData.ordre !== undefined ? Number(cleanData.ordre) : 0,
        couleur: cleanData.couleur || null,
        icone: cleanData.icone || null,
        actif: cleanData.actif !== undefined ? Boolean(cleanData.actif) : true,
      },
    });
  }

  async updateSection(id: string, dto: UpdateLandingSectionDto | any) {
    this.invalidateLandingCache();
    const section = await this.db.landingPageSection.findUnique({ where: { id } });
    if (!section) throw new NotFoundException('Section introuvable.');

    const { id: _, createdAt, updatedAt, ...cleanData } = dto || {};
    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);

    return this.db.landingPageSection.update({
      where: { id },
      data: cleanData,
    });
  }

  async deleteSection(id: string) {
    this.invalidateLandingCache();
    const section = await this.db.landingPageSection.findUnique({ where: { id } });
    if (!section) throw new NotFoundException('Section introuvable.');

    return this.db.landingPageSection.delete({ where: { id } });
  }

  // --- ACTUALITÉS & ÉVÉNEMENTS DU CENTRE VITALIS ---
  async getActualites() {
    return this.db.landingPageActualite.findMany({
      orderBy: [{ aLaUne: 'desc' }, { ordre: 'asc' }, { datePublication: 'desc' }],
    });
  }

  async createActualite(dto: CreateLandingActualiteDto | any) {
    this.invalidateLandingCache();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};
    const created = await this.db.landingPageActualite.create({
      data: {
        titre: cleanData.titre,
        chapeau: cleanData.chapeau || null,
        contenu: cleanData.contenu || null,
        categorie: cleanData.categorie || 'VIE_DU_CENTRE',
        imageUrl: cleanData.imageUrl || null,
        videoUrl: cleanData.videoUrl || null,
        badgeCouleur: cleanData.badgeCouleur || '#1C75BC',
        datePublication: cleanData.datePublication ? new Date(cleanData.datePublication) : new Date(),
        auteur: cleanData.auteur || 'Direction de la Communication',
        aLaUne: cleanData.aLaUne !== undefined ? Boolean(cleanData.aLaUne) : false,
        ordre: cleanData.ordre !== undefined ? Number(cleanData.ordre) : 0,
        actif: cleanData.actif !== undefined ? Boolean(cleanData.actif) : true,
      },
    });

    try {
      this.notificationsService.emit({
        type: 'ACTUALITE_UPDATE',
        message: `Nouvelle actualité publiée : ${created.titre}`,
        data: created,
      });
    } catch (e) { }

    return created;
  }

  async updateActualite(id: string, dto: UpdateLandingActualiteDto | any) {
    this.invalidateLandingCache();
    const actualite = await this.db.landingPageActualite.findUnique({ where: { id } });
    if (!actualite) throw new NotFoundException('Actualité introuvable.');

    const { id: _, createdAt, updatedAt, ...cleanData } = dto || {};
    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);
    if (cleanData.aLaUne !== undefined) cleanData.aLaUne = Boolean(cleanData.aLaUne);
    if (cleanData.datePublication) cleanData.datePublication = new Date(cleanData.datePublication);

    const updated = await this.db.landingPageActualite.update({
      where: { id },
      data: cleanData,
    });

    try {
      this.notificationsService.emit({
        type: 'ACTUALITE_UPDATE',
        message: `Actualité mise à jour : ${updated.titre}`,
        data: updated,
      });
    } catch (e) { }

    return updated;
  }

  async deleteActualite(id: string) {
    this.invalidateLandingCache();
    const actualite = await this.db.landingPageActualite.findUnique({ where: { id } });
    if (!actualite) throw new NotFoundException('Actualité introuvable.');

    const res = await this.db.landingPageActualite.delete({ where: { id } });

    try {
      this.notificationsService.emit({
        type: 'ACTUALITE_UPDATE',
        message: `Actualité supprimée : ${actualite.titre}`,
      });
    } catch (e) { }

    return res;
  }

  // --- TÉMOIGNAGES ---
  async getTemoignages() {
    return this.db.landingPageTemoignage.findMany({
      orderBy: { ordre: 'asc' },
    });
  }

  async createTemoignage(dto: CreateLandingTemoignageDto | any) {
    this.invalidateLandingCache();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};
    return this.db.landingPageTemoignage.create({
      data: {
        nom: cleanData.nom || cleanData.nomPrenom || 'Diplômé Vitalis',
        initiales: cleanData.initiales || '',
        role: cleanData.role || cleanData.fonction || 'Lauréat certifié',
        fonction: cleanData.fonction || cleanData.role || null,
        entreprise: cleanData.entreprise || null,
        photoUrl: cleanData.photoUrl || cleanData.photo || null,
        note: cleanData.note !== undefined ? Number(cleanData.note) : 5,
        promotion: cleanData.promotion || null,
        citation: cleanData.citation || cleanData.texte || '',
        couleur: cleanData.couleur || '#1C75BC',
        ordre: cleanData.ordre !== undefined ? Number(cleanData.ordre) : 0,
        actif: cleanData.actif !== undefined ? Boolean(cleanData.actif) : true,
      },
    });
  }

  async updateTemoignage(id: string, dto: UpdateLandingTemoignageDto | any) {
    this.invalidateLandingCache();
    const temoignage = await this.db.landingPageTemoignage.findUnique({ where: { id } });
    if (!temoignage) throw new NotFoundException('Témoignage introuvable.');

    const { id: _, createdAt, updatedAt, ...cleanData } = dto || {};
    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);
    if (cleanData.note !== undefined) cleanData.note = Number(cleanData.note);
    if (cleanData.photo && !cleanData.photoUrl) cleanData.photoUrl = cleanData.photo;
    if (cleanData.texte && !cleanData.citation) cleanData.citation = cleanData.texte;

    return this.db.landingPageTemoignage.update({
      where: { id },
      data: cleanData,
    });
  }

  async deleteTemoignage(id: string) {
    this.invalidateLandingCache();
    const temoignage = await this.db.landingPageTemoignage.findUnique({ where: { id } });
    if (!temoignage) throw new NotFoundException('Témoignage introuvable.');

    return this.db.landingPageTemoignage.delete({ where: { id } });
  }

  // --- FORMATEURS D'ÉLITE ---
  async getFormateurs() {
    return this.db.landingPageFormateur.findMany({
      orderBy: { ordre: 'asc' },
    });
  }

  async createFormateur(dto: CreateLandingFormateurDto | any) {
    this.invalidateLandingCache();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};
    return this.db.landingPageFormateur.create({
      data: {
        nom: cleanData.nom,
        titre: cleanData.titre,
        specialite: cleanData.specialite,
        experience: cleanData.experience,
        photoUrl: cleanData.photoUrl || cleanData.photo || null,
        linkedin: cleanData.linkedin || null,
        ordre: cleanData.ordre !== undefined ? Number(cleanData.ordre) : 0,
        actif: cleanData.actif !== undefined ? Boolean(cleanData.actif) : true,
      },
    });
  }

  async updateFormateur(id: string, dto: UpdateLandingFormateurDto | any) {
    this.invalidateLandingCache();
    const formateur = await this.db.landingPageFormateur.findUnique({ where: { id } });
    if (!formateur) throw new NotFoundException('Formateur introuvable.');

    const { id: _, createdAt, updatedAt, ...cleanData } = dto || {};
    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);
    if (cleanData.photo && !cleanData.photoUrl) cleanData.photoUrl = cleanData.photo;

    return this.db.landingPageFormateur.update({
      where: { id },
      data: cleanData,
    });
  }

  async deleteFormateur(id: string) {
    this.invalidateLandingCache();
    const formateur = await this.db.landingPageFormateur.findUnique({ where: { id } });
    if (!formateur) throw new NotFoundException('Formateur introuvable.');

    return this.db.landingPageFormateur.delete({ where: { id } });
  }

  // --- ESPACES CAMPUS & ATELIERS TECHNIQUES ---
  async getCampus() {
    return this.db.landingPageCampus.findMany({
      orderBy: { ordre: 'asc' },
    });
  }

  private validateNoXss(str?: string, fieldName = 'champ') {
    if (!str || typeof str !== 'string') return;
    if (/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi.test(str) || /<[^>]+(on\w+=|javascript:)/i.test(str) || str.includes('<script') || str.includes('</script>')) {
      throw new BadRequestException(`Le ${fieldName} contient des balises non autorisées (XSS détecté).`);
    }
  }

  async createCampus(dto: CreateLandingCampusDto | any, user?: any) {
    this.invalidateLandingCache();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};

    this.validateNoXss(cleanData.titre, 'titre');
    this.validateNoXss(cleanData.description, 'description');
    this.validateNoXss(cleanData.equipements, 'equipements');

    if (cleanData.photoUrl) {
      if (cleanData.photoUrl.includes('..') || cleanData.photoUrl.includes('\0')) {
        throw new BadRequestException('Chemin de photo invalide.');
      }
      if (/^https?:\/\//i.test(cleanData.photoUrl) && !this.storage.isSupabaseCdnUrl(cleanData.photoUrl, 'campus')) {
        throw new BadRequestException('Les URLs de photos externes sont interdites.');
      }
    }

    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);
    if (cleanData.afficherMobile !== undefined) cleanData.afficherMobile = Boolean(cleanData.afficherMobile);
    if (cleanData.afficherLanding !== undefined) cleanData.afficherLanding = Boolean(cleanData.afficherLanding);
    if (cleanData.droitImageConfirme !== undefined) cleanData.droitImageConfirme = Boolean(cleanData.droitImageConfirme);

    if (cleanData.droitImageConfirme) {
      cleanData.droitImageDate = new Date();
      cleanData.droitImageAuteur = user?.email || user?.id || 'admin';
    } else {
      cleanData.droitImageDate = null;
      cleanData.droitImageAuteur = null;
    }

    if (cleanData.statut === 'PUBLIE') {
      if (!cleanData.photoUrl || !this.storage.isValidImageUrl(cleanData.photoUrl, 'campus')) {
        throw new BadRequestException('La publication requiert une photo téléversée via /uploads/campus/ ou le CDN Supabase.');
      }
      if (!cleanData.photoUrlMobile || !this.storage.isValidImageUrl(cleanData.photoUrlMobile, 'campus')) {
        throw new BadRequestException('La version mobile de la photo est obligatoire pour la publication.');
      }
      const photoOk = await this.storage.validateUploadPath(cleanData.photoUrl, '/uploads/campus/');
      const photoMobileOk = await this.storage.validateUploadPath(cleanData.photoUrlMobile, '/uploads/campus/');
      if (!photoOk || !photoMobileOk) {
        throw new BadRequestException('Le fichier de photo spécifié est introuvable.');
      }
      if (!cleanData.photoAlt || typeof cleanData.photoAlt !== 'string' || cleanData.photoAlt.trim() === '' || cleanData.photoAlt.startsWith('[MIGRATION]')) {
        throw new BadRequestException('La publication requiert un texte alternatif (photoAlt) descriptif et non temporaire.');
      }
      if (!cleanData.droitImageConfirme) {
        throw new BadRequestException('La publication requiert la confirmation formelle du droit à l\'image.');
      }
    }

    return this.db.landingPageCampus.create({
      data: cleanData,
    });
  }

  async updateCampus(id: string, dto: UpdateLandingCampusDto | any, user?: any) {
    this.invalidateLandingCache();
    const campus = await this.db.landingPageCampus.findUnique({ where: { id } });
    if (!campus) throw new NotFoundException('Espace campus introuvable.');

    const { id: _, createdAt, updatedAt, ...cleanData } = dto || {};
    this.validateNoXss(cleanData.titre, 'titre');
    this.validateNoXss(cleanData.description, 'description');
    this.validateNoXss(cleanData.equipements, 'equipements');

    if (cleanData.photoUrl) {
      if (cleanData.photoUrl.includes('..') || cleanData.photoUrl.includes('\0')) {
        throw new BadRequestException('Chemin de photo invalide.');
      }
      if (/^https?:\/\//i.test(cleanData.photoUrl) && !this.storage.isSupabaseCdnUrl(cleanData.photoUrl, 'campus')) {
        throw new BadRequestException('Les URLs de photos externes sont interdites.');
      }
    }

    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);
    if (cleanData.afficherMobile !== undefined) cleanData.afficherMobile = Boolean(cleanData.afficherMobile);
    if (cleanData.afficherLanding !== undefined) cleanData.afficherLanding = Boolean(cleanData.afficherLanding);

    if (cleanData.photoUrl !== undefined && cleanData.photoUrl !== campus.photoUrl) {
      if (campus.photoUrl) await this.storage.deleteLocalUpload(campus.photoUrl);
      if (campus.photoUrlMobile) await this.storage.deleteLocalUpload(campus.photoUrlMobile);
      cleanData.droitImageConfirme = false;
      cleanData.droitImageDate = null;
      cleanData.droitImageAuteur = null;
    }

    if (cleanData.droitImageConfirme !== undefined) {
      cleanData.droitImageConfirme = Boolean(cleanData.droitImageConfirme);
      if (cleanData.droitImageConfirme && !campus.droitImageConfirme) {
        cleanData.droitImageDate = new Date();
        cleanData.droitImageAuteur = user?.email || user?.id || 'admin';
      } else if (!cleanData.droitImageConfirme) {
        cleanData.droitImageDate = null;
        cleanData.droitImageAuteur = null;
      }
    }

    const targetState = { ...campus, ...cleanData };

    if (targetState.statut === 'PUBLIE') {
      if (!targetState.photoUrl || !this.storage.isValidImageUrl(targetState.photoUrl, 'campus')) {
        throw new BadRequestException('La publication requiert une photo téléversée via /uploads/campus/ ou le CDN Supabase.');
      }
      if (!targetState.photoUrlMobile || !this.storage.isValidImageUrl(targetState.photoUrlMobile, 'campus')) {
        throw new BadRequestException('La version mobile de la photo est obligatoire pour la publication.');
      }
      const photoOk = await this.storage.validateUploadPath(targetState.photoUrl, '/uploads/campus/');
      const photoMobileOk = await this.storage.validateUploadPath(targetState.photoUrlMobile, '/uploads/campus/');
      if (!photoOk || !photoMobileOk) {
        throw new BadRequestException('Le fichier de photo spécifié est introuvable.');
      }
      if (!targetState.photoAlt || typeof targetState.photoAlt !== 'string' || targetState.photoAlt.trim() === '' || targetState.photoAlt.startsWith('[MIGRATION]')) {
        throw new BadRequestException('La publication requiert un texte alternatif (photoAlt) descriptif et non temporaire.');
      }
      if (!targetState.droitImageConfirme) {
        throw new BadRequestException('La publication requiert la confirmation formelle du droit à l\'image.');
      }
    }

    const updated = await this.db.landingPageCampus.update({
      where: { id },
      data: cleanData,
    });
    this.invalidateLandingCache();
    return updated;
  }

  async deleteCampus(id: string) {
    this.invalidateLandingCache();
    const campus = await this.db.landingPageCampus.findUnique({ where: { id } });
    if (!campus) throw new NotFoundException('Espace campus introuvable.');

    if (campus.photoUrl) await this.storage.deleteLocalUpload(campus.photoUrl);
    if (campus.photoUrlMobile) await this.storage.deleteLocalUpload(campus.photoUrlMobile);

    return this.db.landingPageCampus.delete({ where: { id } });
  }

  // --- LOGOS PARTENAIRES ---
  async getPartenaires() {
    return this.db.landingPagePartenaire.findMany({
      orderBy: { ordre: 'asc' },
    });
  }

  async createPartenaire(dto: CreateLandingPartenaireDto | any) {
    this.invalidateLandingCache();
    const { id, createdAt, updatedAt, ...cleanData } = dto || {};
    return this.db.landingPagePartenaire.create({
      data: {
        nom: cleanData.nom,
        logoUrl: cleanData.logoUrl || cleanData.logo,
        secteur: cleanData.secteur || null,
        siteWeb: cleanData.siteWeb || null,
        ordre: cleanData.ordre !== undefined ? Number(cleanData.ordre) : 0,
        actif: cleanData.actif !== undefined ? Boolean(cleanData.actif) : true,
      },
    });
  }

  async updatePartenaire(id: string, dto: UpdateLandingPartenaireDto | any) {
    this.invalidateLandingCache();
    const partenaire = await this.db.landingPagePartenaire.findUnique({ where: { id } });
    if (!partenaire) throw new NotFoundException('Partenaire introuvable.');

    const { id: _, createdAt, updatedAt, ...cleanData } = dto || {};
    if (cleanData.ordre !== undefined) cleanData.ordre = Number(cleanData.ordre);
    if (cleanData.actif !== undefined) cleanData.actif = Boolean(cleanData.actif);
    if (cleanData.logo && !cleanData.logoUrl) cleanData.logoUrl = cleanData.logo;

    return this.db.landingPagePartenaire.update({
      where: { id },
      data: cleanData,
    });
  }

  async deletePartenaire(id: string) {
    this.invalidateLandingCache();
    const partenaire = await this.db.landingPagePartenaire.findUnique({ where: { id } });
    if (!partenaire) throw new NotFoundException('Partenaire introuvable.');

    return this.db.landingPagePartenaire.delete({ where: { id } });
  }

  // --- NEWSLETTER / ALERTES ADMISSION ---
  async subscribeNewsletter(dto: NewsletterSubscribeDto) {
    const email = (dto.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Adresse email invalide.');
    }

    const existing = await this.db.landingNewsletterAbonne.findUnique({
      where: { email },
    });

    if (existing) {
      if (!existing.actif) {
        await this.db.landingNewsletterAbonne.update({
          where: { id: existing.id },
          data: { actif: true },
        });
      }
      return {
        success: true,
        message: 'Vous êtes déjà inscrit aux alertes officielles d\'admission Vitalis Center.',
      };
    }

    const abonne = await this.db.landingNewsletterAbonne.create({
      data: { email, actif: true },
    });

    try {
      this.notificationsService.emit({
        type: 'NEWSLETTER_SUBSCRIBE',
        message: `Nouvel abonné aux alertes de session : ${email}`,
        data: abonne,
      });
    } catch { }

    return {
      success: true,
      message: 'Inscription confirmée ! Vous recevrez nos alertes officielles d\'ouverture des sessions.',
      data: { id: abonne.id },
    };
  }

  async getNewsletterAbonnes() {
    return this.db.landingNewsletterAbonne.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteNewsletterAbonne(id: string) {
    const existing = await this.db.landingNewsletterAbonne.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Abonné introuvable.');

    return this.db.landingNewsletterAbonne.delete({ where: { id } });
  }

  // --- CONTACT MESSAGE ---
  async submitContact(dto: ContactMessageDto) {
    // Protection anti-bot Honeypot invisible (OWASP recommendation)
    if (dto.honeypot && dto.honeypot.trim() !== '') {
      return {
        success: true,
        message: 'Votre demande d\'orientation a été enregistrée avec succès. Notre équipe prendra contact avec vous.',
        data: { id: 'bot-filtered' },
      };
    }

    const saved = await this.db.contactMessage.create({
      data: {
        nom: dto.nom?.trim(),
        telephone: dto.telephone?.trim(),
        filiere: dto.filiere?.trim() || null,
        message: dto.message?.trim() || null,
        email: dto.email?.trim() || null,
      },
    });

    try {
      this.notificationsService.emit({
        type: 'DEMANDE_ORIENTATION',
        message: `Nouvelle demande d'orientation de ${saved.nom} (${saved.telephone}) - Filière : ${saved.filiere || 'Générale'}`,
        data: saved,
      });
    } catch {
      // Non-fatal
    }

    return {
      success: true,
      message: 'Votre demande d\'orientation a été enregistrée avec succès. Notre équipe prendra contact avec vous.',
      data: { id: saved.id },
    };
  }

  async getContactMessages() {
    return this.db.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteContactMessage(id: string) {
    const existing = await this.db.contactMessage.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Demande d\'orientation introuvable.');
    return this.db.contactMessage.delete({ where: { id } });
  }

  // --- SEEDERS DES VALEURS INITIALES ---
  private async seedDefaultSettings() {
    return this.db.landingPageSettings.create({
      data: buildDefaultLandingSettings(DEFAULT_WHATSAPP_MESSAGE),
    });
  }

  /**
   * Convertit intelligemment les liens YouTube et Vimeo en URL intégrables (embed)
   */
  public formatVideoEmbedUrl(rawUrl: string | null | undefined): string | null {
    if (!rawUrl) return null;
    const url = String(rawUrl).trim();
    if (!url) return null;

    if (url.includes('youtube-nocookie.com/embed/') || url.includes('youtube.com/embed/') || url.includes('player.vimeo.com/video/')) {
      return url;
    }

    const ytWatchMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
    if (ytWatchMatch && ytWatchMatch[1]) {
      return `https://www.youtube-nocookie.com/embed/${ytWatchMatch[1]}?rel=0`;
    }

    const vimeoMatch = url.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)(?:$|\/|\?)/);
    if (vimeoMatch && vimeoMatch[3]) {
      return `https://player.vimeo.com/video/${vimeoMatch[3]}`;
    }

    return url;
  }

  private async seedDefaultSections() {
    for (const sec of buildDefaultLandingSections()) {
      await this.createSection(sec);
    }
  }
}
