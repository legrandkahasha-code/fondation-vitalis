# Audit Complet — Vitalis Center EUP

**Date de l’audit :** 22 décembre 2026

**Périmètre :** Landing page (`/`), toutes ses sections et modales, ainsi que toutes les pages accessibles depuis celle-ci (`/login`, `/register`, `/candidature`, `/certificats/verifier`, `/mentions-legales`, `/confidentialite`, `/**` 404) et les endpoints API publics associés.

**Posture :** Audit critique, factuel et sans complaisance. **Aucune ligne de code applicatif n’a été modifiée** durant cet audit.

---

## Méthodologie : Ce qui a été vérifié vs non testé

| Élément | Statut | Preuve / Détail |
| :--- | :--- | :--- |
| **Serveurs locaux (Frontend & Backend)** | **Vérifié** | Frontend Angular sur `http://localhost:4200` (HTTP 200) et Backend NestJS sur `http://localhost:3000/health` (HTTP 200, connecté à PostgreSQL/Supabase). |
| **Données réelles de l’API publique** | **Vérifié** | `GET /api/landing/public` retourne `6` formations, `2` catégories, `3` formateurs, `1` actualité, `1` témoignage, `1` partenaire, `0` espace campus. `GET /api/certification/verifier/CERT-2026-00001` retourne HTTP 200 avec en-têtes Helmet complets. |
| **Code source complet (Frontend + Backend)** | **Vérifié** | Inspection directe de `app.routes.ts`, `index.html`, `styles.css`, `landing.component.ts/html`, `landing-header.component.*`, `landing-hero.component.*`, `login.component.*`, `register.component.ts`, `verify.component.ts`, `mentions-legales.component.ts`, `confidentialite.component.ts`, `not-found.component.ts`, `main.ts`, `app.module.ts`, `landing.controller.ts`, `landing.service.ts`, `certification.controller.ts`. |
| **Vulnérabilités des dépendances** | **Vérifié** | Exécution de `npm audit --omit=dev` dans `frontend/` (6 vulnérabilités : 2 modérées, 4 élevées) et `backend/` (16 vulnérabilités : 5 modérées, 9 élevées, 2 critiques). |
| **Rendu visuel navigateur (Desktop 1440px, Tablette 768px, Mobile 375px)** | **Non testé en navigateur réel** | Le serveur MCP `chrome_devtools` n’a pas pu se connecter (`DevToolsActivePort` absent, débogage à distance Chrome non activé) et les captures headless n’ont pas produit de fichiers. Les constats UI/responsive ci-dessous reposent donc sur **l’analyse statique vérifiée** des templates HTML, des classes Tailwind CSS et de `styles.css`, et devront être confirmés visuellement une fois Chrome connecté. |
| **Tests de charge / intrusion / écriture en base** | **Non exécutés** | Exclus par les règles de l’audit (tests non destructifs uniquement, rien contre la base distante). |

---

## ÉTAPE 1 : INVENTAIRE TECHNIQUE ET FONCTIONNEL

### 1.1 Technologies utilisées
- **Frontend :** Angular `^21.2.0` (composants *standalone*, signaux + RxJS), Tailwind CSS `^4.1.12` (`@tailwindcss/postcss`), TypeScript `~5.9.2`, Vitest `^4.0.8`.
- **Backend :** NestJS `^11.0.1`, Prisma ORM `^7.8.0` (`@prisma/adapter-pg` sur PostgreSQL hébergé chez Supabase), Helmet `^8.2.0`, `express-rate-limit` `^8.5.2`, `class-validator` / `class-transformer`, `pdfkit`, `sharp`, `bcrypt`, `passport-jwt`.
- **Déploiement / Infra :** `docker-compose.yml` (Postgres 16, MinIO, Backend, Frontend Nginx), `render.yaml`.

### 1.2 Arborescence des pages publiques et accessibles depuis la landing page

| Route | Composant / Redirection | Rôle |
| :--- | :--- | :--- |
| `/` | `LandingComponent` | Vitrine institutionnelle, catalogue, vérificateur, FAQ, contact, newsletter. |
| `/login` | `LoginComponent` | Authentification multi-rôles (Apprenant, Formateur, Admin, Personnel). |
| `/register` | `RegisterComponent` | Page informative expliquant que l’inscription se fait via un centre agréé (aucun formulaire d’inscription). |
| `/candidature` | Redirige vers `/apprenant/candidatures` (`apprenantGuard`) | **Problème UX** : redirige silencieusement vers `/login` si le visiteur n’est pas connecté. |
| `/certificats/verifier` et `/certificats/verifier/:numeroSerie` (alias `/verifier`) | `VerifyComponent` | Registre public de vérification de certificat par numéro de série. |
| `/mentions-legales` | `MentionsLegalesComponent` | Informations légales (contient un bandeau d’alerte interne non finalisé). |
| `/confidentialite` | `ConfidentialiteComponent` | Politique de confidentialité et droits des utilisateurs. |
| `/**` | `NotFoundComponent` | Page 404 personnalisée. |

