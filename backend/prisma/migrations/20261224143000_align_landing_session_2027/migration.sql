ALTER TABLE "landing_page_settings"
  ALTER COLUMN "hero_cta_texte" SET DEFAULT 'Postuler pour la Session 2027',
  ALTER COLUMN "cta_sous_titre" SET DEFAULT 'Les inscriptions pour la session 2027 sont actuellement ouvertes.',
  ALTER COLUMN "live_activity_texte" SET DEFAULT 'Inscriptions en cours pour la session 2027',
  ALTER COLUMN "footer_barre_texte" SET DEFAULT 'Vitalis Center (EUP — Établissement d''Utilité Publique) · Système de gestion et certification de la formation professionnelle · Édition 2027';

UPDATE "landing_page_settings"
SET "hero_cta_texte" = 'Postuler pour la Session 2027'
WHERE "hero_cta_texte" = 'Postuler pour la Session 2026';

UPDATE "landing_page_settings"
SET "cta_sous_titre" = 'Les inscriptions pour la session 2027 sont actuellement ouvertes.'
WHERE "cta_sous_titre" = 'Les inscriptions pour la session 2026 sont actuellement ouvertes.';

UPDATE "landing_page_settings"
SET "live_activity_texte" = 'Inscriptions en cours pour la session 2027'
WHERE "live_activity_texte" IN (
  '142 inscrits cette semaine · Session 2026 ouverte',
  'Session d''admission 2026 en cours · 15 filières d''excellence ouvertes'
);

UPDATE "landing_page_settings"
SET "footer_barre_texte" = 'Vitalis Center (EUP — Établissement d''Utilité Publique) · Système de gestion et certification de la formation professionnelle · Édition 2027'
WHERE "footer_barre_texte" = 'Vitalis Center (EUP — Établissement d''Utilité Publique) · Système de gestion et certification de la formation professionnelle · Édition 2026';
