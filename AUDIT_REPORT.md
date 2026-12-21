# AUDIT COMPLET — Vitalis Center EUP

**Date** : 21 décembre 2026  
**Périmètre** : Landing page (`/`), toutes ses sections, et pages publiques liées (`/login`, `/register`, `/certificats/verifier`, `/certificats/verifier/:numeroSerie`, page `404`), ainsi que les API backend et configurations Nginx/Docker/CI directement liées.  
**Mode** : Lecture seule — **aucun fichier du code source n’a été modifié**. Tests locaux et non destructifs uniquement.

> **Note de transparence sur la vérification visuelle**  
> Le sous-agent `browser` via Chrome DevTools MCP n’a pas pu se connecter (absence du fichier `DevToolsActivePort`). Le rendu réel a donc été vérifié et capturé en local avec **Chrome headless** (`frontend/dist/frontend/browser` compilé via `npm.cmd --prefix frontend run build`) sur ordinateur (`1440×900` et pleine page `1440×8600`), sur mobile (`390×844` via iframe de largeur contrainte), ainsi que sur `/login`, `/register`, `/certificats/verifier` et `/page-inexistante`. L’API backend et PostgreSQL n’étant pas actifs localement lors de la capture, le rendu reflète fidèlement le comportement réel de repli hors ligne/API indisponible.  
> **Captures enregistrées** :
> - [landing-desktop.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/landing-desktop.png)
> - [landing-desktop-full.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/landing-desktop-full.png)
> - [landing-mobile-390.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/landing-mobile-390.png)
> - [login-desktop.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/login-desktop.png)
> - [register-desktop.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/register-desktop.png)
> - [verify-desktop.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/verify-desktop.png)
> - [notfound-desktop.png](file:///C:/Users/bahat/.gemini/antigravity/brain/f458dd68-b341-4155-9078-67b8fc924e7a/scratch/shots/notfound-desktop.png)

---

## Synthèse exécutive — Les 5 principales causes de l’impression « non professionnelle »

Franchement, l’application a une **bonne base technique backend** (NestJS 11, Prisma, bcrypt 12 rounds, JWT typé access/refresh, verrouillage DB, guards multi-tenant). **Mais la vitrine publique donne immédiatement l’impression d’une maquette générée par IA et non terminée**, pour 5 raisons majeures :

1. **Contenus visuels factices, générés par IA et parfois juridiquement risqués** :
   - Les **logos partenaires** (`rawbank.png`, `vodacom.png`, `gecamines.png`, `snel.png`, `tmb.png`, `airtel.png`, `regideso.png`, 1,1 à 2,3 Ko chacun) sont de simples **rectangles gris contenant du texte tapé en police générique**, affichés en plus à ~39 % d’opacité effective (`opacity-65 × opacity-60` + `grayscale`).
   - Les **photos des formateurs et des lauréats** (`formateur-1.jpg`, `grace-mutombo.jpg`, etc., 3,9 à 12 Ko) sont des **disques de couleur avec deux initiales blanches (`JM`, `FD`, `PT`, `GM`, `CL`, `EN`)**.
   - Les **visuels d’actualités** (`actu-*.jpg`) sont des **grilles colorées synthétiques dont le texte déborde et est coupé à droite** (`...Registre Séc`, `...Session 2`, `...pour l'Ins`, `...par Compétence`), recouvertes en plus par un **second titre blanc** en HTML → collision texte sur texte illisible (visible sur `landing-desktop-full.png`).
   - Les **images du campus** (`public/assets/campus/*.webp`) sont **générées par IA** et contiennent des erreurs rédhibitoires : `centre-examen-desktop.webp` affiche une banderole **« INSTITUT NATIONAL DE PRÉPARATION PROFESSIONNELLE (INPP) - KINSHASA »** (une autre institution publique congolaise !), `atelier-energie-desktop.webp` affiche des gilets **« VTC KINSHASA »** et du texte illisible, `salle-conferences-desktop.webp` affiche une plaque murale en charabia (`BOISNAAA FAOTTETAOI DOCATOBAC EXCELLENCE`) et un écran `CIOS CNOY`.

2. **Allégations et preuves sociales non vérifiées / trompeuses** :
   - Badge **« QR & Blockchain »** (`landing.component.html:415-416`) alors qu’aucune blockchain n’existe dans le projet (seulement un hash `SHA-256` dans `certification.service.ts:102-104`).
   - **« (48 avis) »** codé en dur sur *chaque* formation (`landing.component.html:586`), note **`4.9` ou `4.7`** calculée fictivement selon `aLaUne` (`landing.component.ts:1301-1303`), **`+18% en 2026`** codé en dur (`landing.component.html:355-356`), étoiles **`★★★★★`** codées en dur (`landing.component.html:1077`) au lieu d’utiliser `t.note`.
   - **Témoignages, formateurs et partenaires pré-remplis en dur** dans `landing.component.ts:615-688` et `landing.service.ts:1708-1809` (ex. Rawbank, Vodacom, Gécamines, SNEL, TMB, Airtel, REGIDESO — avec des URLs de logos supposées comme `https://rawbank.com/logo.png`).
   - **Contradiction directe sur le chiffre `94%`** : appelé « Taux d’insertion professionnelle » dans le Hero (`landing-hero.component.html:190`), puis « Taux de Réussite » 200 px plus bas (`landing.component.html:381`).

3. **Bugs visibles de mise en page, de CSS et de lisibilité (cassent la crédibilité en 2 secondes)** :
   - **Breakpoint `xs:` inexistant** en Tailwind v4 (`styles.css` ne définit pas `--breakpoint-xs`). Résultat : **même en 1440px**, le bouton principal du header affiche **« Accès »** au lieu de « Connexion / Espace » (`landing.component.html:136-137`) et la topbar affiche **« Vérifier »** au lieu de « Vérifier un certificat » (`landing.component.html:42-43`).
   - **Titres `<h2>` noirs sur fond bleu nuit** : `styles.css:185-193` force `color: var(--texte)` (`#1B1D1F`) sur tous les `<h2>`. Dans `#verifier` (`landing.component.html:1680`) et `#video-institutionnelle` (`landing.component.html:820`), `text-white` manque → contraste **1,98:1** sur `#124F80` (visible sur `landing-desktop-full.png`).
   - **CTA mobile flottant cassé** (`landing-mobile-390.png`) : texte tronqué (`POSTULER POUR LA SES...`) doublé d’un bouton `Candidater` interne, qui **masque les chiffres clés `94%` et `1200+`** dès l’ouverture.
   - **Moitié droite du Hero complètement vide** sur desktop (`landing-desktop.png`), **grille d’actualités 3 colonnes avec 4 cartes** (1 orpheline).
   - **Page `/certificats/verifier` sans accents français** partout (`Verification Publique Officielle`, `Verifier l'Authenticite`, `delivre`, `reserves`, `securisee`...) et pied de page à **1,39:1** de contraste (`text-[#D7DBDE]` sur blanc).

4. **Redondance excessive et structure « catalogue de blocs IA »** :
   - Les mêmes 3 chiffres (`94%`, `1200+`, `100%`) sont répétés **2 fois** d’affilée (Hero + section `#impact-stats`). Les 3 promesses du Hero sont répétées **3 fois** (chiffres + coches vertes + micro-badges frosted glass).
   - La tutelle « RDC · Ministère de la Formation Professionnelle » apparaît en double (topbar + pilule Hero).
   - **33 couleurs hexadécimales** différentes dans les templates de la landing, **9 styles de `border-radius`**, **58 occurrences de micro-texte < 12 px** (`8.5px` à `11.5px`), **28 animations** (`animate-ping`, `animate-pulse`, shimmer, laser scan, ken burns, 3 marquees simultanés).
   - **Pages liées incohérentes** : `/register` n’affiche même pas le logo Vitalis (icône de livre bleu + emojis `🏛️` et `📋`), `/login` utilise l’emoji `💡`, la 404 utilise `📄` et renvoie vers `/dashboard` (qui redirige un visiteur public vers `/login` !).

5. **Problèmes techniques, sécurité et SEO en production** :
   - **CSP bloquante en production** (`frontend/nginx.conf:18`) : aucune directive `frame-src` (donc Google Maps et YouTube/Vimeo sont bloqués par `default-src 'self'`), et `script-src 'self'` bloque le script inline de `index.html:15-17` et celui de `public/404.html:15-22`.
   - **Exposition de donnée personnelle (PII / RGPD)** : `GET /api/certification/verifier/:numeroSerie` (`@Public()`) retourne `utilisateur.email` en JSON (`certification.service.ts:192-205`).
   - **Fichiers logos démesurés** : `logo-vitalis.svg` pèse **1,2 Mo** (c’est un PNG base64 `1536×1438` encapsulé dans un `<svg>` !) et `logo-vitalis.png` pèse **901 Ko**.
   - **Tests en échec** : backend **3 tests KO / 80** (`landing.service.spec.ts`), frontend **2 tests KO / 9** (`app.spec.ts`), et `ng test` / `jest` échouent dans la CI actuelle uniquement si bloquants (en plus `npm audit` et `lint` sont neutralisés avec `|| true` dans `.github/workflows/ci.yml:38,41,79`).
   - **Absence totale de `robots.txt`, `sitemap.xml`, `og-image.png`** et d’adresses/téléphones réels (`contactTelephone: '+243 ...'`).

---

## Phase 1 : Audit détaillé (7 axes)

### 1. Aspect « généré par IA »
- **Effets à la mode sans justification** : `backdrop-blur-md`/`xl`, badges « frosted glass » (`landing-hero.component.html:240-261`), effet `shimmer-badge` sur le badge `EUP` (`landing.component.html:72`) et sur `Vérification Publique` (`landing.component.html:1676`), barre de scan laser (`styles.css:880-889`), 28 occurrences `animate-*`, 3 bandeaux défilants (`marquee-container`) dont un `FLASH INFO` rouge clignotant (`landing.component.html:1135`) qui fait site d’actualités sensationnaliste plutôt qu’institution d’État.
- **Emojis utilisés en guise d’icônes** :
  - `landing.component.html:557-558` : `📊`, `⚙️`, `💻`
  - `landing.component.html:589, 597` : `🔥`, `⭐`
  - `landing.component.html:1782` : `💬`
  - `landing.component.ts:547-551, 1307, 1320` : `💡`, `📬`, `🤝`, `📚`, `🏛️`, `🔥`, `📚`
  - `login.component.html:72` : `💡`
  - `register.component.ts:32, 43` : `🏛️`, `📋`
  - `not-found.component.ts:10` : `📄`
  - `toast.component.ts:14` : `✅`, `⚠️`, `ℹ️`
  - `landing.service.ts:1611-1641` : `🏢`, `🌐`, `⚡`, `💼`, `🛡️`, `🌱`
- **Cartes identiques répétées** :
  - 4 cartes stats → 4 cartes « Pourquoi choisir » → 3 cartes « APC » → 3 cartes « Formateurs » → 4 cartes « Admission » → 6 cartes « Secteurs » (toutes avec **la même icône d’immeuble SVG**, `landing.component.html:986-989`) → 3 cartes « Témoignages ».
  - **7 sections consécutives** en grilles de cartes quasi identiques, sans respiration éditoriale ni asymétrie maîtrisée.
- **Slogans creux / emphase excessive** : « Excellence », « Prestige Mondial », « Formateurs d’élite », « étape historique », « Sans équivoque », « insertion professionnelle garantie » (`landing.service.ts:1514` — promesse intenable juridiquement !).
- **Faux contenus et images IA** :
  - `public/assets/campus/centre-examen-desktop.webp` (banderole **INPP — Kinshasa** !), `atelier-energie-desktop.webp` (`VTC KINSHASA` + charabia), `salle-conferences-desktop.webp` (`BOISNAAA...` + `CIOS CNOY`), `lab-informatique-desktop.webp` (rendu IA/stock générique).
  - `public/assets/partenaires/*.png` (7 rectangles texte synthétiques).
  - `public/assets/formateurs/*.jpg` et `public/assets/temoignages/*.jpg` (cercles d’initiales).
  - `public/assets/actualites/*.jpg` (grilles colorées au texte tronqué).
  - Fallbacks Unsplash codés en dur (`landing.component.html:1330, 1409` ; `landing.service.ts:1720-1852`).

### 2. UX (clarté en 5 secondes, parcours, navigation, formulaires, erreurs)
- **Clarté en 5 secondes** : on comprend *« centre de formation professionnelle agréé en RDC »*, mais pas **quelle formation concrète**, **quel prix/financement**, **quelle adresse exacte à Kinshasa**, ni **quand démarre la prochaine session** (seulement « Session 2026 »).
- **Catalogue vide trompeur** : lorsque l’API backend est injoignable ou ne renvoie rien, la section `#formations` affiche *« Aucune formation ne correspond à votre recherche. Réinitialiser les filtres »* (`landing.component.html:524-530`) — alors que l’utilisateur n’a saisi aucun filtre !
- **Culs-de-sac et incohérences de parcours** :
  - Sur la landing, « Postuler pour la Session 2026 » envoie vers `#formulaire-orientation` (formulaire de contact), tandis que « Accéder aux candidatures » (`landing.component.html:955`) renvoie vers `/candidature` → redirigé vers `/apprenant/candidatures` → bloqué par `apprenantGuard` → **renvoyé vers `/login`** sans message explicatif.
  - « Postuler à cette session » sur une carte formation (`landing.component.html:634`) passe `?formation=<id>` à `/login`, **mais `LoginComponent` ne lit jamais `queryParams`** ! Le choix est perdu.
  - `/register` (`register.component.ts:38-48`) dit « Adressez-vous au secrétariat » mais **ne donne ni adresse, ni téléphone, ni email, ni lien vers `#contact`**.
  - `/login` n’offre ni « Mot de passe oublié ? », ni bouton retour vers l’accueil clairement identifié, ni bascule d’affichage du mot de passe.
  - La page `404` (`not-found.component.ts:13`) propose « Retour au tableau de bord » (`/dashboard`) au lieu de l’accueil public (`/`).
- **Navigation desktop tronquée** : dans le header (`landing.component.html:92-115`), 4 liens (`Pourquoi Vitalis`, `Pédagogie`, `Écosystème`, `FAQ`) sont cachés sous `2xl:` (`1536px`) et le menu complet disparaît sous `xl:` (`1280px`). Sur un laptop `1366×768` ou `1440×900`, un visiteur ne voit que 6 liens sur 10 sans savoir qu’un autre contenu existe.
- **Erreurs et retours** : `envoyerContact()` (`landing.component.ts:1567-1585`) affiche un message d’erreur générique (`Erreur lors de l'envoi de votre demande.`) sans indiquer le champ invalide ni la cause (ex. téléphone invalide ou rate limit 429). En revanche, `landing.service.ts` et le bouton Brochure gèrent correctement l’état `disabled` et le loader.
- **Badge « Système en ligne » mensonger** : sur `/certificats/verifier` (`verify.component.ts:42-45`), la pastille verte « Système en ligne » est statique en HTML, même quand le backend est hors ligne.

### 3. UI et accessibilité (WCAG 2.2 AA)
- **Contrastes mesurés (ratio WCAG minimum : 4,5:1 texte normal, 3:1 grand texte/UI)** :
  | Paire couleur | Ratio exact | Verdict AA | Emplacement |
  |---|---|---|---|
  | `#1B1D1F` sur `#124F80` | **1,98:1** | ÉCHEC CRITIQUE | `landing.component.html:1680` (`<h2>` section `#verifier`, confirmé en capture) |
  | `#D7DBDE` sur `#FFFFFF` | **1,39:1** | ÉCHEC CRITIQUE | `verify.component.ts:227` (footer SHA-256) |
  | `#F0791E` sur `#FDECDD` | **2,44:1** | ÉCHEC | Badge `EUP` (`landing.component.html:72`, `login.component.html:18`) & badge vedette (`landing.component.html:596`) |
  | `#F0791E` sur `#FDF0E6` | **2,52:1** | ÉCHEC | Carte taux de réussite (`landing.component.html:375`) |
  | `slate-400` sur `#FFFFFF` | **2,56:1** | ÉCHEC | Code formation (`landing.component.html:602`), indicateur pause (`1275`) |
  | `#9AA1A8` sur `#FFFFFF` | **2,61:1** | ÉCHEC | Promo témoignage (`1098`), labels/footer (`verify.component.ts:135-166, 224`) |
  | `#C8902A` sur `#FFFFFF` | **2,81:1** | ÉCHEC | Eyebrow « Paroles de Nos Lauréats » (`1064`), nom entreprise (`1096`) |
  | `#FFFFFF` sur `#F0791E` | **2,82:1** | ÉCHEC | Boutons CTA orange (`1703, 1809, 1962`), badge `Vérification Publique` (`1676`) |
  | `#2AA9A0` sur `#FFFFFF` | **2,88:1** | ÉCHEC | Sous-titre menu mobile (`164`), temps lecture modale (`1547`) |
  | `#2AA9A0` sur `#124F80` | **2,96:1** | ÉCHEC | `Aut. N°CFP...` dans la topbar (`landing.component.html:46`) |
  | `#F0791E` sur `#124F80` | **3,04:1** | ÉCHEC | Lien `Vérifier` topbar (`37`), `REGISTRE OFFICIEL...` (`verify.component.ts:27`) |
  | `#071527` sur `#C8902A` | **6,53:1** | OK | Bouton principal Hero (`landing-hero.component.html:134`) |
  | `#124F80` sur `#FFFFFF` | **8,55:1** | OK | Titres & liens foncés |
- **Micro-typographie** : **58 occurrences** de texte inférieur à `12px` (`text-[8.5px]`, `text-[9px]`, `text-[10px]` ×22, `text-[10.5px]` ×3, `text-[11px]` ×30, `text-[11.5px]` ×1).
- **Incohérence de système visuel** : **33 couleurs hexadécimales** différentes dans les templates de la landing ; **9 rayons de bordure** (`rounded-2xs`, `rounded-xs`, `rounded`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full`, `rounded-r`, `rounded-b`).
- **Typographie H1 incohérente entre pages** : `Playfair Display` sur la landing et `/register`, mais `Public Sans` sur `/login` et `/certificats/verifier`.
- **Formulaires & attributs WCAG** :
  - `landing.component.html:1885, 1890, 1912, 1919` : 4 balises `<label>` sans attribut `for=` ni `id=` sur les champs correspondants (`nom`, `telephone`, `message`, `email`).
  - `verify.component.ts:72` : `<label>` sans `for=` ni `id=` sur l’input `searchInput`.
  - `landing.component.html:543-546` : attributs **en double** `alt=` + `[alt]=` et `title=` + `[title]=` (même chose ligne `761` et dans `landing-hero.component.html:62-63`).
  - `landing.component.html:1180, 1329, 1408, 1502` et `landing-hero.component.html:63` : usage de `alt` + `title` redondants.
  - Modales (`showCredentialsModal`, `selectedArticle`, `videoModalOpen`) : pas de gestion de **focus trap**, ni de retour de focus à la fermeture, et `Escape` ne ferme pas `showCredentialsModal` (`landing.component.ts:821-829` ne gère que `videoModalOpen` et `selectedArticle`).
  - Menu mobile (`landing.component.html:142-144`) : bouton hamburger sans `[attr.aria-expanded]="mobileMenuOpen"`.
  - Barre `.barre` sous le titre de `/certificats/verifier` (`verify.component.ts:62`) : invisible (`scaleX(0)`) car aucun `IntersectionObserver` ne pose `.visible` hors de `LandingComponent`.
  - **Mobile (`390×844`)** : CTA flottant en bas tronqué et qui recouvre `94%` et `1200+` (`landing-mobile-390.png`). De plus, ce CTA est affiché *simultanément* avec le bouton principal identique du Hero.
  - **Zones tactiles** : bouton `✕` de réinitialisation (`landing.component.html:492`), bouton copier agrément (`284`), liens topbar (`36`) et boutons flèches carrousel Hero `w-7 h-7` (`28px`) sont sous le seuil recommandé WCAG 2.2 AA (`44×44px` idéal, `24×24px` minimum strict avec espacement).

### 4. Communication et cohérence
- **Orthographe / accents** :
  - `/certificats/verifier` (`verify.component.ts:27, 59, 61, 64, 73, 91, 117, 129, 135, 139, 147, 151, 156, 183-185, 206, 211-213, 225, 228`) : **plus de 25 mots français sans accents** (`Verification`, `Verifier`, `Authenticite`, `delivre`, `Etablissement`, `Certifiee`, `etablissement d'utilite publique`, `Ministere`, `reserves`, `securisee`, `Autorite`).
  - `landing.component.html:358-380` : incohérence de formatage numérique (`1200+` sans séparateur de milliers vs `94 %` avec espace dans stats mais `94%` sans espace dans le Hero).
- **Incohérence de domaine / identité** :
  - `index.html:23, 38, 41, 60, 71` et `landing.component.ts:166` utilisent **`vitalis-center.cd`**.
  - `frontend/src/environments/environment.prod.ts:3`, `backend/src/main.ts:91-92` et `certification.controller.ts:26` utilisent **`vitaliseup.org`**.
  - `README.md:40-44` utilise **`vitalis-center.fr`** (comptes démo).
  - `render.yaml:30` configure `CORS_ORIGIN` sur **`vitalis-center.onrender.com`**.
  - Quatre noms de domaine différents coexistent dans le même dépôt.
- **Informations concrètes manquantes (quoi, pour qui, où, quand, combien)** :
  - **Où ?** Uniquement « Kinshasa, RDC » — aucune adresse physique complète (commune, avenue, numéro).
  - **Téléphone ?** Valeur par défaut **`+243 ...`** (`landing.component.ts:168`, `landing.service.ts:1447`).
  - **Combien ?** Aucune mention de tarifs, frais d’inscription, modalités de paiement ou bourses.
  - **Quand ?** Aucun calendrier précis des rentrées / dates limites (« Session 2026 » sans mois ni date).
  - **Mentions légales / RGPD** : la colonne « Mentions Légales » du footer (`landing.component.html:2011-2020`) ne contient qu’une ligne de copyright — **aucune politique de confidentialité, CGU, ni mentions légales cliquables** (pourtant le site collecte noms, téléphones, emails via contact & newsletter).

### 5. Architecture & qualité logicielle
- **Fichiers monolithiques (maintenabilité dégradée)** :
  - `frontend/src/app/modules/admin-centre/accueil/admin-accueil.component.ts` : **209 Ko** en un seul fichier.
  - `frontend/src/app/modules/admin-centre/utilisateurs/utilisateurs.component.ts` : **136 Ko**.
  - `frontend/src/app/modules/landing/landing.component.html` : **125,5 Ko** (1 963 lignes / 2 156 avec CRLF) + `landing.component.ts` : **71 Ko** (1 640 lignes).
  - `backend/src/modules/pedagogie/pedagogie.service.ts` : **102 Ko**, `apprenant.service.ts` : **92 Ko**, `landing.service.ts` : **74 Ko** (1 863 lignes).
- **Duplication & code mort** :
  - `LandingComponent` (`landing.component.ts:285-382`) duplique entièrement la logique du carrousel Hero déjà extraite dans `LandingHeroComponent` (`landing-hero.component.ts:57-290`), alors que `heroSlides` retourne toujours **1 seul élément** (`landing.component.ts:293-313`).
  - `landing.component.ts:859-860, 1392-1409` : `heroWidgetTransform`, `onMouseMoveHeroWidget`, `onMouseLeaveHeroWidget`, `activeHeroTab` inutilisés.
  - `register.component.ts:65-127` : logique complète d’inscription (`form`, `onSubmit()`, appel réseau `etabService.getPublicList()` au `ngOnInit()`) alors que le formulaire a été supprimé du template.
  - `login.component.ts:21-22, 44-66` : état `notificationMessage` / `notificationType` mort (commenté dans `login.component.html:28`), et `console.log` de debug en prod (`login.component.ts:56`, `error.interceptor.ts:17,25,30`, `landing.component.ts:726,733`).
  - Double source de vérité WhatsApp (`whatsappWidget`, `settings.whatsappActif`, polling 45s + SSE + BroadcastChannel + `retirerFabWhatsapp()` manipulant le DOM en direct).
- **Tests en échec** :
  - **Backend (`npm.cmd --prefix backend test`)** : **1 suite KO / 12 — 3 tests KO / 80** dans `backend/src/modules/landing/landing.service.spec.ts` (`should return settings`, `expose le widget public...`, `révoque heroImageDroitConfirme...`).
  - **Frontend (`npm.cmd --prefix frontend test -- --watch=false`)** : **1 suite KO / 2 — 2 tests KO / 9** dans `frontend/src/app/app.spec.ts` (`localStorage.getItem` non disponible sous Node/jsdom sans mock).
  - **Couverture** : seulement **2 fichiers de test** dans tout le frontend (`app.spec.ts` et `campus-display-list.spec.ts`).
- **CI permissive** (`.github/workflows/ci.yml`) : `npm audit --audit-level=high || true` (lignes 38 et 79) et `npm run lint || true` (ligne 41) masquent les échecs ; les tests frontend (`ng test`) ne sont même pas lancés en CI.

### 6. Sécurité (OWASP Top 10 : 2025)
- **Points positifs vérifiés** : `bcrypt` 12 rounds (`utilisateurs.service.ts:131, 496, 733, 1207`), JWT typé `access` (15m) / `refresh` (7j) avec rejet explicite du refresh token comme access token (`jwt.strategy.ts:40-42`), verrouillage DB après 5 échecs / 15 min (`utilisateurs.service.ts:68-90`), `ValidationPipe` strict documenté, `ParseUUIDPipe`, honeypot contact, rate limiting global/auth/contact (`main.ts:76-195`).
- **Constats réels à corriger** :
  1. **A02 — Security Misconfiguration (CSP bloquante & incomplète)** : `frontend/nginx.conf:18` n’a **pas de `frame-src`** (bloque Google Maps, YouTube, Vimeo sous `default-src 'self'`). À l’inverse, `index.html:15-17` et `public/404.html:15-22` contiennent des **`<script>` inline** bloqués par `script-src 'self'`.
  2. **A01 / RGPD — Exposition de données personnelles sur endpoint public** : `GET /api/certification/verifier/:numeroSerie` (`@Public()`) retourne `utilisateur.email` dans la réponse JSON (`backend/src/modules/certification/certification.service.ts:192-205`), alors que l’interface n’affiche que nom/prénom.
  3. **A05 — Injection / DomSanitizer contourné sans liste blanche** : `landing.component.ts:751` (`videoPresentationSafeUrl`) et `landing.component.ts:1602` (`safeMapUrl`) appellent `bypassSecurityTrustResourceUrl()` sur des URLs provenant de la base de données sans vérifier ni le schéma (`https:`) ni les domaines autorisés (`youtube-nocookie.com`, `player.vimeo.com`, `maps.google.com`, `www.google.com/maps`).
  4. **A05 — Upload SVG & validation magic-bytes incomplète** : `landing.controller.ts:53` accepte `image/svg+xml`, et `storage.service.ts:108` retourne `true` par défaut pour tout type MIME non explicitement testé (dont SVG, WebM, OGG). Bien que `/uploads/` envoie une CSP `sandbox` (`main.ts:217`), un SVG malveillant pourrait être servi via CDN externe (Supabase/S3) si non assaini.
  5. **A05 — Reverse tabnabbing** : `landing.component.html:1599` ouvre `selectedArticle.videoUrl` avec `target="_blank"` **sans `rel="noopener noreferrer"`**.
  6. **A05 — `innerHTML` direct** : `landing.component.ts:1320` utilise `container.innerHTML = ...` (contenu actuellement statique, mais mauvaise pratique — à remplacer par du template Angular).
  7. **A04 — Exposition de `token` JWT en query param SSE** : `jwt.strategy.ts:26-31` lit `?token=` dans l’URL sur les routes contenant `sse` (risque de journalisation dans les logs reverse proxy / navigateur). À noter : `SECURITY_CHECKLIST.md:60` affirme pourtant « Removed URL query parameter extraction » — **contradiction documentaire !**
  8. **A04 / A07 — Stockage JWT dans `localStorage`** (`auth.service.ts:26, 54, 160-161`) : exposé à tout XSS éventuel (préférer cookie `HttpOnly; Secure; SameSite=Lax` pour le refresh token).
  9. **A06 — Dépendances non bloquées en CI** : `npm audit` neutralisé (`|| true`). *(Audit réseau `npm audit` en direct non exécuté : environnement sandbox sans accès réseau.)*
  10. **A08 — Intégrité QR Brochure PDF** : `landing.controller.ts:115` construit le QR code de la brochure officielle depuis les headers client `Origin`/`Referer`/`Host` (risque de *QR poisoning* si envoyé sans garde-fou d’allowlist), contrairement à `certification.controller.ts:23-26` qui a déjà été durci.
  11. **A09 / Données sensibles** : `README.md:36-44` expose en clair un mot de passe de compte démo générique (`Vitalis2025!`) — à vérifier qu’aucun compte actif en production ne l’utilise.
  12. **A05 — Validation DTO incomplète** : `UpdateLandingSettingsDto` (`backend/src/modules/landing/dto/landing.dto.ts:82-398`) laisse `heroImage`, `heroImageMobile`, `videoPresentationUrl`, `mapEmbedUrl`, `socialLinkedin/Facebook/Youtube`, `contactEmail` sans `@IsUrl()` / `@IsEmail()` / `@IsSafeMediaUrl()`, et `CreateLandingSectionDto` / `UpdateLandingActualiteDto` acceptent `id`, `createdAt`, `updatedAt` en entrée.
  13. **A05 — Injection/redirection dans `spa_redirect`** : `public/404.html:20` et `app.ts:23-26` passent `sessionStorage.getItem('spa_redirect')` à `router.navigateByUrl(redirect)` sans vérifier qu’il commence par `/`.
  14. **A10 — Gestion des erreurs côté `loadMe()` / `AuthInterceptor`** : `error.interceptor.ts:7` utilise un booléen global `isRefreshing` sans file d’attente (`BehaviorSubject`) : si plusieurs requêtes reçoivent `401` en même temps, seule la première tente un refresh et les autres échouent silencieusement.

### 7. Performance et référencement (SEO)
- **Poids du logo critique** :
  - `frontend/public/assets/logo-vitalis.svg` = **1 202 651 octets (1,20 Mo)** — en réalité un PNG `1536×1438` encodé en base64 dans un wrapper `<svg>` ! Utilisé comme favicon (`index.html:31`).
  - `frontend/public/assets/logo-vitalis.png` = **901 539 octets (901 Ko)** — chargé dans le header, la modale d’agrément, le footer, `/login`, `/certificats/verifier` pour un affichage de `32–44 px` de haut ! (Un logo optimisé doit peser **5 à 25 Ko**.)
- **Images campus brutes lourdes** : bien que des variantes `.webp` existent (`90–136 Ko`), les originaux `.jpg` de **826 à 960 Ko** chacun restent dans `public/assets/campus/` (déployés inutilement).
- **Bundle frontend** : `npm.cmd --prefix frontend run build` réussit avec un initial de **458,84 Ko brut (106,14 Ko transféré)** et `landing-component` en lazy chunk de **188,33 Ko brut (39,21 Ko transféré)** — acceptable, mais alourdi par le template HTML monolithique de 125 Ko et les polices externes Google Fonts bloquantes (`index.html:28`).
- **Requêtes redondantes sur la landing** : à l’ouverture, `LandingComponent` lance simultanément `getPublicLandingData()` (avec `?_=Date.now()` qui **casse tout cache HTTP/CDN/ETag !** `landing.service.ts:27-29` !), `getWhatsappWidget()` (déjà inclus dans `/public`), ET un flux **SSE permanent** (`/api/landing/public/events`) + un polling toutes les 45 s (`landing.component.ts:993-997`).
- **SEO incomplet / cassé** :
  - **`robots.txt` : ABSENT** (`frontend/public/robots.txt` → `False`).
  - **`sitemap.xml` : ABSENT** (`frontend/public/sitemap.xml` → `False`).
  - **`og-image.png` : ABSENT** (`frontend/public/assets/og-image.png` → `False`, alors que `index.html:41, 51` le référencent !).
  - **Application 100 % CSR (Angular SPA sans SSR ni prerender)** : les moteurs de recherche et aperçus WhatsApp/LinkedIn ne voient qu’un `<app-root></app-root>` vide pour les pages dynamiques (`/certificats/verifier/:numeroSerie`, formations).
  - **Schéma JSON-LD incohérent** (`index.html:54-80`) : `sameAs: []` vide, pas d’adresse de rue, pas de téléphone, domaine `vitalis-center.cd`.
  - **Meta obsolètes** (`index.html:12-14, 18-19`) : `X-UA-Compatible`, `HandheldFriendly`, `MobileOptimized` dépassés.
  - **Attribut `font-size` & balise `meta theme-color`** injectée via inline `<script>` (`index.html:15-17`) alors qu’une simple balise `<meta name="theme-color" content="#071527">` suffit (et n’est pas bloquée par la CSP !).

---

## Phase 2 : Comparaison internationale (5 références reconnues)

| Projet / Organisation | Lien officiel | Ce qu’ils font nettement mieux que Vitalis Center |
|---|---|---|
| **OFPPT & My Way** (Maroc — référence publique francophone en formation professionnelle) | [www.ofppt.ma](https://www.ofppt.ma) / [www.myway.ac.ma](https://www.myway.ac.ma) | Séparation claire entre vitrine institutionnelle (OFPPT) et portail d’orientation/pré-inscription (My Way). Catalogue filtrable par secteur, région, établissement et niveau. Aucune photo factice ni avatar à initiales. Zéro effet gadget (pas de marquee « FLASH INFO » clignotant ni badges « Blockchain »). |
| **AFPA** (France — agence nationale pour la formation professionnelle) | [www.afpa.fr](https://www.afpa.fr) | Parcours guidé dès le haut de page (« Particulier » vs « Entreprise »), moteur de recherche de formations avec durée, modalité, centre et **taux d’accès à l’emploi documenté et sourcé**. Fiches formations détaillées avec **tarifs, financements, prérequis et dates de session réelles**. |
| **TAFE NSW** (Australie — réseau public TVET de référence mondiale) | [www.tafensw.edu.au](https://www.tafensw.edu.au) | Hiérarchie typographique sobre et autoritaire, palette restreinte (1 bleu institutionnel + 1 accent + neutres), **vraies photographies d’ateliers et de stagiaires** en situation réelle, contrastes WCAG impeccables et navigation mobile épurée sans CTA flottant qui masque le contenu. |
| **OpenClassrooms** (France / International — formations certifiantes en ligne) | [openclassrooms.com/fr/paths](https://openclassrooms.com/fr/paths) | Preuves concrètes de reconnaissance légale (niveau RNCP, durée, prérequis, débouchés chiffrés), témoignages sobres et attribués, **zéro répétition des mêmes KPI sur 2 écrans consécutifs**, pages d’authentification cohérentes avec la marque. |
| **Europass Digital Credentials** (Commission européenne — standard de vérification de titres) | [europa.eu/europass — Digital Credentials](https://europa.eu/europass/en/europass-tools/european-digital-credentials) | Langage factuel et rigoureux pour la vérification de certificats (sceau électronique + intégrité du document, **sans utiliser le mot « Blockchain » à tort**), rendu sobre, statuts clairs (« vérifié » / « partiellement vérifié » / « invalide »), accessibilité élevée et zéro exposition de l’email du titulaire. |

---

## Phase 3 : Tableau d’audit consolidé

| Page / Section | Problème | Preuve | Catégorie | Gravité | Solution | Effort |
|---|---|---|---|---|---|---|
| Global / Médias Campus | Images IA avec nom d’une autre institution (**INPP**) et textes charabia (`VTC`, `BOISNAAA...`, `CIOS CNOY`) | `frontend/public/assets/campus/centre-examen-desktop.webp`, `atelier-energie-desktop.webp`, `salle-conferences-desktop.webp`, `lab-informatique-desktop.webp` | MAL FAIT | **Critique** | Retirer immédiatement toutes les images IA et les remplacer par de vraies photos du centre | M |
| Landing / Partenaires | Faux logos (rectangles texte gris) + opacité cumulée ~39 % | `frontend/public/assets/partenaires/*.png` (1,1–2,3 Ko) ; `styles.css:692` + `landing.component.html:1045` | MAL FAIT | **Critique** | Ne publier que des partenaires réellement signataires avec logos vectoriels officiels à pleine lisibilité | M |
| Landing / Formateurs & Témoignages | Faux avatars à initiales (`JM`, `FD`, `PT`, `GM`, `CL`, `EN`) + contenus seedés non vérifiés | `public/assets/formateurs/*.jpg`, `temoignages/*.jpg` ; `landing.component.ts:615-677` ; `landing.service.ts:1708-1793` | MAL FAIT | **Critique** | Remplacer par de vraies photos et profils/témoignages réels (ou masquer les sections tant que non fournis) | M |
| Landing / Actualités | Grilles synthétiques au texte coupé + collision texte sur texte + 1 carte orpheline (4 cartes sur 3 col.) | `public/assets/actualites/*.jpg` ; `landing.component.html:1180-1242, 1401` ; capture `landing-desktop-full.png` | MAL FAIT | **Critique** | Vraies photos sans texte incrusté ; grille `lg:grid-cols-2` ou 3 cartes max | M |
| Landing / `#impact-stats` & `#formations` | Fausses mentions « QR & Blockchain », « (48 avis) », `+18% en 2026`, notes 4.9/4.7 inventées, `★★★★★` en dur | `landing.component.html:355, 415-416, 586, 1077` ; `landing.component.ts:1301-1303` | MAL FAIT | **Critique** | Remplacer par « QR Code & Signature SHA-256 » et supprimer tout chiffre/avis non issu d’une vraie mesure | S |
| Landing / `#verifier` & `#video-institutionnelle` | `<h2>` noir `#1B1D1F` sur fond bleu `#124F80` (**1,98:1**) / `slate-900` | `styles.css:185-193` ; `landing.component.html:820, 1680` ; capture `landing-desktop-full.png` | MAL FAIT | **Critique** | Ajouter `text-white` explicite et corriger les règles `@layer base` | S |
| Sécurité / Nginx CSP | Pas de `frame-src` (bloque Maps/YouTube/Vimeo) ; `<script>` inline bloqués par `script-src 'self'` | `frontend/nginx.conf:18` ; `frontend/src/index.html:15-17` ; `frontend/public/404.html:15-22` | MAL FAIT | **Critique** | Ajouter `frame-src` strict (Google Maps, youtube-nocookie, vimeo) et supprimer le script inline `theme-color` | S |
| Sécurité / Vérif certificat | `GET /api/certification/verifier/:numeroSerie` expose `utilisateur.email` en public (RGPD) | `backend/src/modules/certification/certification.service.ts:202` | MAL FAIT | **Critique** | Retirer `email: true` du `select` public | S |
| Perf / Logo | `logo-vitalis.svg` = 1,20 Mo (PNG base64) et `logo-vitalis.png` = 901 Ko | `frontend/public/assets/logo-vitalis.svg` & `.png` ; `index.html:31-34` | MAL FAIT | **Critique** | Vectoriser proprement le SVG (< 20 Ko) et générer des PNG 32/180/512 px (< 30 Ko) | S |
| Landing / Header & Topbar | Breakpoint `xs:` inexistant → affiche « Accès » et « Vérifier » même en 1440px | `landing.component.html:42-43, 64, 68, 72, 136-137` ; `styles.css` ; capture `landing-desktop.png` | MAL FAIT | **Haute** | Remplacer `xs:` par `sm:`/`md:` (ou définir `--breakpoint-xs: 420px`) et simplifier la navbar | S |
| Landing / Mobile CTA flottant | Double bouton tronqué (« POSTULER POUR LA SES... ») recouvrant `94%` et `1200+` | `landing-hero.component.html:433-455` ; capture `landing-mobile-390.png` | MAL FAIT | **Haute** | N’afficher le CTA flottant qu’après défilement du Hero, avec libellé court unique et `pb-20` sur le footer | S |
| Landing / Hero | Moitié droite vide sur desktop ; double tutelle ; chiffres `94%`/`1200+`/`100%` répétés 2 fois et **contradictoires** (`insertion` vs `réussite`) ; triple répétition des promesses | `landing-hero.component.html:90-261` ; `landing.component.html:336-428` ; capture `landing-desktop.png` | MAL FAIT | **Haute** | Reconstruire un Hero 2 colonnes (texte + vraie photo), 1 seule ligne de tutelle, 1 seul bloc de 3–4 chiffres sourcés | M |
| Landing / `#formations` | Affiche « Aucune formation ne correspond à votre recherche » sans recherche quand l’API échoue | `landing.component.html:524-530` ; capture `landing-desktop-full.png` | MAL FAIT | **Haute** | Distinguer 3 états : chargement (skeleton), erreur API (message + bouton Réessayer), aucun résultat de filtre | S |
| Page `/certificats/verifier` | >25 fautes d’accents ; footer à **1,39:1** ; `.barre` invisible ; pastille « Système en ligne » factice | `verify.component.ts:27, 42-45, 59-64, 73, 129-185, 206-229` ; capture `verify-desktop.png` | MAL FAIT | **Haute** | Corriger tout l’orthographe, relever les contrastes ≥ 4,5:1, supprimer `.barre` dépendante de Landing, vérifier réellement `/health` | S |
| Sécurité / Sanitizer & Brochure QR | `bypassSecurityTrustResourceUrl()` sans allowlist ; QR brochure basé sur `Origin`/`Host` client ; SVG uploadable sans validation stricte | `landing.component.ts:751, 1602` ; `landing.controller.ts:53, 115` ; `storage.service.ts:108` | MAL FAIT | **Haute** | Allowlist stricte d’URLs embed ; `PUBLIC_APP_URL` autoritaire pour brochure ; bloquer/assainir les SVG uploadés | M |
| Sécurité / DTO & SSE | Champs `id`/`createdAt` et URLs non validées dans `UpdateLandingSettingsDto` ; JWT lu en `?token=` SSE | `landing.dto.ts:82-398` ; `jwt.strategy.ts:26-31` ; `SECURITY_CHECKLIST.md:60` | MAL FAIT | **Haute** | Retirer champs techniques des DTO, ajouter `@IsSafeMediaUrl()`/`@IsEmail()`, migrer SSE vers ticket court / cookie `HttpOnly`, corriger `SECURITY_CHECKLIST.md` | M |
| SEO / Déploiement | `robots.txt`, `sitemap.xml`, `og-image.png` absents ; 4 domaines différents (`vitalis-center.cd`, `vitaliseup.org`, `vitalis-center.fr`, `onrender.com`) | `frontend/public/` ; `index.html:23-71` ; `environment.prod.ts:3` ; `main.ts:91` ; `README.md:40` ; `render.yaml:30` | MANQUANT | **Haute** | Unifier le domaine officiel unique, ajouter `robots.txt`, `sitemap.xml`, `og-image.png` (1200×630) | S |
| Légal / Confidentialité | Aucune page Mentions légales, Politique de confidentialité / RGPD, CGU | `landing.component.html:2011-2020` | MANQUANT | **Haute** | Créer `/mentions-legales` et `/confidentialite` et les lier dans le footer et sous les formulaires | M |
| Contenu / Informations concrètes | Pas d’adresse précise, téléphone `+243 ...`, pas de tarifs/financements ni dates de rentrée | `landing.component.ts:165-168` ; `landing.service.ts:1444-1447` | MANQUANT | **Haute** | Renseigner adresse, téléphone, dates de session, tarifs/modalités réels | S |
| Tests & CI | 3 tests backend KO, 2 tests frontend KO ; `npm audit` et `lint` masqués (`\|\| true`) ; `ng test` absent de la CI | `landing.service.spec.ts` ; `app.spec.ts` ; `.github/workflows/ci.yml:38, 41, 79` | MAL FAIT | **Haute** | Réparer les 5 tests KO, activer `ng test` et retirer `\|\| true` en CI | M |
| Pages `/login`, `/register`, `404` | Emojis (`💡`, `🏛️`, `📋`, `📄`) ; `/register` sans logo ni contacts ; `/login` sans « mot de passe oublié » ni retour accueil ; `404` renvoie vers `/dashboard` | `login.component.html:72`, `register.component.ts:20-55`, `not-found.component.ts:10-13` | MAL FAIT | **Moyenne** | Aligner en-tête/logo/typographie, icônes SVG sobres, contacts réels sur `/register`, lien retour `/` sur `/login` et `404` | S |
| UX / Parcours candidature | `?formation=<id>` ignoré par `/login` ; erreurs contact génériques ; pas de gestion `Escape`/focus trap sur modale agrément | `landing.component.html:634` ; `landing.component.ts:821-829, 1580-1583` ; `login.component.ts` | À AMÉLIORER | **Moyenne** | Conserver le contexte de formation, détailler les messages d’erreur DTO, implémenter `Escape` + focus trap sur toutes les modales | M |
| UI / Design System | 33 couleurs hex, 9 styles de `border-radius`, 58 micro-textes `<12px`, 28 animations, 3 marquees, emojis partout | `landing.component.html` ; `landing-hero.component.html` ; `styles.css` | À AMÉLIORER | **Moyenne** | Adopter une charte sobre : 1 primaire, 1 accent, neutres, 2 polices, 1 famille d’icônes (ex. Lucide), rayons et espacements unifiés | L |
| Accessibilité / HTML | 5 `<label>` sans `for=`/`id=` ; `alt`/`title` dupliqués ; bouton hamburger sans `aria-expanded` ; `target="_blank"` sans `noopener` ; contrastes `< 4,5:1` | `landing.component.html:142, 543-546, 761, 1599, 1885-1919` ; `verify.component.ts:72` | MAL FAIT | **Moyenne** | Corriger tous les `for=`/`id=`, supprimer doublons `alt`/`title`, ajouter `aria-expanded` et `rel="noopener noreferrer"` | S |
| Architecture / Maintenabilité | Fichiers monolithiques (209 Ko, 136 Ko, 125 Ko, 102 Ko), code mort Hero dupliqué, `register.component.ts` mort, `console.log` prod, cache-busting `?_=Date.now()` cassant ETag | `admin-accueil.component.ts`, `landing.component.html/.ts`, `register.component.ts`, `landing.service.ts:27-29`, `error.interceptor.ts:7` | À AMÉLIORER | **Moyenne** | Découper `landing` en sous-composants, supprimer le code mort, retirer `?_=Date.now()`, ajouter une file d’attente refresh JWT | L |
| Perf / Assets inutilisés | Originaux `.jpg` campus (826–960 Ko chacun) conservés dans `public/assets/campus/` ; `meta` HTML obsolètes | `frontend/public/assets/campus/*.jpg` ; `index.html:12-14, 18-19` | À AMÉLIORER | **Faible** | Retirer les originaux lourds du dossier `public/` et nettoyer `index.html` | S |
| Architecture / Sécurité mineure | `router.navigateByUrl(spa_redirect)` sans validation de préfixe `/` ; `container.innerHTML` statique | `app.ts:23-26` ; `landing.component.ts:1320` | À AMÉLIORER | **Faible** | Valider `redirect.startsWith('/') && !redirect.startsWith('//')` et remplacer `innerHTML` par du template Angular | S |

---

## Plan d’action classé par priorité

### Priorité P0 — Urgent (Crédibilité, conformité, bugs bloquants)
1. **Retirer immédiatement** les images IA du campus (surtout celle affichant **INPP**), les faux logos partenaires et les faux avatars à initiales ; masquer les sections vides en attendant les vraies photos/conventions.
2. **Supprimer toute allégation non vérifiable** : badge `Blockchain`, `(48 avis)`, `+18% en 2026`, notes `4.9/4.7` fictives, `★★★★★` en dur.
3. **Corriger les bugs visibles immédiats** : `text-white` sur les `<h2>` de `#verifier` et `#video-institutionnelle`, breakpoint `xs:` dans le header/topbar, CTA mobile flottant tronqué qui couvre le Hero, faux message « Aucune formation ne correspond à votre recherche » quand l’API échoue, accents de `/certificats/verifier`, contrastes `< 4,5:1`.
4. **Corriger les failles sécurité/CSP immédiates** : retirer `email: true` de `verifyCertificat()`, ajouter `frame-src` dans `nginx.conf`, supprimer les scripts inline (`index.html`, `404.html`), durcir `bypassSecurityTrustResourceUrl()`, `PUBLIC_APP_URL` pour la brochure PDF et `rel="noopener noreferrer"`.
5. **Optimiser les logos** (`logo-vitalis.svg` de 1,2 Mo → < 20 Ko ; `logo-vitalis.png` de 901 Ko → < 30 Ko).

### Priorité P1 — Court terme (Confiance, SEO, UX cœur)
1. Unifier le **nom de domaine officiel** dans tout le dépôt et créer `robots.txt`, `sitemap.xml`, `og-image.png`.
2. Ajouter les pages **`/mentions-legales`** et **`/confidentialite`**, et compléter les coordonnées réelles (adresse, téléphone, horaires, dates de session, tarifs/financements).
3. Aligner les pages **`/login`**, **`/register`**, **`/certificats/verifier`** et **`404`** (logo, typographie, suppression des emojis, lien retour `/`, vraies infos d’enrôlement, vrai check `/health`).
4. Corriger tous les défauts **WCAG 2.2 AA** (labels `for=`/`id=`, `alt`/`title`, `aria-expanded`, `Escape` + focus trap sur les modales, zones tactiles ≥ 44px, textes ≥ 12px).
5. Réparer les **5 tests unitaires KO** (`landing.service.spec.ts` et `app.spec.ts`) et durcir la CI (`ng test`, retirer `|| true`).

### Priorité P2 — Moyen terme (Refonte UX/UI sobre et professionnelle — Phase 4)
1. Définir une **charte sobre** : 1 couleur principale, 1 couleur d’accent, neutres, 2 polices max, 1 famille d’icônes (ex. Lucide Angular), échelle d’espacements et rayons unifiée.
2. Refaire **l’en-tête** (validation avant/après), puis le **Hero** (2 colonnes, vraie photo, 1 seule tutelle, 1 seul bloc de chiffres sourcés).
3. Refaire section par section en supprimant les répétitions (chiffres dupliqués, marquee des secteurs, `FLASH INFO` rouge clignotant, cartes identiques en série).
4. Réécrire les textes avec des faits concrets (**quoi, pour qui, où, quand, combien**).

### Priorité P3 — Structuration technique & durcissement avancé
1. Découper `landing.component.*`, `admin-accueil.component.ts` (209 Ko), `utilisateurs.component.ts` (136 Ko) et `landing.service.ts` (74 Ko).
2. Supprimer le code mort (`register`, Hero dupliqué, `console.log` prod) et ajouter une file d’attente `refreshToken` dans `error.interceptor.ts`.
3. Migrer le flux SSE vers un mécanisme sans JWT en query string et renforcer `storage.service.ts` / `UpdateLandingSettingsDto`.
4. Retirer `?_=Date.now()` sur `/landing/public` pour réactiver le cache HTTP / ETag.

---

## Point d’arrêt — Validation avant Phase 4

Conformément à vos règles, **je m’arrête ici et aucune modification de code n’a été effectuée**.

Pour lancer la **Phase 4 (Refonte)** dès votre validation, merci de confirmer :
1. Les **priorités validées** (P0 + P1 + P2 ? Ou uniquement la landing page d’abord ?).
2. Les **éléments réels du projet** à fournir (ou l’autorisation explicite de masquer provisoirement les sections concernées tant qu’ils ne sont pas prêts) :
   - **Logo officiel** en vrai fichier vectoriel `.svg` (pas un PNG intégré en base64).
   - **Vraies photos** (campus, ateliers, formateurs, événements réels) avec droit à l’image confirmé.
   - **Chiffres vérifiables et sourcés** (nombre réel de lauréats, taux de réussite/insertion mesuré et période, nombre exact de filières ouvertes).
   - **Partenaires et témoignages réels** autorisés par écrit.
   - **Histoire du projet & infos concrètes** : nom de domaine officiel unique (`vitaliseup.org` ou `vitalis-center.cd` ?), adresse physique complète, numéro de téléphone réel, dates de prochaine session, fourchette de tarifs / bourses / modalités de paiement, et responsable légal pour les mentions légales.