### 1.3 Inventaire des sections de la landing page (`/`)
1. **Topbar institutionnelle** (`landing-header.component.html:2-28`) : texte ministériel, numéro d’agrément, lien `#verifier`.
2. **Navbar principale** (`landing-header.component.html:31-149`) : logos Vitalis + Ministère, 6 liens d’ancre (`Accueil`, `Formations`, `Admission`, `Vérification`, `FAQ`, `Contact`), bouton `Connexion` / `Mon Espace`, menu mobile.
3. **Hero** (`landing-hero.component.html`) : agrément cliquable (modale), `<h1>`, liseré or, sous-titre, 2 CTA (`Postuler pour la Session 2026` → `#formulaire-orientation` et `Télécharger la Brochure (PDF)`), 3 réassurances, encadré droit desktop (« Repères officiels »), barre de profils en pied de Hero.
4. **Repères clés / Statistiques** (`#impact-stats`, `landing.component.html:188-262`) : 4 cartes (`1200+` lauréats, `94 %` réussite, `15` filières, `100 %` titres vérifiables).
5. **Garanties d’Excellence** (`#avantages`, `landing.component.html:265-289`) : 4 cartes.
6. **Catalogue des Formations Certifiantes** (`#formations`, `landing.component.html:292-463`) : recherche texte, filtres par catégorie, téléchargement PDF, grille de cartes (6 formations actives en base), encadré intra-entreprise.
7. **Pédagogie APC** (`#pedagogie`, `landing.component.html:466-500`) : 3 cartes numérotées.
8. **Corps Enseignant** (`#formateurs`, `landing.component.html:504-533`) : conditionnel (`3` formateurs en base).
9. **Campus & Ateliers** (`#campus`, `landing.component.html:537-598`) : conditionnel (`0` en base → section masquée).
10. **Vidéo institutionnelle** (`#video-institutionnelle`, `landing.component.html:601-720`) : conditionnelle (`videoActif` + `videoPresentationUrl`).
11. **Processus d’Admission en 4 étapes** (`#admission`, `landing.component.html:723-776`) : 4 cartes + bloc « Pour qui / Où / Quand / Tarifs » + bouton `Accéder aux candidatures` (`routerLink="/candidature"`).
12. **Écosystème & Secteurs** (`#ecosysteme`, `landing.component.html:779-817`) : 6 cartes secteurs.
13. **Logos Partenaires** (`landing.component.html:821-837`) : conditionnel (`1` partenaire en base).
14. **Témoignages** (`#temoignages`, `landing.component.html:840-888`) : conditionnel (`1` témoignage en base).
15. **Actualités** (`#actualites`, `landing.component.html:891-935`) : conditionnel (`1` actualité en base) + modale de lecture.
16. **Vérification publique de certificat** (`#verifier`, `landing.component.html:1076-1127`) : champ de saisie + bouton + lien exemple `CERT-2026-00001`.
17. **FAQ interactive** (`#faq`, `landing.component.html:1130-1197`) : onglets de catégories + accordéon + encadré conseiller.
18. **Bannière CTA finale** (`landing.component.html:1200-1219`) : `Accéder au portail d’admission` (`/login`) + `Demander un rappel` (`#contact`).
19. **Contact & Orientation** (`#contact` / `#formulaire-orientation`, `landing.component.html:1222-1337`) : coordonnées + carte Google Maps iframe + formulaire 5 champs + honeypot.
20. **Footer & Newsletter** (`landing.component.html:1340-1474`) : formulaire newsletter + 4 colonnes + barre copyright + boutons flottants (WhatsApp, Scroll-to-top, CTA mobile sticky, notification live).

---

## ÉTAPE 4 — 1. RÉSUMÉ EXÉCUTIF : LES 5 PRINCIPALES RAISONS POUR LESQUELLES LE PROJET PARAÎT PEU PROFESSIONNEL

1. **Des preuves techniques et légales qui trahissent un état « brouillon / non fini » :**
   - La page `/mentions-legales` (`mentions-legales.component.ts:34-36`) affiche publiquement un encadré d’avertissement destiné aux administrateurs : *« Les informations complémentaires d’identification (…) doivent être renseignées par l’administration de l’établissement avant mise en production définitive. »*
   - Le certificat de démonstration `CERT-2026-00001` vérifié en direct sur `/api/certification/verifier/CERT-2026-00001` renvoie l’empreinte SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, qui est **le hash SHA-256 d’une chaîne vide `""`** — un marqueur de donnée factice immédiatement repérable par tout auditeur ou recruteur technique.
2. **Des promesses et chiffres vagues, incohérents ou non prouvés :**
   - Le Hero (`landing.component.ts:138`) et les Stats affichent `1200+ lauréats`, `94 % de réussite`, `15 filières` (alors que l’API en direct ne retourne que **6 formations** et **2 catégories**), sans aucune source datée ni rapport public.
   - Le bandeau newsletter (`landing.component.html:1345`) promet les *« bourses d’État »*, une promesse forte qui n’est mentionnée ni dans le Hero, ni dans l’Admission, ni dans la FAQ.
   - Les *« Tarifs & modalités »* (`landing.component.html:767`) disent *« Frais affichés par filière »*, alors qu’**aucun tarif ni fourchette de prix n’apparaît sur les fiches de formation**.
3. **Un parcours candidat cassé et contradictoire :**
   - Le même verbe d’action (**« Postuler »**) mène à deux endroits différents : dans le Hero, *« Postuler pour la Session 2026 »* scrolle vers le formulaire de contact (`#formulaire-orientation`), tandis que sur chaque carte formation, *« Postuler à cette session »* envoie vers `/login` (où le candidat découvre qu’il ne peut pas créer de compte lui-même !).
   - Le bouton *« Accéder aux candidatures »* (`#admission`, `landing.component.html:773`) pointe vers `/candidature`, qui redirige vers `/apprenant/candidatures` (protégé par `apprenantGuard`), ce qui **rejette silencieusement le visiteur vers `/login`** sans message d’explication.
