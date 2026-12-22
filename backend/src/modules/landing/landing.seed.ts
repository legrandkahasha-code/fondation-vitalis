import { CreateLandingSectionDto } from './dto/landing.dto';

export function buildDefaultLandingSettings(defaultWhatsappMessage: string) {
  return {
    heroTitre: "Vitalis Center, la formation professionnelle reconnue par l'État",
    heroSousTitre:
      "Vitalis Center EUP forme les professionnels, cadres et jeunes talents aux métiers d'avenir sous la tutelle du Ministère de la Formation Professionnelle. Validation par compétences pratiques, encadrement expert et délivrance de certificats officiels infalsifiables.",
    heroNumeroAgrement: 'N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026',
    heroImage: null,
    heroBadge1Texte: '94% Insertion Professionnelle',
    heroBadge2Texte: 'Agrément Officiel RDC',
    heroBadge3Texte: 'Certificats Infalsifiables',
    heroCtaTexte: 'Postuler pour la Session 2026',
    heroCtaLien: '#formulaire-orientation',
    heroCtaSecondaireTexte: 'Télécharger la Brochure (PDF)',
    heroCtaSecondaireLien: 'action:brochure',
    heroReassurance1: 'Certificat officiel infalsifiable (QR Code)',
    heroReassurance2: 'Ateliers pratiques & Équipements réels',
    heroReassurance3: 'Immersion professionnelle active',
    topbarTexte: 'République Démocratique du Congo · Ministère de la Formation Professionnelle',
    statsLaureats: 1200,
    statsTauxReussite: 94,
    statsFilieres: 15,
    statsTitresVerif: 100,
    ctaTitre: 'Prêt à développer des compétences certifiées ?',
    ctaSousTitre: 'Les inscriptions pour la session 2026 sont actuellement ouvertes.',
    formationsSurMesureTitre: 'Formations intra-entreprise & sur mesure',
    formationsSurMesureDescription:
      'Nous concevons des programmes spécialisés pour les ministères et entreprises publiques et privées.',
    verifTitre: "Vérifier l'Authenticité d'un Certificat",
    verifSousTitre:
      'Entrez le numéro de série officiel délivré par Vitalis Center pour vérifier son authenticité en temps réel auprès du registre officiel.',
    verifExempleNumero: 'CERT-2026-00001',
    contactAdresse: 'Kinshasa, République Démocratique du Congo',
    contactEmail: 'contact@vitaliseup.org',
    contactHoraires: 'Lundi – Vendredi : 08h00 – 16h30 | Samedi : 08h30 – 12h30',
    contactTelephone: '',
    contactWhatsapp: '+243843010337',
    whatsappMessage: defaultWhatsappMessage,
    whatsappActif: true,
    videoActif: true,
    videoSousTitre: null,
    videoTitre: null,
    videoDescription: null,
    videoBoutonPrincipal: null,
    videoBoutonSecondaire: null,
    videoBoutonSecondaireUrl: null,
    videoPresentationUrl: null,
    videoPosterUrl: null,
    videoBadgeHaut: null,
    videoBadgeBas: null,
    videoTitreOverlay: null,
    videoSousTitreOverlay: null,
    videoLegende: null,
    videoDuree: null,
    socialLinkedin: null,
    socialFacebook: null,
    socialYoutube: null,
    mapEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3978.8!2d15.3!3d-4.3!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zNMKwMTgnMDAuMCJTIDE1wrAxOCcwMC4wIkU!5e0!3m2!1sfr!2scd!4v1',
    liveActivityTexte: "Session d'admission 2026 en cours · 15 filières d'excellence ouvertes",
    footerDescription:
      "Vitalis Center EUP (Établissement d'Utilité Publique) · Centre de formation professionnelle et technique agréé par le Ministère de la Formation Professionnelle de la RDC.",
    footerTutelleTexte:
      'Supervision institutionnelle et contrôle de conformité des attestations et certifications nationales.',
    footerCopyright: '© 2026 Vitalis Center EUP. Tous droits réservés.',
    footerBarreTexte:
      "Vitalis Center (EUP — Établissement d'Utilité Publique) · Système de gestion et certification de la formation professionnelle · Édition 2026",
  };
}

