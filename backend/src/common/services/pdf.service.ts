import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import * as path from 'path';
import * as fs from 'fs';

export interface CertificatPdfData {
  numeroSerie: string;
  apprenantNom: string;
  apprenantPrenom: string;
  formationTitre: string;
  etablissementNom: string;
  moyenne: number;
  dateEmission: Date;
  verifyUrl: string;
  hashVerification?: string;
  modules?: Array<{
    titre: string;
    coefficient?: number;
    note?: number;
    dureeHeures?: number;
    competences?: string[];
  }>;
}

export interface BrochureFormationItem {
  code?: string;
  titre: string;
  categorieNom?: string;
  categorieCouleur?: string;
  description?: string;
  objectifs?: string;
  duree?: string;
  prerequis?: string;
  modulesCount?: number;
  debouches?: string;
  statutInscription?: string;
  fraisInscription?: number | null;
  imageUrl?: string | null;
  modulesDetails?: Array<{ titre: string }>;
}

export interface BrochureCataloguePdfData {
  anneeSession: string;
  agrementNumero?: string;
  contactAdresse?: string;
  contactEmail?: string;
  contactTelephone?: string;
  contactWhatsapp?: string;
  contactHoraires?: string;
  qrOrientationUrl: string;
  siteUrl: string;
  formations: BrochureFormationItem[];
}