4. **Une accumulation de sections génériques et de blocs « à moitié vides » :**
   - La landing page empile **20 sections** verticales (1 620 lignes HTML), mais l’API réelle ne contient qu’**1 témoignage** (dans une grille 3 colonnes), **1 partenaire** (dans un bandeau « Entreprises & institutions partenaires »), **1 actualité** (dans une grille 3 colonnes) et **0 espace campus**. Afficher un seul élément dans des grilles à 3 colonnes crée visuellement un effet « site vide / en construction ».
5. **Une dette technique et sécuritaire visible dans les dépendances et le code :**
   - **`LandingComponent` est un « God Component »** de **1 531 lignes TS** et **1 620 lignes HTML** contenant du code mort (ex. `sliderTimer` tournant toutes les 60 ms pour un carrousel d’actualités qui n’est plus dans le template), un `HostListener` clavier incomplet et une logique métier mélangée à l’UI.
   - **22 vulnérabilités `npm audit`** (dont **2 critiques** côté backend : `proxy-addr` et `cross-spawn`, et **4 élevées** dans `@angular/core` / `@angular/common` / `@angular/compiler` côté frontend).
   - L’`accessToken` JWT est stocké en `localStorage` (`auth.service.ts:55`), exposant la session en cas de faille XSS.

---

## ÉTAPE 4 — 2. NOTE SUR 10 PAR AXE

| Axe d’évaluation | Note | Justification factuelle |
| :--- | :---: | :--- |
| **1. UX (Expérience Utilisateur)** | **4,5 / 10** | Parcours d’inscription déroutant (`/candidature` → `/login` sans contexte, CTA « Postuler » incohérents), absence de tarifs malgré la promesse, page `/register` purement passive, surcharge de 20 sections et jusqu’à 4 éléments flottants simultanés en bas d’écran mobile. Points positifs : recherche/filtres sur les formations et FAQ catégorisée. |
| **2. UI (Interface & Design)** | **5,5 / 10** | Charte institutionnelle cohérente (Navy `#071527`, Bleu `#124F80`/`#1C75BC`, Or `#C8902A`, `Playfair Display` + `Public Sans`). Toutefois, aspect très « template administratif dense » avec 20 blocs empilés, des grilles 3 colonnes déséquilibrées lorsqu’il n’y a qu’1 témoignage ou 1 actualité, et des composants hétérogènes (`rounded-xs` vs `rounded-xl` vs `rounded-md`). |
| **3. Accessibilité (WCAG 2.2 AA)** | **6,0 / 10** | Bon socle (`skip-link`, `:focus-visible`, `aria-expanded` sur FAQ/menu, `prefers-reduced-motion`, `aria-modal` + focus trap sur les modales). Lacunes : le `<span (click)="resetRecherche()">` (`landing.component.html:328`) n’est pas un `<button>` (non navigable au clavier), certaines cartes cliquables (`admissionList` `div (click)`) ne sont pas des boutons/liens sémantiques, et le badge ambre/or `#C8902A` / `#FDBA74` sur certains fonds nécessite une vérification instrumentée du ratio 4.5:1. |
| **4. Communication & Confiance** | **4,0 / 10** | L’autorisation ministérielle et le vérificateur QR/SHA-256 sont de vrais atouts, mais ils sont sapés par : l’avertissement non retiré dans `/mentions-legales`, le hash vide `e3b0c44...` sur le certificat de démo, l’absence d’adresse physique précise (juste « Kinshasa, RDC ») et de téléphone fixe, et la promesse non étayée de « bourses d’État ». |
| **5. Cohérence** | **4,5 / 10** | Contradictions multiples entre promesses et réalité : « 15 filières » vs 6 formations / 2 catégories en API ; « Frais affichés par filière » vs aucun prix affiché ; « Postuler » tantôt vers le formulaire, tantôt vers `/login` ; `rounded-xs` / `rounded-md` / `rounded-xl` mélangés. |
| **6. Architecture du code** | **4,5 / 10** | Backend NestJS globalement bien structuré en modules avec DTO et Prisma, mais `LandingService` (1 432 lignes) et `LandingComponent` (1 531 lignes TS + 1 620 lignes HTML) sont monolithiques, avec du code mort (`sliderTimer` 60 ms inutilisé, `articleALaUne` non utilisé) et un couplage fort. |
| **7. Sécurité (OWASP 2025 / ASVS 5.0)** | **6,0 / 10** | Points forts vérifiés : Helmet complet (CSP sans `unsafe-inline` sur `scriptSrc`, HSTS, `X-Frame-Options: SAMEORIGIN`), `ValidationPipe` strict (`whitelist: true, forbidNonWhitelisted: true`), rate limiting sur `/login`, `/register`, `/contact`, honeypot, `AllExceptionsFilter` sans fuite de stack trace en prod, `HttpOnly` cookie pour le refresh token. Points faibles graves : `accessToken` stocké en `localStorage`, 2 vulnérabilités critiques + 13 élevées dans `npm audit`, absence de rate limit dédié sur `/api/landing/newsletter` et sur `/api/certification/verifier/:numeroSerie` (énumération séquentielle `CERT-2026-00001` exposant nom/prénom/moyenne), `styleSrc: ['self', 'unsafe-inline']` dans la CSP. |
| **8. Performance & Référencement (SEO)** | **5,5 / 10** | Bonnes balises `<head>` (OG, Twitter, JSON-LD `EducationalOrganization`, `robots.txt`, `sitemap.xml`, `loading="lazy"`). Points faibles : SPA Angular sans SSR/prerendering (les crawlers sans JS voient une coquille vide), `logo vitalis.svg` de **1,2 Mo** présent à la racine et dans `backend/assets/` (heureusement `assets/logo-vitalis.svg` dans `frontend/public` ne fait que 467 octets, mais `logo-vitalis.png` est servi partout sans format WebP), polling toutes les 45 s + `visibilitychange` + SSE ouvert simultanément sur la landing. |