export function buildDefaultLandingSections(): CreateLandingSectionDto[] {
  return [
    // Avantages
    {
      typeSection: 'avantage',
      titre: "Diplôme Reconnu par l'État",
      sousTitre: 'Agrément National',
      description:
        "Formations validées par le Ministère de la Formation Professionnelle pour préparer concrètement à l'emploi.",
      ordre: 1,
      couleur: '#124F80',
    },
    {
      typeSection: 'avantage',
      titre: 'Formateurs Experts de Terrain',
      sousTitre: 'Corps Pédagogique',
      description: 'Des professionnels chevronnés transmettant un savoir-faire immédiatement applicable en entreprise.',
      ordre: 2,
      couleur: '#C8902A',
    },
    {
      typeSection: 'avantage',
      titre: 'Espace Numérique Dédié',
      sousTitre: 'Digitalisation',
      description:
        "Accès aux supports de cours, quiz d'évaluation, devoirs et suivi continu de votre progression.",
      ordre: 3,
      couleur: '#276B44',
    },
    {
      typeSection: 'avantage',
      titre: 'Certificats Infalsifiables',
      sousTitre: 'Anti-Fraude',
      description: 'Nomenclature séquentielle inaltérable et QR code de vérification publique immédiate.',
      ordre: 4,
      couleur: '#124F80',
    },

    // Pédagogie
    {
      typeSection: 'pedagogie',
      titre: 'Pratique & Ateliers Concrets',
      sousTitre: 'Standard TVET',
      description:
        'Exercices en situation réelle, laboratoires techniques et travaux dirigés supervisés par des formateurs certifiés.',
      ordre: 1,
      couleur: '#124F80',
      icone: '70 %',
    },
    {
      typeSection: 'pedagogie',
      titre: 'Évaluation Continue & Rigueur',
      sousTitre: 'Régulation État',
      description:
        "Validation progressive de chaque compétence clé pour assurer une maîtrise parfaite avant la certification d'État.",
      ordre: 2,
      couleur: '#C8902A',
      icone: '100 %',
    },
    {
      typeSection: 'pedagogie',
      titre: 'Plateforme Digitale Hybride',
      sousTitre: 'Accès Cloud',
      description:
        "Accès permanent aux ressources de cours, évaluations d'entraînement et échanges continus avec les enseignants.",
      ordre: 3,
      couleur: '#276B44',
      icone: '24h / 7j',
    },

    // Admission
    {
      typeSection: 'admission',
      titre: 'Choix de la Filière',
      sousTitre: '01',
      description: 'Sélectionnez le cursus certifiant aligné avec vos ambitions professionnelles.',
      ordre: 1,
      couleur: '#124F80',
    },
    {
      typeSection: 'admission',
      titre: 'Dossier en Ligne',
      sousTitre: '02',
      description: "Remplissez le formulaire d'inscription et soumettez vos pièces justificatives.",
      ordre: 2,
      couleur: '#C8902A',
    },
    {
      typeSection: 'admission',
      titre: 'Validation & Entretien',
      sousTitre: '03',
      description: "Confirmation d'éligibilité par le secrétariat et validation du calendrier.",
      ordre: 3,
      couleur: '#276B44',
    },
    {
      typeSection: 'admission',
      titre: 'Formation & Titre',
      sousTitre: '04',
      description: "Suivi des modules, validation pratique et délivrance du certificat d'État.",
      ordre: 4,
      couleur: '#124F80',
    },

    // Secteurs
    {
      typeSection: 'secteur',
      titre: 'Administration Publique & Ministères',
      ordre: 1,
    },
    {
      typeSection: 'secteur',
      titre: 'Télécommunications & Sociétés Tech',
      ordre: 2,
    },
    {
      typeSection: 'secteur',
      titre: 'Énergie, BTP & Infrastructures',
      ordre: 3,
    },
    {
      typeSection: 'secteur',
      titre: 'Banques, Microfinance & Assurances',
      ordre: 4,
    },
    {
      typeSection: 'secteur',
      titre: "Sécurité & Audit des Systèmes d'Information",
      ordre: 5,
    },
    {
      typeSection: 'secteur',
      titre: 'Agro-industrie & Logistique Urbaine',
      ordre: 6,
    },

    // FAQ avec catégories
    {
      typeSection: 'faq',
      titre: "Les formations de Vitalis Center sont-elles reconnues par l'État congolais ?",
      description:
        "Oui, sans équivoque. Vitalis Center est un Établissement d'Utilité Publique agréé par le Ministère de la Formation Professionnelle sous le numéro officiel CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026. Tous nos certificats confèrent une reconnaissance institutionnelle immédiate et légale.",
      categorie: 'CERTIFICATS',
      ordre: 1,
    },
    {
      typeSection: 'faq',
      titre: "Quel est le mode d'évaluation pour obtenir la certification ?",
      description:
        "Nous appliquons rigoureusement l'Approche par Compétences (APC) préconisée par les normes nationales et internationales. Chaque apprenant est évalué sur des projets réels, des études de cas et des ateliers pratiques garantissant sa maîtrise technique avant l'émission du certificat.",
      categorie: 'PEDAGOGIE',
      ordre: 2,
    },
    {
      typeSection: 'faq',
      titre: "Comment vérifier l'authenticité d'un certificat délivré ?",
      description:
        "Chaque certificat comporte un numéro de série unique inaltérable et un QR code officiel. Tout employeur ou institution peut vérifier la validité d'un titre en quelques secondes sur notre plateforme publique de vérification en ligne.",
      categorie: 'CERTIFICATS',
      ordre: 3,
    },
    {
      typeSection: 'faq',
      titre: 'Des sessions en cours du soir ou en ligne sont-elles disponibles ?',
      description:
        'Absolument. Nous proposons des créneaux flexibles : sessions intensives en journée, cours du soir pour professionnels en poste, et parcours hybrides combinant e-learning et ateliers présentiels.',
      categorie: 'ADMISSIONS',
      ordre: 4,
    },
    {
      typeSection: 'faq',
      titre: 'Vitalis Center propose-t-il des formations sur mesure pour entreprises ?',
      description:
        'Oui. Notre pôle Formations Sur Mesure accompagne les ministères, régies financières, ONGs et entreprises privées dans la conception de plans de renforcement de capacités adaptés à leurs enjeux spécifiques.',
      categorie: 'ENTREPRISES',
      ordre: 5,
    },
    {
      typeSection: 'faq',
      titre: 'Quels sont les prérequis pour candidater à une session certifiante ?',
      description:
        "L'accès est ouvert aux titulaires d'un diplôme d'État (secondaire) ou à toute personne justifiant d'une expérience professionnelle équivalente, validée par un test de positionnement technique gratuit.",
      categorie: 'ADMISSIONS',
      ordre: 6,
    },
    {
      typeSection: 'faq',
      titre: 'Des stages pratiques en entreprise sont-ils organisés ?',
      description:
        "Oui. Grâce à nos conventions-cadres avec des employeurs majeurs en RDC (banques, télécoms, régies publiques, mines), les apprenants bénéficient de stages d'immersion professionnelle encadrés menant directement à l'embauche.",
      categorie: 'ENTREPRISES',
      ordre: 7,
    },
  ];
}