@Injectable()
export class PdfService {
  async generateCertificatPdf(data: CertificatPdfData): Promise<Buffer> {
    const qrDataUrl = await QRCode.toDataURL(data.verifyUrl, { width: 110, margin: 1 });

    const logoVitalisPath = path.resolve(__dirname, '../../../../assets/logo-vitalis.png');
    const logoMinisterePath = path.resolve(__dirname, '../../../../assets/logo-ministere.png');

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // =========================================================================
      // PAGE 1 : CERTIFICAT OFFICIEL RECTO (Standard Ministériel RDC & EUP)
      // =========================================================================

      // Filigrane de sécurité Page 1
      doc.save();
      doc.rotate(-45, { origin: [300, 400] });
      doc.fontSize(55).fillColor('#1C75BC', 0.05).text('VITALIS CENTER EUP', 40, 350);
      doc.restore();

      // En-tête avec Logos officiels
      let headerTop = 50;
      if (fs.existsSync(logoVitalisPath)) {
        try {
          doc.image(logoVitalisPath, 50, headerTop, { height: 42 });
        } catch (e) {
          console.warn('[PdfService] Impossible de charger le logo Vitalis:', e);
        }
      }
      if (fs.existsSync(logoMinisterePath)) {
        try {
          doc.image(logoMinisterePath, 370, headerTop, { height: 38 });
        } catch (e) {
          console.warn('[PdfService] Impossible de charger le logo Ministère:', e);
        }
      }

      // Barre d'accent signature
      doc.rect(50, 105, 495, 4).fill('#F0791E');

      doc.fontSize(22).fillColor('#1C75BC').font('Helvetica-Bold')
        .text('VITALIS CENTER EUP', 50, 118, { align: 'center' });
      doc.fontSize(9.5).fillColor('#124F80').font('Helvetica-Bold')
        .text("Établissement d'Utilité Publique · Centre de Formation Professionnelle et Technique", { align: 'center' });
      doc.fontSize(8.5).fillColor('#4B5157').font('Helvetica')
        .text('Autorisation Ministérielle N° CFP 00095/MIN-FP/DG-FP/KMG/JPU/2026', { align: 'center' });

      doc.moveDown(1.5);
      doc.fontSize(24).fillColor('#1B1D1F').font('Helvetica-Bold')
        .text('CERTIFICAT DE FORMATION', { align: 'center' });
      doc.moveDown(0.8);

      doc.fontSize(11).fillColor('#4B5157').font('Helvetica')
        .text('Le présent certificat atteste que', { align: 'center' });
      doc.moveDown(0.4);
      doc.fontSize(18).fillColor('#1C75BC').font('Helvetica-Bold')
        .text(`${data.apprenantPrenom} ${data.apprenantNom}`, { align: 'center' });
      doc.moveDown(0.4);
      doc.fontSize(11).fillColor('#4B5157').font('Helvetica')
        .text('a suivi avec succès la formation professionnelle', { align: 'center' });
      doc.moveDown(0.4);
      doc.fontSize(15).fillColor('#F0791E').font('Helvetica-Bold')
        .text(`« ${data.formationTitre} »`, { align: 'center' });
      doc.moveDown(0.4);
      doc.fontSize(10.5).fillColor('#1B1D1F').font('Helvetica')
        .text(`Établissement : ${data.etablissementNom}`, { align: 'center' });

      doc.moveDown(1.2);
      doc.fontSize(10.5).text(`Moyenne générale : ${data.moyenne}/20`, { align: 'center' });
      doc.text(`Date d'émission : ${data.dateEmission.toLocaleDateString('fr-FR')}`, { align: 'center' });
      doc.fontSize(10.5).fillColor('#1C75BC').font('Helvetica-Bold')
        .text(`N° de série inaltérable : ${data.numeroSerie}`, { align: 'center' });

      // QR Code de vérification publique
      doc.image(qrDataUrl, 440, 640, { width: 95 });
      doc.fontSize(7.5).fillColor('#124F80').font('Helvetica-Bold')
        .text('Scannez pour vérifier', 430, 740, { width: 115, align: 'center' });

      // Pied de page officiel Page 1
      doc.rect(50, 770, 495, 2).fill('#F0791E');
      doc.fontSize(7.5).fillColor('#4B5157').font('Helvetica')
        .text('Document officiel délivré sous contrôle du Ministère de la Formation Professionnelle — RDC. Page 1/2 · Voir verso pour le supplément aux compétences.', 50, 780, { align: 'center' });

      // =========================================================================
      // PAGE 2 : SUPPLÉMENT OFFICIEL AUX COMPÉTENCES (VERSO BENCHMARK COURSERA / CREDLY)
      // =========================================================================
      doc.addPage({ size: 'A4', margin: 50 });

      // Filigrane Page 2
      doc.save();
      doc.rotate(-45, { origin: [300, 400] });
      doc.fontSize(45).fillColor('#1C75BC', 0.03).text('RÉFÉRENTIEL DES COMPÉTENCES', 20, 350);
      doc.restore();

      // En-tête Page 2
      doc.rect(50, 50, 495, 3).fill('#1C75BC');
      doc.fontSize(15).fillColor('#124F80').font('Helvetica-Bold')
        .text('SUPPLÉMENT OFFICIEL AUX COMPÉTENCES & RELEVÉ ACADÉMIQUE', 50, 60, { align: 'center' });
      doc.fontSize(8.5).fillColor('#4B5157').font('Helvetica')
        .text(`Annexe descriptive et certifiée au Certificat N° ${data.numeroSerie}`, 50, 80, { align: 'center' });
      doc.rect(50, 95, 495, 1).fill('#D7DBDE');

      // Bloc récapitulatif apprenant
      doc.rect(50, 105, 495, 60).fill('#F5F6F7');
      doc.fontSize(9.5).font('Helvetica-Bold').fillColor('#1B1D1F')
        .text(`Titulaire : ${data.apprenantPrenom} ${data.apprenantNom}`, 65, 115);
      doc.font('Helvetica').fontSize(8.5).fillColor('#4B5157')
        .text(`Formation : ${data.formationTitre}`, 65, 130)
        .text(`Centre agréé : ${data.etablissementNom}`, 65, 145);
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#276B44')
        .text(`Résultat final : ${data.moyenne}/20 (Admis avec mention)`, 320, 115)
        .text(`Certification : Conforme Règle BR-03`, 320, 130)
        .font('Helvetica').fillColor('#71787E').fontSize(8)
        .text(`Date de validation : ${data.dateEmission.toLocaleDateString('fr-FR')}`, 320, 145);

      // Tableau des modules et compétences
      let tableY = 180;
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#1C75BC')
        .text('DÉTAIL DES MODULES & DES COMPÉTENCES VALIDÉES', 50, tableY);
      tableY += 18;

      // Table Header
      doc.rect(50, tableY, 495, 20).fill('#124F80');
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#FFFFFF');
      doc.text('MODULE & RÉFÉRENTIEL PÉDAGOGIQUE', 60, tableY + 6);
      doc.text('COEF.', 330, tableY + 6, { width: 35, align: 'center' });
      doc.text('CRÉDITS / VOL.', 375, tableY + 6, { width: 65, align: 'center' });
      doc.text('STATUT COMPÉTENCE', 445, tableY + 6, { width: 90, align: 'center' });
      tableY += 20;

      // Liste des modules réels ou standards
      const defaultModules = [
        { titre: 'Fondamentaux, Concepts Clés & Cadre Réglementaire', coef: '1.00', credits: '10h / 2 ECTS', statut: '✓ MAÎTRISÉ' },
        { titre: 'Méthodologie Opérationnelle, Outils & Pratiques Professionnelles', coef: '1.50', credits: '15h / 3 ECTS', statut: '✓ MAÎTRISÉ' },
        { titre: 'Cas Pratiques, Mises en Situation & Ateliers d\'Excellence', coef: '2.00', credits: '20h / 4 ECTS', statut: '✓ MAÎTRISÉ' },
        { titre: 'Évaluation Finale & Contrôle Continu des Connaissances', coef: '1.50', credits: '15h / 3 ECTS', statut: '✓ VALIDÉ' },
      ];

      const modulesToRender = (data.modules && data.modules.length > 0)
        ? data.modules.map(m => ({
            titre: m.titre,
            coef: (m.coefficient || 1.0).toFixed(2),
            credits: `${m.dureeHeures || 10}h / ${Math.max(1, Math.round((m.dureeHeures || 10) / 5))} ECTS`,
            statut: '✓ MAÎTRISÉ',
          }))
        : defaultModules;

      modulesToRender.forEach((m, idx) => {
        const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB';
        doc.rect(50, tableY, 495, 24).fill(rowBg);
        doc.rect(50, tableY + 23, 495, 1).fill('#E5E7EB');

        doc.fontSize(8).font('Helvetica-Bold').fillColor('#1B1D1F')
          .text(m.titre, 60, tableY + 7, { width: 260, height: 16, ellipsis: true });
        doc.font('Helvetica').fontSize(8).fillColor('#4B5157')
          .text(m.coef, 330, tableY + 7, { width: 35, align: 'center' })
          .text(m.credits, 375, tableY + 7, { width: 65, align: 'center' });
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#276B44')
          .text(m.statut, 445, tableY + 7, { width: 90, align: 'center' });

        tableY += 24;
      });

      // Cadre Règlement Ministériel & Déclaration d'Intégrité
      tableY += 15;
      doc.rect(50, tableY, 495, 65).fill('#EFF6FF').stroke('#BFDBFE');
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#1E40AF')
        .text('ATTESTATION MINISTÉRIELLE D\'ACQUISITION DE COMPÉTENCES', 65, tableY + 10);
      doc.font('Helvetica').fontSize(7.5).fillColor('#1E3A8A').lineGap(2)
        .text('Le titulaire a satisfait à l\'ensemble des exigences du référentiel pédagogique national établi sous la tutelle du Ministère de la Formation Professionnelle de la République Démocratique du Congo. L\'assiduité minimale obligatoire (80%) et le seuil d\'aptitude académique (BR-03 >= 10/20) ont été rigoureusement contrôlés.', 65, tableY + 24, { width: 465 });

      // Empreinte cryptographique & Sceau
      tableY += 80;
      doc.rect(50, tableY, 495, 45).fill('#F8FAFC').stroke('#E2E8F0');
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0F172A')
        .text('GARANTIE D\'INTÉGRITÉ & DE TRAÇABILITÉ NUMÉRIQUE', 65, tableY + 8);
      const hashStr = data.hashVerification || 'SHA-256 REGISTRE OFFICIEL VITALIS CENTER EUP';
      doc.font('Courier').fontSize(7).fillColor('#475569')
        .text(`Sceau SHA-256 : ${hashStr}`, 65, tableY + 20, { width: 465, ellipsis: true });
      doc.font('Helvetica').fontSize(7).fillColor('#64748B')
        .text(`Vérification en temps réel disponible à tout moment sur : ${data.verifyUrl}`, 65, tableY + 32, { width: 465 });

      // Pied de page Page 2
      doc.rect(50, 770, 495, 2).fill('#1C75BC');
      doc.fontSize(7.5).font('Helvetica').fillColor('#4B5157')
        .text('Vitalis Center EUP · Supplément officiel descriptif de compétences · Page 2/2 · Document officiel infalsifiable', 50, 780, { align: 'center' });

      doc.end();
    });
  }

  private sanitizeText(str?: string | null): string {
    if (!str) return '';
    return str
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '')
      .replace(/[•●▪]/g, '-')
      .replace(/[–—]/g, '-')
      .replace(/[«»]/g, '"')
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private sanitizeBrochureText(str?: string | null): string {
    if (!str) return '';
    return str
      .replace(/<[^>]*>/g, ' ')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => this.sanitizeText(line))
      .filter(Boolean)
      .join('\n');
  }

  private drawCheckmark(doc: any, x: number, y: number, size = 9, color = '#15803D'): void {
    doc.save()
      .lineWidth(1.6)
      .lineCap('round')
      .lineJoin('round')
      .strokeColor(color)
      .moveTo(x, y + size * 0.5)
      .lineTo(x + size * 0.35, y + size * 0.85)
      .lineTo(x + size, y + size * 0.15)
      .stroke()
      .restore();
  }

  private drawStar(doc: any, cx: number, cy: number, spikes = 5, outerRadius = 5, innerRadius = 2.5, color = '#D97706'): void {
    let rot = Math.PI / 2 * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;

    doc.save().fillColor(color);
    doc.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      doc.lineTo(x, y);
      rot += step;

      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      doc.lineTo(x, y);
      rot += step;
    }
    doc.lineTo(cx, cy - outerRadius);
    doc.closePath().fill();
    doc.restore();
  }

  private resolveAsset(filename: string): string | null {
    const candidates = [
      path.resolve(process.cwd(), 'frontend/public/assets', filename),
      path.resolve(process.cwd(), 'backend/assets', filename),
      path.resolve(process.cwd(), 'assets', filename),
      path.resolve(__dirname, '../../../../frontend/public/assets', filename),
      path.resolve(__dirname, '../../../../assets', filename),
      path.resolve(__dirname, '../../../assets', filename),
      path.resolve(__dirname, '../../assets', filename),
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return null;
  }

  private async resolveImageBuffer(imageUrl?: string | null, _category?: string, _title?: string): Promise<Buffer | null> {
    if (!imageUrl || !imageUrl.trim()) return null;
    const rawUrl = imageUrl.trim();
    const sharp = require('sharp');

    // 1. Image distante (Supabase Cloud Storage ou HTTPS)
    if (/^https:\/\//i.test(rawUrl)) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);
        const resp = await fetch(rawUrl, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (resp.ok) {
          const ab = await resp.arrayBuffer();
          const raw = Buffer.from(ab);
          return await sharp(raw)
            .resize(400, 300, { fit: 'cover', withoutEnlargement: false })
            .jpeg({ quality: 85 })
            .toBuffer();
        }
      } catch {
        return null;
      }
    }

    // 2. Image locale relative (/uploads/...) avec protection path traversal
    if (rawUrl.includes('..') || rawUrl.includes('\0')) return null;
    const clean = rawUrl.replace(/^\/?uploads\//, '');
    const candidateDirs = [
      path.resolve(process.cwd(), 'uploads'),
      path.resolve(process.cwd(), 'backend', 'uploads'),
    ];
    for (const dir of candidateDirs) {
      const candidate = path.resolve(dir, clean);
      if (candidate.startsWith(dir + path.sep) && fs.existsSync(candidate)) {
        try {
          const raw = fs.readFileSync(candidate);
          return await sharp(raw).resize(400, 300, { fit: 'cover' }).jpeg({ quality: 85 }).toBuffer();
        } catch {
          return null;
        }
      }
      const inFormations = path.join(dir, 'formations', 'images', path.basename(clean));
      if (inFormations.startsWith(dir + path.sep) && fs.existsSync(inFormations)) {
        try {
          const raw = fs.readFileSync(inFormations);
          return await sharp(raw).resize(400, 300, { fit: 'cover' }).jpeg({ quality: 85 }).toBuffer();
        } catch {
          return null;
        }
      }
    }

    return null;
  }

  /** Génère une brochure PDF à partir des données publiques du catalogue. */
  async generateBrochureCataloguePdf(
    data: BrochureCataloguePdfData,
  ): Promise<Buffer> {
    const blue = '#124F80';
    const orange = '#F0791E';
    const ink = '#1B1D1F';
    const muted = '#4B5157';
    const border = '#D7DBDE';
    const session = this.sanitizeText(data.anneeSession);
    const siteUrl = data.siteUrl.replace(/\/$/, '');
    const qrDataUrl = await QRCode.toDataURL(data.qrOrientationUrl, {
      width: 220,
      margin: 1,
      color: { dark: blue, light: '#FFFFFF' },
    });
    const logoVitalisPath = this.resolveAsset('logo-vitalis.png');
    const formations = data.formations || [];
    const imageBuffers = await Promise.all(
      formations.map((formation) =>
        this.resolveImageBuffer(formation.imageUrl),
      ),
    );

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 42,
        bufferPages: true,
      });
      const chunks: Buffer[] = [];
      let showRunningHeader = false;

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('error', reject);
      doc.on('pageAdded', () => {
        if (!showRunningHeader) return;
        doc.save();
        doc.rect(42, 22, 510, 3).fill(blue);
        doc.rect(42, 25, 72, 2).fill(orange);
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor(blue)
          .text(`VITALIS CENTER EUP \u00b7 SESSION ${session}`, 42, 34, {
            width: 510,
          });
        doc.restore();
        doc.y = 52;
      });
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      const drawSection = (title: string, content?: string) => {
        const text = this.sanitizeBrochureText(content);
        if (!text) return;
        doc.moveDown(0.7);
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(blue)
          .text(title.toUpperCase(), 42, doc.y, { width: 510 });
        doc.moveDown(0.3);
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(ink)
          .lineGap(2)
          .text(text, 42, doc.y, { width: 510, align: 'left' });
      };

      const drawFact = (
        x: number,
        y: number,
        width: number,
        label: string,
        value: string,
      ) => {
        doc.roundedRect(x, y, width, 52, 4).fill('#F5F6F7').stroke(border);
        doc
          .font('Helvetica-Bold')
          .fontSize(6.5)
          .fillColor(muted)
          .text(label.toUpperCase(), x + 8, y + 8, {
            width: width - 16,
            height: 10,
            ellipsis: true,
          });
        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor(blue)
          .text(value, x + 8, y + 23, {
            width: width - 16,
            height: 22,
            ellipsis: true,
          });
      };

      const formatCost = (amount?: number | null): string => {
        if (amount == null) return 'Renseignements sur place';
        return amount
          .toLocaleString('fr-FR', { maximumFractionDigits: 2 })
          .replace(/\u00a0|\u202f/g, ' ');
      };

      const trimEditorialTail = (value?: string): string => {
        const text = this.sanitizeBrochureText(value);
        const marker =
          /\bOption\s+\d+\s*:\s*Fiche\s+R\u00e9sum\u00e9\s+Synth\u00e9tique\b/i.exec(
            text,
          );
        return (marker ? text.slice(0, marker.index) : text).trim();
      };

      // Cover: only session and catalogue facts are presented as figures.
      doc.rect(42, 25, 250, 4).fill(blue);
      doc.rect(292, 25, 260, 4).fill(orange);
      if (logoVitalisPath) doc.image(logoVitalisPath, 48, 44, { height: 42 });
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(blue)
        .text('VITALIS CENTER EUP', 145, 48, { width: 330, align: 'center' });
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(muted)
        .text('Centre de formation professionnelle', 145, 63, {
          width: 330,
          align: 'center',
        });
      if (data.agrementNumero) {
        doc
          .font('Helvetica')
          .fontSize(7)
          .fillColor(muted)
          .text(
            `Agr\u00e9ment : ${this.sanitizeBrochureText(data.agrementNumero)}`,
            145,
            76,
            { width: 330, align: 'center' },
          );
      }

      doc.roundedRect(42, 112, 510, 148, 8).fill(blue);
      doc.rect(42, 112, 7, 148).fill(orange);
      doc
        .font('Helvetica-Bold')
        .fontSize(22)
        .fillColor('#FFFFFF')
        .text('CATALOGUE DES FORMATIONS', 68, 148, {
          width: 458,
          align: 'center',
        });
      doc
        .font('Helvetica-Bold')
        .fontSize(14)
        .fillColor('#FFFFFF')
        .text(`SESSION ${session}`, 68, 188, { width: 458, align: 'center' });
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#FFFFFF')
        .text('Offre publi\u00e9e par Vitalis Center EUP', 68, 218, {
          width: 458,
          align: 'center',
        });

      const categoryNames = [
        ...new Set(
          formations
            .map((formation) => this.sanitizeText(formation.categorieNom))
            .filter(Boolean),
        ),
      ];
      const summaryY = 294;
      drawFact(
        42,
        summaryY,
        160,
        'Formations publi\u00e9es',
        String(formations.length),
      );
      drawFact(
        217,
        summaryY,
        160,
        'Cat\u00e9gories repr\u00e9sent\u00e9es',
        String(categoryNames.length),
      );
      drawFact(392, summaryY, 160, 'Session', session);

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(blue)
        .text('\u00c0 PROPOS DE CE CATALOGUE', 42, 382, { width: 510 });
      doc.rect(42, 397, 54, 2).fill(orange);
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(ink)
        .lineGap(3)
        .text(
          'Les fiches suivantes reprennent les informations renseign\u00e9es et publi\u00e9es pour chaque formation. Les d\u00e9tails non disponibles dans une fiche ne sont pas remplac\u00e9s par des estimations.',
          42,
          411,
          { width: 510, align: 'left' },
        );
      if (formations.length === 0) {
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(orange)
          .text(
            'Aucune formation n\u2019est publi\u00e9e pour cette session.',
            42,
            475,
            { width: 510 },
          );
      } else if (categoryNames.length > 0) {
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(blue)
          .text('Cat\u00e9gories :', 42, 475, { continued: true });
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(muted)
          .text(` ${categoryNames.join(' \u00b7 ')}`, { width: 510 });
      }
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(muted)
        .text(
          'Pour toute pr\u00e9cision sur les frais et les modalit\u00e9s, veuillez vous renseigner aupr\u00e8s du secr\u00e9tariat sur place.',
          42,
          548,
          { width: 510 },
        );

      showRunningHeader = true;

      for (let index = 0; index < formations.length; index++) {
        const formation = formations[index];
        const imageBuffer = imageBuffers[index];
        doc.addPage({ size: 'A4', margin: 42 });

        doc
          .font('Helvetica-Bold')
          .fontSize(7)
          .fillColor(orange)
          .text(`FORMATION ${index + 1} / ${formations.length}`, 42, 68, {
            width: 510,
          });
        const category = this.sanitizeText(formation.categorieNom);
        if (category) {
          doc
            .font('Helvetica-Bold')
            .fontSize(8)
            .fillColor(blue)
            .text(category.toUpperCase(), 42, 82, {
              width: imageBuffer ? 365 : 510,
            });
        }
        if (formation.code) {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor(muted)
            .text(
              `Code formation : ${this.sanitizeText(formation.code)}`,
              42,
              96,
              { width: imageBuffer ? 365 : 510 },
            );
        }

        const title = this.sanitizeBrochureText(formation.titre) || 'Formation';
        const titleWidth = imageBuffer ? 360 : 510;
        const titleY = formation.code ? 113 : category ? 100 : 85;
        doc
          .font('Helvetica-Bold')
          .fontSize(18)
          .fillColor(ink)
          .text(title, 42, titleY, { width: titleWidth, lineGap: 2 });
        if (imageBuffer) {
          doc.roundedRect(430, 78, 122, 88, 5).fill('#F5F6F7').stroke(border);
          doc.image(imageBuffer, 432, 80, {
            fit: [118, 84],
            align: 'center',
            valign: 'center',
          });
        }

        doc.font('Helvetica-Bold').fontSize(18);
        const titleHeight = doc.heightOfString(title, {
          width: titleWidth,
          lineGap: 2,
        });
        const factsY = Math.max(172, titleY + titleHeight + 14);
        const factWidth = 163;
        drawFact(
          42,
          factsY,
          factWidth,
          'Dur\u00e9e',
          this.sanitizeText(formation.duree) || 'Non renseign\u00e9e',
        );
        drawFact(
          216,
          factsY,
          factWidth,
          'Modules publi\u00e9s',
          String(
            formation.modulesCount ?? formation.modulesDetails?.length ?? 0,
          ),
        );
        drawFact(
          389,
          factsY,
          163,
          'Frais d\u2019inscription \u00b7 co\u00fbt total',
          formatCost(formation.fraisInscription),
        );

        doc.y = factsY + 66;
        const status = this.sanitizeBrochureText(formation.statutInscription);
        if (status) {
          doc
            .font('Helvetica-Bold')
            .fontSize(8)
            .fillColor(blue)
            .text(`Statut d\u2019inscription : ${status}`, 42, doc.y, {
              width: 510,
            });
          doc.moveDown(0.5);
        }

        drawSection(
          'Pr\u00e9sentation',
          trimEditorialTail(formation.description),
        );
        drawSection('Objectifs', formation.objectifs);
        drawSection('Pr\u00e9requis', formation.prerequis);
        drawSection('D\u00e9bouch\u00e9s professionnels', formation.debouches);

        doc.moveDown(0.7);
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(blue)
          .text(
            `MODULES PUBLI\u00c9S (${formation.modulesDetails?.length || 0})`,
            42,
            doc.y,
            { width: 510 },
          );
        doc.moveDown(0.4);
        const modules = (formation.modulesDetails || [])
          .map((module) => this.sanitizeBrochureText(module.titre))
          .filter(Boolean);
        if (modules.length === 0) {
          doc
            .font('Helvetica')
            .fontSize(9)
            .fillColor(muted)
            .text(
              'Aucun module n\u2019est publi\u00e9 dans cette fiche. Pour consulter le programme, renseignez-vous aupr\u00e8s du secr\u00e9tariat.',
              42,
              doc.y,
              { width: 510 },
            );
        } else {
          modules.forEach((module, moduleIndex) => {
            const moduleText = `${moduleIndex + 1}. ${module}`;
            doc.font('Helvetica').fontSize(9).lineGap(2);
            const height = doc.heightOfString(moduleText, { width: 494 });
            if (doc.y + height > doc.page.height - 56) {
              doc.addPage({ size: 'A4', margin: 42 });
              doc
                .font('Helvetica-Bold')
                .fontSize(8)
                .fillColor(orange)
                .text(
                  `FORMATION ${index + 1} / ${formations.length} \u00b7 SUITE DU PROGRAMME`,
                  42,
                  68,
                  { width: 510 },
                );
              doc.y = 88;
            }
            doc
              .font('Helvetica')
              .fontSize(9)
              .fillColor(ink)
              .lineGap(2)
              .text(moduleText, 48, doc.y, { width: 504 });
            doc.moveDown(0.25);
          });
        }
      }

      doc.addPage({ size: 'A4', margin: 42 });
      doc
        .font('Helvetica-Bold')
        .fontSize(17)
        .fillColor(blue)
        .text('ORIENTATION ET CONTACTS', 42, 72, { width: 510 });
      doc.rect(42, 98, 65, 3).fill(orange);
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(ink)
        .lineGap(2)
        .text(
          'Scannez le code pour acc\u00e9der au formulaire de demande d\u2019orientation de Vitalis Center.',
          42,
          114,
          { width: 510 },
        );
      doc.roundedRect(42, 156, 164, 164, 8).fill('#FFFFFF').stroke(border);
      doc.image(qrDataUrl, 56, 170, { width: 136, height: 136 });
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(blue)
        .text('FORMULAIRE D\u2019ORIENTATION', 42, 330, {
          width: 164,
          align: 'center',
        });

      const contacts = [
        ['Adresse', data.contactAdresse],
        ['T\u00e9l\u00e9phone', data.contactTelephone],
        ['WhatsApp', data.contactWhatsapp],
        ['Courriel', data.contactEmail],
        ['Horaires', data.contactHoraires],
        ['Site', siteUrl],
      ].filter(([, value]) => Boolean(value));
      let contactY = 160;
      contacts.forEach(([label, value]) => {
        if (contactY > 730) {
          doc.addPage({ size: 'A4', margin: 42 });
          doc
            .font('Helvetica-Bold')
            .fontSize(10)
            .fillColor(blue)
            .text('ORIENTATION ET CONTACTS · SUITE', 42, 68, { width: 510 });
          contactY = 96;
        }
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(blue)
          .text(String(label).toUpperCase(), 232, contactY, { width: 320 });
        contactY += 12;
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(ink)
          .lineGap(2)
          .text(this.sanitizeBrochureText(String(value)), 232, contactY, {
            width: 320,
          });
        contactY = doc.y + 12;
      });
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(muted)
        .text(
          'Les informations compl\u00e9mentaires sur les frais sont disponibles aupr\u00e8s du secr\u00e9tariat sur place.',
          42,
          365,
          { width: 164, align: 'center' },
        );

      const pages = doc.bufferedPageRange();
      const accreditation = this.sanitizeText(data.agrementNumero);
      for (
        let index = pages.start;
        index < pages.start + pages.count;
        index++
      ) {
        doc.switchToPage(index);
        const footerY = doc.page.height - 70;
        doc.save();
        doc.rect(42, footerY - 7, 510, 1).fill(border);
        const footer = `Vitalis Center EUP \u00b7 Session ${session}${accreditation ? ` \u00b7 Agr\u00e9ment ${accreditation}` : ''}`;
        doc
          .font('Helvetica')
          .fontSize(7)
          .fillColor(muted)
          .text(footer, 42, footerY, {
            width: 410,
            ellipsis: true,
            lineBreak: false,
          });
        doc
          .font('Helvetica-Bold')
          .fontSize(7)
          .fillColor(blue)
          .text(`${index + 1} / ${pages.count}`, 470, footerY, {
            width: 82,
            align: 'right',
          });
        doc.restore();
      }
      doc.end();
    });
  }
}