**Note globale pondérée : 5,0 / 10** — *Base technique backend sérieuse, mais vitrine publique et parcours candidat insuffisamment aboutis pour inspirer confiance à un partenaire institutionnel ou à un candidat exigeant.*

---

## ÉTAPE 4 — 3. TABLEAU DES CONSTATS DÉTAILLÉS

| N° | Page / Section | Problème | Preuve | Catégorie | Gravité | Impact | Solution professionnelle | Effort estimé |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `/mentions-legales` | Bandeau d’avertissement interne affiché publiquement (« doivent être renseignées avant mise en production définitive »), absence de directeur de publication, d’adresse physique complète et de téléphone. | `mentions-legales.component.ts:34-36` | **MAL FAIT** | **Critique** | Décrédibilise immédiatement l’établissement auprès des partenaires, ministères et candidats. | Renseigner l’adresse exacte à Kinshasa, le téléphone, le nom du directeur de publication, l’hébergeur, et supprimer le bandeau d’alerte interne. | 0,5 j |
| **2** | `/certificats/verifier` & API | Le certificat de démonstration `CERT-2026-00001` possède un `hashVerification` égal au SHA-256 de `""` (`e3b0c442...52b855`), et l’API expose nom/prénom/moyenne sur une séquence prévisible sans rate-limit dédié. | Réponse live `GET /api/certification/verifier/CERT-2026-00001` ; `certification.controller.ts:36-40` | **MAL FAIT** | **Critique** | Un auditeur ou employeur voit un hash vide factice ; risque d’énumération de données personnelles (nom, prénom, moyenne) par script. | Recalculer un vrai hash SHA-256 pour le certificat démo (ou utiliser un vrai jeu de données), ajouter un rate-limiter strict sur `/certification/verifier/:numeroSerie`, masquer la moyenne sur la vue publique (ou la rendre optionnelle) et utiliser un identifiant non séquentiel ou un code de contrôle. | 1 j |
| **3** | Sécurité Auth (`AuthService`) | `accessToken` JWT et profil utilisateur stockés en `localStorage` (`vitalis_token`, `vitalis_user`). | `auth.service.ts:55-58, 79-85` | **À AMÉLIORER** | **Majeure** | En cas de faille XSS (ou dépendance compromise), un attaquant peut exfiltrer le JWT et usurper la session. | Stocker l’`accessToken` uniquement en mémoire (variable/signal Angular) et s’appuyer sur le cookie `HttpOnly` pour le renouvellement au rechargement. | 1,5 j |
| **4** | Dépendances (`npm audit`) | 22 vulnérabilités connues en production : 2 critiques (`proxy-addr`, `cross-spawn`) et 9 élevées côté backend ; 4 élevées côté frontend (`@angular/core`, `@angular/common`, `@angular/compiler`). | Sortie vérifiée `npm audit --omit=dev` dans `frontend/` et `backend/` | **À AMÉLIORER** | **Critique** | Risques de spoofing IP (contournement du rate-limiting via `proxy-addr`), DoS (`multer`, `body-parser`), et bypass de sanitisation Angular. | Mettre à jour Angular vers le dernier patch 21.2.x et exécuter `npm audit fix` / mise à jour des paquets backend (`express`, `multer`, `prisma`, `@nestjs/platform-express`), puis re-tester. | 1 j |
| **5** | Landing `#admission` & `/candidature` | Le bouton « Accéder aux candidatures » pointe vers `/candidature`, qui redirige vers `/apprenant/candidatures` (protégé par `apprenantGuard`) et renvoie l’utilisateur anonyme vers `/login` sans explication. | `landing.component.html:773`, `app.routes.ts:8,56` | **MAL FAIT** | **Majeure** | Effet « porte fermée » brutal : le visiteur clique pour candidater et tombe sur un écran de connexion où il ne peut pas s’inscrire. | Remplacer la cible par `#formulaire-orientation` (ou une vraie page publique de pré-candidature) et réserver `/apprenant/candidatures` aux apprenants déjà enrôlés. | 0,5 j |
| **6** | Landing `#hero` vs `#formations` | Incohérence du CTA « Postuler » : le Hero scrolle vers `#formulaire-orientation`, alors que chaque carte formation envoie vers `/login?formation=...`. | `landing.component.ts:141,378`, `landing.component.html:444` | **MAL FAIT** | **Majeure** | Le visiteur ne comprend pas s’il faut remplir le formulaire en bas de page ou se connecter. | Unifier : sur chaque carte formation, utiliser `postulerFormation(formation)` (méthode qui existe déjà dans `landing.component.ts:272` mais n’est pas branchée dans le HTML !) pour pré-remplir le formulaire d’orientation. | 0,5 j |
| **7** | Landing `#formations` & `#admission` | Promesse « Frais affichés par filière » contredite par l’absence totale de tarifs sur les cartes de formations. | `landing.component.html:767` vs `landing.component.html:400-450` | **MANQUANT** | **Majeure** | Perte de confiance et multiplication des demandes de contact uniquement pour demander le prix. | Afficher le tarif (ou « À partir de X $ / gratuit sur financement » / modalités) sur chaque fiche formation, ou corriger le texte pour indiquer comment obtenir le devis. | 0,5 j |
| **8** | Landing `#impact-stats` & `#formations` | Incohérence chiffrée : les stats affichent `15` filières métiers alors que l’API publique retourne `6` formations et `2` catégories ; le Hero affiche `1200+` lauréats sans source vérifiable. | Réponse live `/api/landing/public` vs `landing.component.ts:145-148` | **MAL FAIT** | **Majeure** | Donne l’impression de chiffres gonflés artificiellement. | Synchroniser dynamiquement le compteur avec le nombre réel de formations/filières publiées et sourcer les chiffres (cohorte, année, périmètre). | 0,5 j |
| **9** | Landing `#temoignages`, `#actualites`, `partenaires` | Grilles 3 colonnes (`md:grid-cols-3`) alimentées par 1 seul élément en base (`temoignages: 1`, `actualites: 1`, `partenaires: 1`), laissant 2 colonnes vides. | Réponse live `/api/landing/public` ; `landing.component.html:827,848,900` | **À AMÉLIORER** | **Majeure** | Visuellement déséquilibré (grands espaces blancs à droite), donne l’impression d’un site inachevé. | Adapter dynamiquement la grille (`grid-cols-1` si 1 item, `2` si 2 items, `3` si >=3) ou masquer/compléter ces sections tant qu’un minimum de 3 entrées n’est pas atteint. | 0,5 j |
| **10** | Landing Footer (Newsletter) | Le bandeau promet « ouvertures de sessions & bourses d’État » alors qu’aucune bourse d’État n’est documentée sur le site. De plus, `/api/landing/newsletter` n’a pas de rate-limiter dédié dans `main.ts`. | `landing.component.html:1345`, `main.ts:183-190` | **MAL FAIT** | **Majeure** | Promesse potentiellement trompeuse + risque de spam d’abonnements sur la newsletter. | Retirer « bourses d’État » (ou documenter le dispositif réel) et ajouter `newsletterLimiter` dans `main.ts`. | 0,5 j |
| **11** | Landing Mobile (overlays flottants) | Accumulation de jusqu’à 4 éléments `fixed` en bas d’écran sur mobile (`< 640px`) : CTA sticky (`z-40`), WhatsApp (`bottom-6 right-6`), Scroll-to-top (`bottom-24 right-6`), notification live (`bottom-5 left-5`). | `landing-hero.component.html:364`, `landing.component.html:1425,1437,1480` | **À AMÉLIORER** | **Majeure** | Chevauchement probable sur petits écrans (375px), obstruction du contenu et fatigue visuelle. | Supprimer la notification flottante `liveActivity` et le scroll-to-top permanent ; ne garder qu’un seul bouton d’action flottant bien positionné au-dessus du CTA sticky mobile. | 0,5 j |
| **12** | Accessibilité (Clavier & Sémantique) | Bouton de réinitialisation de recherche implémenté avec un `<span (click)="resetRecherche()">✕</span>` sans `role="button"` ni `tabindex`, et cartes d’admission avec `<div (click)="setActiveStep(...)">`. | `landing.component.html:328,735` | **MAL FAIT** | **Mineure** | Inaccessible au clavier et aux lecteurs d’écran (WCAG 2.1.1 / 4.1.2). | Remplacer le `<span>` par `<button type="button" aria-label="Effacer la recherche">` et les `<div>` interactifs par de vrais `<button>`. | 0,5 j |
| **13** | Architecture Frontend (`LandingComponent`) | Composant monolithique (1 531 lignes TS, 1 620 lignes HTML), code mort actif (`sliderTimer` à 60 ms dans `startSliderLoop()` alors que le slider d’actualités a été remplacé par une grille), `postulerFormation()` non branché. | `landing.component.ts:272,300-420`, `landing.component.html:891-935` | **À AMÉLIORER** | **Majeure** | Consommation CPU inutile (tick 60 ms), maintenance difficile, risque de régressions élevé. | Découper la landing en sous-composants dédiés (Catalog, Verify, Admission, Faq, Contact, Footer), supprimer le code mort du slider d’actualités et brancher `postulerFormation()`. | 2-3 j |
| **14** | Backend `LandingController` | Message d’erreur d’upload dans `actualiteMediaFilter` mentionne `SVG` comme format accepté alors que `image/svg+xml` est volontairement bloqué dans `ACTUALITE_MEDIA_MIME_TYPES`. | `landing.controller.ts:44-64` | **MAL FAIT** | **Mineure** | Contradiction dans le message d’erreur administrateur. | Retirer « SVG » du message d’erreur `actualiteMediaFilter`. | 0,1 j |
| **15** | Performance & SEO | SPA pure sans SSR/Prerendering ; balises `<title>` et `<meta description>` statiques identiques sur toutes les routes ; logos servis en PNG au lieu de WebP/SVG léger ; 2 requêtes SSE + polling 45s + `visibilitychange` sur la vitrine. | `app.config.ts`, `index.html`, `landing.component.ts:870-910` | **À AMÉLIORER** | **Majeure** | Indexation SEO limitée pour les pages secondaires (`/certificats/verifier`, `/mentions-legales`) et consommation réseau/batterie inutile sur mobile. | Activer le pré-rendu statique (Angular SSR/Prerender) pour les routes publiques, mettre à jour `Title`/`Meta` par route, convertir les logos en WebP/SVG optimisés, et supprimer le polling redondant si SSE est actif. | 2 j |
| **16** | Page `/login` | Aucun lien « Mot de passe oublié » fonctionnel ni inscription autonome ; renvoie vers `#contact` sur la landing page. | `login.component.html:92-104` | **À AMÉLIORER** | **Mineure** | Friction élevée pour les utilisateurs qui perdent leur mot de passe (dépendance manuelle au secrétariat). | Ajouter un flux de réinitialisation par e-mail (token temporaire expirant) pour les comptes existants. | 1,5 j |

---

## ÉTAPE 3 & 4 — 4. COMPARAISON INTERNATIONALE

Comparaison réalisée à partir de la consultation réelle de 4 acteurs reconnus de la formation professionnelle et certifiante francophone :

1. **Afpa** — [https://www.afpa.fr](https://www.afpa.fr) (opérateur public français de formation professionnelle qualifiante pour adultes, titres professionnels reconnus par le ministère du Travail).
2. **Le Cnam** — [https://www.cnam.fr](https://www.cnam.fr) (établissement public d’enseignement supérieur et de formation continue pour adultes, cours du soir, certificats de compétences et blocs capitalisables).
3. **OpenClassrooms** — [https://openclassrooms.com/fr/](https://openclassrooms.com/fr/) (plateforme de parcours diplômants et certifiants en ligne, mentorat hebdomadaire, financement employeur/alternance).
4. **Simplon.co** — [https://simplon.co](https://simplon.co) (réseau de fabriques de formation professionnelle aux métiers techniques et numériques par pédagogie active).

### Comparaison section par section

| Section / Critère | Ce que font les références internationales | Ce qui manque à Vitalis Center | Adaptation recommandée pour le public de Kinshasa / RDC |
| :--- | :--- | :--- | :--- |
| **Hero (au-dessus de la ligne de flottaison)** | **Afpa / OpenClassrooms** : 1 promesse claire orientée emploi/titre, 1 barre de recherche ou 1 CTA principal unique + preuve chiffrée sourcée. | Trop d’éléments simultanés (topbar + agrément cliquable + 2 CTA + 3 réassurances + encadré droit + barre de profils en bas). | Garder un Hero épuré : 1 titre court orienté métier, 1 CTA principal (« Voir les formations » ou « Demander une orientation »), 1 CTA secondaire (« Vérifier un certificat »), et le sceau d’agrément discret. |
| **Catalogue de formations** | **Afpa / Le Cnam** : fiches structurées avec **durée exacte, prérequis, prochaines dates de session, lieu, tarif/financement et programme téléchargeable par formation**. | Cartes sans tarif, sans date de rentrée précise, sans syllabus individuel ; bouton « Postuler » renvoie vers `/login`. | Afficher pour chaque formation : **prochaine rentrée**, **tarif transparent (en USD/CDF)**, **horaires (jour / soir / week-end)** et un bouton unique « Candidater / Être rappelé » ouvrant un formulaire pré-rempli. |
| **Preuves de confiance & Insertion** | **OpenClassrooms / Simplon** : chiffres d’insertion datés avec méthodologie, logos de vrais employeurs partenaires, portraits vidéo ou citations sourcées de lauréats. | `1200+` et `94 %` non sourcés ; 1 seul témoignage et 1 seul partenaire affichés dans des grilles à 3 colonnes ; certificat démo avec hash vide. | Ne publier que des chiffres vérifiables avec année de référence. Collecter au moins 3 vrais témoignages (avec photo, promotion, poste actuel) avant d’afficher la section, sinon la masquer. |
| **Parcours d’admission** | **Afpa / Simplon** : tunnel clair en 3 étapes (1. Choix de la formation → 2. Réunion d’info / Test → 3. Inscription) sans redirection forcée vers un écran de login fermé. | Redirection `/candidature` → `/login` bloquante ; page `/register` inutile pour le visiteur. | Créer un formulaire de **pré-inscription en ligne** (sans compte préalable) : choix de formation, créneau (jour/soir), niveau d’études, téléphone/WhatsApp. |
| **Confiance légale & Contact** | **Le Cnam / Afpa** : adresse physique complète (bâtiment, commune, avenue), téléphone direct, mentions légales complètes et nom du responsable. | « Kinshasa, RDC » sans commune ni avenue, pas de téléphone fixe affiché, bandeau « à compléter avant mise en production » sur `/mentions-legales`. | Afficher l’adresse exacte à Kinshasa (commune, avenue, repère), le numéro de téléphone du secrétariat + WhatsApp actif, et des mentions légales finalisées. |

---

## ÉTAPE 4 — 5. STRUCTURE RECOMMANDÉE DE LA NOUVELLE LANDING PAGE (AVEC TEXTES PROPOSÉS)

Objectif : passer de **20 sections** dispersées à **9 sections nettes, crédibles et orientées conversion**, adaptées à la réalité de Kinshasa (connexion mobile, WhatsApp très utilisé, besoin de transparence sur les horaires, tarifs et reconnaissance d’État).

### 1. En-tête (Topbar + Navbar simplifiée)
- **Topbar :** `Centre agréé · Autorisation N°CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026 — Kinshasa, RDC` | Lien droite : `Vérifier un certificat`
- **Navbar :** Logo Vitalis + Logo Ministère | 4 liens : `Formations`, `Admission`, `Vérifier un titre`, `Contact` | Bouton `Espace Apprenant` (`/login`)

### 2. Hero (Clarté en 5 secondes)
- **Sur-titre :** `Établissement d’Utilité Publique · Sous tutelle du Ministère de la Formation Professionnelle (RDC)`
- **H1 :** `Formez-vous aux métiers qui recrutent à Kinshasa, avec un titre reconnu par l’État.`
- **Sous-titre :** `Parcours pratiques en informatique, gestion OHADA, énergie et BTP. Cours en journée ou en soir, encadrement par des professionnels et certificats infalsifiables vérifiables en ligne.`
- **CTA principal :** `Déposer une demande d’admission` (scrolle vers `#formulaire-orientation`)
- **CTA secondaire :** `Explorer les 6 formations` (scrolle vers `#formations`)
- **Encadré droit (Desktop) :** *Repères officiels* (Tutelle, Agrément, Pédagogie APC, Horaires Jour/Soir).

### 3. Bandeau Repères Clés (4 chiffres exacts et sourcés)
- `6` **Formations certifiantes actives** *(Catalogue 2026)*
- `70 %` **De pratique en atelier** *(Approche par Compétences)*
- `100 %` **Titres vérifiables en ligne** *(QR Code & empreinte SHA-256)*
- `2` **Rythmes au choix** *(Sessions en journée & cours du soir)*

### 4. Catalogue des Formations Certifiantes (`#formations`)
- **Titre :** `Nos formations certifiantes — Session 2026`
- **Sous-titre :** `Consultez la durée, les prérequis, les horaires et demandez votre orientation en 1 clic.`
- **Sur chaque carte :** Badge catégorie + Prochaine rentrée + Durée + Modules + **Tarif / Modalités** + Bouton **`Postuler à cette formation`** (pré-remplit `#formulaire-orientation` via `postulerFormation()`).
- **Lien secondaire :** `Télécharger la brochure complète 2026 (PDF)`.

### 5. Pédagogie & Garanties (`#pedagogie` — fusion d’Avantages + APC)
- **Titre :** `Une pédagogie orientée emploi`
- **3 cartes maximum :**
  1. `Agrément d’État` — Titres délivrés sous la tutelle du Ministère de la Formation Professionnelle.
  2. `70 % Pratique terrain` — Ateliers, projets réels et évaluation continue par compétences (APC).
  3. `Espace numérique & suivi` — Supports de cours, évaluations et certificats accessibles en ligne.

### 6. Processus d’Admission en 3 étapes (`#admission`)
- **Titre :** `Comment rejoindre la prochaine cohorte ?`
  - **Étape 1 — Demande d’orientation :** Remplissez le formulaire ci-dessous ou passez au secrétariat à Kinshasa.
  - **Étape 2 — Entretien & positionnement :** Validation de vos prérequis et choix du créneau (journée ou soir).
  - **Étape 3 — Enrôlement & démarrage :** Activation de votre espace apprenant et début des ateliers.

### 7. Vérificateur Public de Certificats (`#verifier`)
- **Titre :** `Employeurs & institutions : vérifiez un certificat en 5 secondes`
- **Sous-titre :** `Saisissez le numéro de série figurant sur l’attestation pour consulter son authenticité dans le registre officiel.`
- **Champ + bouton :** `Vérifier le certificat`

### 8. FAQ Essentielle (`#faq` — 5 à 6 questions clés)
- Reconnaissance d’État, tarifs & paiement échelonné, horaires (cours du soir), prérequis, vérification par QR Code, formations pour entreprises.

### 9. Contact, Localisation & Formulaire d’Orientation (`#contact` / `#formulaire-orientation`) + Footer
- **Adresse complète** (commune, avenue, numéro à Kinshasa), **téléphone direct**, **WhatsApp**, **horaires**, **carte Google Maps**.
- **Formulaire d’orientation** (avec filière pré-sélectionnée) + **Newsletter sobre** (*« Recevez les dates d’ouverture des prochaines sessions »*, sans mention non vérifiée de bourses d’État).
- **Footer propre** avec mentions légales finalisées et politique de confidentialité.

---

## ÉTAPE 4 — 6. PLAN D’ACTION PRIORISÉ

### Phase 1 : Urgent — Sécurité & Blocages de crédibilité (2 à 3 jours)
1. **Corriger `/mentions-legales`** : retirer le bandeau d’avertissement « avant mise en production » et renseigner l’adresse complète à Kinshasa, le téléphone, le directeur de publication et l’hébergeur.
2. **Corriger le certificat démo `CERT-2026-00001`** : remplacer le hash SHA-256 vide (`e3b0c44...`) par une empreinte réelle ; ajouter un rate-limiter strict sur `GET /api/certification/verifier/:numeroSerie` et masquer la moyenne générale sur la réponse publique.
3. **Mettre à jour les dépendances vulnérables** (`npm audit fix` / mise à jour Angular 21.2.x et paquets backend critiques `proxy-addr`, `cross-spawn`, `multer`, `body-parser`).
4. **Sécuriser le stockage JWT** : ne plus stocker l’`accessToken` dans `localStorage` ; le conserver en mémoire et utiliser le cookie `HttpOnly` pour le refresh.
5. **Corriger les liens cassés du tunnel candidat** :
   - Brancher `(click)="postulerFormation(formation, $event)"` sur les cartes de formations au lieu de `routerLink="/login"`.
   - Faire pointer le CTA d’admission vers `#formulaire-orientation` au lieu de `/candidature` (qui rejette vers `/login`).

### Phase 2 : Corrections rapides — UX, UI & Cohérence (2 à 3 jours)
1. **Synchroniser les chiffres et promesses** : aligner le compteur de filières sur les données réelles, retirer la mention « bourses d’État » de la newsletter, afficher les tarifs ou renvoyer explicitement vers un devis sur les cartes formations.
2. **Nettoyer les grilles et overlays mobiles** : adapter les grilles de témoignages/actualités/partenaires au nombre réel d’items (ou masquer si `< 2`), et réduire les boutons flottants mobiles à 1 seul élément non bloquant.
3. **Corriger l’accessibilité** : remplacer `<span (click)>` et `<div (click)>` par des `<button type="button">` ; corriger le message d’erreur SVG dans `landing.controller.ts`.
4. **Ajouter le rate-limiter sur `/api/landing/newsletter`** dans `main.ts`.

### Phase 3 : Refonte de fond — Architecture, SEO & Conversion (1 à 2 semaines)
1. **Refactoriser `LandingComponent`** (1 531 lignes TS / 1 620 lignes HTML) en sous-composants autonomes (`LandingCatalog`, `LandingVerify`, `LandingAdmission`, `LandingFaq`, `LandingContact`, `LandingFooter`) et supprimer le code mort (`sliderTimer` 60 ms).
2. **Activer le pré-rendu (SSR / Prerender Angular)** sur les routes publiques et ajouter les services `Title` et `Meta` par route (`/certificats/verifier`, `/mentions-legales`, `/confidentialite`, `/login`).
3. **Optimiser les médias et flux réseau** : convertir les logos en WebP/SVG légers, supprimer le polling 45s redondant lorsque le flux SSE est connecté.
4. **Ajouter un flux « Mot de passe oublié »** sur `/login` et tester l’ensemble du parcours sur Chrome (1440px, 768px, 375px) avec vérification visuelle et Lighthouse.

---

## Addendum — état des mesures de sécurité

Les constats de sécurité ci-dessus décrivent l’état observé pendant l’audit initial. Les correctifs de code ci-dessous ont depuis été appliqués :

- Les répertoires d’uploads ne sont plus publiés en bloc. Les pièces de candidature, du dossier apprenant, les soumissions de devoirs et les PDF de certificats passent par des routes authentifiées avec vérification des droits.
- Les liens de fichiers retournés aux interfaces sont des routes API protégées, y compris pour les anciens objets référencés dans la base. Les deux intercepteurs Angular limitent l’envoi et le renouvellement du JWT à l’origine et au chemin de l’API configurée.
- La vérification publique d’un certificat ne renvoie plus que son numéro de série et sa date d’émission. Les PDF sont servis par des routes protégées.
- Le JWT d’accès est conservé en mémoire côté navigateur plutôt que dans `localStorage`.
- Angular a été mis à jour vers `21.2.28`. `npm audit --omit=dev` frontend ne signale plus de vulnérabilité.

### Validation de code

- Backend : compilation réussie ; 12 suites et 86 tests réussis.
- Frontend : compilation réussie ; 2 suites et 9 tests réussis.

### Actions encore indispensables avant de déclarer la sécurité opérationnelle

1. **Révoquer et renouveler la clé secrète Supabase** qui a été exposée dans une sortie de diagnostic antérieure. Elle doit être considérée compromise ; ne pas la recopier dans ce rapport.
2. **Vérifier dans Supabase que le bucket privé est effectivement privé**, que la clé publique ne peut pas lire les objets sensibles et que les permissions/RLS sont conformes.
3. **Migrer puis supprimer les anciens objets sensibles du bucket public** (notamment dossiers, candidatures, justificatifs, devoirs et certificats). Le code masque désormais leurs URL dans l’application, mais ne peut pas empêcher l’accès direct tant que ces copies restent publiques.
4. **Planifier la mise à jour majeure de Prisma** : `npm audit --omit=dev` backend signale encore 4 vulnérabilités élevées transitives (`effect` et `mysql2`). La correction proposée implique Prisma 8.0.1, donc une migration majeure qui doit être planifiée et testée séparément. Aucun `--force` n’a été appliqué au backend.
5. Le rapport complet des dépendances frontend inclut encore des vulnérabilités de développement ; elles ne sont pas présentes dans l’audit de production (`--omit=dev`) et doivent être traitées lors de la mise à jour compatible de la chaîne de build Angular.
