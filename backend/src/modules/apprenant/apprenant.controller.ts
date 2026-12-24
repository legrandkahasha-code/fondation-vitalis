import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { EtablissementGuard } from '../../common/guards/etablissement.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CheckEnrollmentGuard } from '../../common/guards/check-enrollment.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { CheckEnrollment } from '../../common/decorators/check-enrollment.decorator';
import { ResourceAction } from '../../common/services/authorization.service';
import { ApprenantService } from './apprenant.service';
import { SubmitApprenantQuizDto, SauvegarderNotesDto, PoserQuestionDto } from './dto/apprenant.dto';
import { uploadFileFilter, MAX_UPLOAD_FILE_SIZE } from '../../common/utils/file-upload.util';
import { StorageService } from '../../common/services/storage.service';
import { sendProtectedDownload } from '../../common/utils/protected-download.util';
import { PdfService } from '../../common/services/pdf.service';
import { PrismaService } from '../../prisma/prisma.service';
import * as fs from 'fs';

@Controller('apprenant')
@UseGuards(JwtAuthGuard, EtablissementGuard, RolesGuard)
@Roles(Role.APPRENANT)
export class ApprenantController {
  constructor(
    private service: ApprenantService,
    private storage: StorageService,
    private pdfService: PdfService,
    private prisma: PrismaService,
  ) {}

  /**
   * GET /apprenant/bootstrap
   * Bundle d'agrégation unique de tout l'espace apprenant (0ms navigation, 1 seule requête HTTP)
   */
  @Get('bootstrap')
  getBootstrap(@Req() req: any) {
    return this.service.getBootstrap(req.user);
  }

  /**
   * PATCH /apprenant/profil
   * Met à jour synchroniquement les informations d'identité (Utilisateur + Apprenant)
   */
  @Patch('profil')
  updateProfile(@Body() dto: { nom?: string; prenom?: string; telephone?: string }, @Req() req: any) {
    return this.service.updateProfile(req.user, dto);
  }

  /**
   * POST /apprenant/profil/avatar
   * Téléversement de l'avatar officiel (recadré avec Canvas HTML5)
   */
  @Post('profil/avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadAvatar(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    return this.service.uploadAvatar(file, req.user);
  }

  /**
   * POST /apprenant/formations/:id/generer-certificat
   * Déclenche la génération du certificat ministériel si les conditions BR-03 sont satisfaites
   */
  @Post('formations/:id/generer-certificat')
  genererCertificat(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.genererCertificatSiEligible(id, req.user);
  }

  /**
   * GET /apprenant/dashboard
   * Agrégat : formations actives, % complétion global, prochaine échéance
   */
  @Get('dashboard')
  getDashboard(@Req() req: any) {
    return this.service.getDashboard(req.user);
  }

  /**
   * GET /apprenant/formations
   * Formations affectées (filtrées tenant + inscription)
   */
  @Get('formations')
  getFormations(@Req() req: any) {
    return this.service.getFormations(req.user);
  }

  /**
   * GET /apprenant/formations-filiere
   * Formations disponibles dans l'établissement pour la filière choisie par l'apprenant
   */
  @Get('formations-filiere')
  getFormationsFiliere(@Req() req: any) {
    return this.service.getFormationsFiliere(req.user);
  }

  /**
   * GET /apprenant/formations/:id/modules
   * Arborescence modules/cours + statut progression
   */
  @Get('formations/:id/modules')
  getFormationModules(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.getFormationModules(id, req.user);
  }

  /**
   * GET /apprenant/formations/:id/syllabus/telecharger
   * Télécharge les métadonnées du syllabus officiel de la formation
   */
  @Get('formations/:id/syllabus/telecharger')
  telechargerSyllabus(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.telechargerSyllabus(id, req.user);
  }

  /**
   * GET /apprenant/formations/:id/eligibilite-certificat
   * Règle BR-03 : Éligibilité certificat (100% cours + moyenne >= 10/20)
   */
  @Get('formations/:id/eligibilite-certificat')
  getEligibiliteCertificat(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.checkEligibiliteCertificat(id, req.user);
  }

  /**
   * GET /apprenant/cours/:id/contenu
   * Contenu et média sécurisé du cours
   */
  @Get('cours/:id/contenu')
  getCoursContenu(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.getCoursContenu(id, req.user);
  }

  /**
   * POST /apprenant/cours/:id/progression
   * Marque un cours comme lu / terminé (déclenche recalcul % module et formation)
   */
  @Post('cours/:id/progression')
  markCoursProgression(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.markCoursProgression(id, req.user);
  }

  /**
   * PATCH /apprenant/cours/:id/notes-personnelles
   * Sauvegarde les notes personnelles d'étude de l'apprenant pour ce cours
   */
  @Patch('cours/:id/notes-personnelles')
  sauvegarderNotes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SauvegarderNotesDto,
    @Req() req: any,
  ) {
    return this.service.sauvegarderNotesPersonnelles(id, dto.notes, req.user);
  }

  /**
   * GET /apprenant/cours/:id/questions
   * Récupère le fil Q&R communautaire d'un cours (questions, réponses certifiées, votes)
   */
  @Get('cours/:id/questions')
  getQuestionsCours(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.getQuestionsCours(id, req.user);
  }

  /**
   * POST /apprenant/cours/:id/poser-question
   * Permet à l'apprenant de poser une question à l'équipe pédagogique sur le cours
   */
  @Post('cours/:id/poser-question')
  poserQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PoserQuestionDto,
    @Req() req: any,
  ) {
    return this.service.poserQuestionCours(id, dto.question, req.user);
  }

  /**
   * POST /apprenant/questions/:id/repondre
   * Répondre à une question sur le forum de cours
   */
  @Post('questions/:id/repondre')
  repondreQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { reponse: string },
    @Req() req: any,
  ) {
    return this.service.repondreQuestionCours(id, dto.reponse, req.user);
  }

  /**
   * POST /apprenant/questions/:id/vote
   * Voter pour une question du forum
   */
  @Post('questions/:id/vote')
  voterQuestion(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.voterQuestionCours(id, req.user);
  }

  /**
   * GET /apprenant/quiz
   * Agrégat optimisé : tous les quiz de l'apprenant à travers ses formations
   */
  @Get('quiz')
  getAllQuiz(@Req() req: any) {
    return this.service.getAllQuiz(req.user);
  }

  /**
   * GET /apprenant/quiz/:id
   * Récupère les questions (sans les bonnes réponses pour sécuriser le quiz)
   */
  @Get('quiz/:id')
  getQuiz(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.getQuiz(id, req.user);
  }

  /**
   * POST /apprenant/quiz/:id/soumettre
   * Enregistre TentativeQuiz, calcule score côté serveur uniquement
   */
  @Post('quiz/:id/soumettre')
  submitQuiz(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitApprenantQuizDto,
    @Req() req: any,
  ) {
    return this.service.submitQuiz(id, dto.reponses, req.user);
  }

  /**
   * POST /apprenant/devoirs/:id/deposer
   * Upload S3 (multipart), crée ou met à jour Soumission
   */
  @Post('devoirs/:id/deposer')
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: uploadFileFilter,
      limits: { fileSize: MAX_UPLOAD_FILE_SIZE },
    }),
  )
  deposerDevoir(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    return this.service.deposerDevoir(id, file, req.user);
  }

  /**
   * GET /apprenant/devoirs
   * Agrégat optimisé : tous les devoirs de l'apprenant en une seule requête SQL
   */
  @Get('devoirs')
  getAllDevoirs(@Req() req: any) {
    return this.service.getAllDevoirs(req.user);
  }

  /**
   * GET /apprenant/seances
   * Emploi du temps & calendrier des séances de cours
   */
  @Get('seances')
  getSeances(@Req() req: any) {
    return this.service.getSeances(req.user);
  }

  /**
   * GET /apprenant/assiduite
   * Synthèse et pourcentage d'assiduité officielle
   */
  @Get('assiduite')
  getAssiduite(@Req() req: any) {
    return this.service.getAssiduite(req.user);
  }

  /**
   * POST /apprenant/seances/:id/justifier
   * Téléversement d'un justificatif d'absence par l'apprenant pour une séance
   */
  @Post('seances/:id/justifier')
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: uploadFileFilter,
      limits: { fileSize: MAX_UPLOAD_FILE_SIZE },
    }),
  )
  justifierAbsenceSeance(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('motif') motif: string,
    @Body('commentaire') commentaire: string,
    @Req() req: any,
  ) {
    return this.service.justifierAbsenceSeance(id, file, motif, commentaire, req.user);
  }

  /**
   * GET /apprenant/formations/:id/releve-notes
   * Relevé de notes officiel de la formation (coefficients, devoirs, quiz, examens)
   */
  @Get('formations/:id/releve-notes')
  getReleveNotes(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.getReleveNotes(id, req.user);
  }

  /**
   * GET /apprenant/dossier
   * Pièces du dossier administratif & demandes de régularisation
   */
  @Get('dossier')
  getDossier(@Req() req: any) {
    return this.service.getDossier(req.user);
  }

  /**
   * POST /apprenant/dossier/upload
   * Téléversement d'un document administratif par l'apprenant
   */
  @Post('dossier/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: uploadFileFilter,
      limits: { fileSize: MAX_UPLOAD_FILE_SIZE },
    }),
  )
  uploadDocumentDossier(
    @UploadedFile() file: Express.Multer.File,
    @Body('typeDocument') typeDocument: string,
    @Body('titre') titre: string,
    @Req() req: any,
  ) {
    return this.service.uploadDocumentDossier(file, typeDocument, titre, req.user);
  }

  /**
   * POST /apprenant/dossier/regularisation/:id/repondre
   * Transmet une pièce et/ou un commentaire pour régulariser un dossier administratif
   */
  @Post('dossier/regularisation/:id/repondre')
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: uploadFileFilter,
      limits: { fileSize: MAX_UPLOAD_FILE_SIZE },
    }),
  )
  repondreRegularisation(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('commentaire') commentaire: string,
    @Req() req: any,
  ) {
    return this.service.repondreRegularisation(id, file, commentaire, req.user);
  }


  /**
   * GET /apprenant/certificats
   * Liste des certificats obtenus
   */
  @Get('certificats')
  getCertificats(@Req() req: any) {
    return this.service.getCertificats(req.user);
  }

  /**
   * GET /apprenant/certificats/:id/telecharger (et alias :id/download)
   * Stream binaire direct du PDF officiel vers l'appareil de l'apprenant (id UUID ou numeroSerie)
   */
  @Get('certificats/:id/telecharger')
  async telechargerCertificat(
    @Param('id') id: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    return this.streamPdf(id, req, res);
  }

  @Get('certificats/:id/download')
  async downloadCertificat(
    @Param('id') id: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    return this.streamPdf(id, req, res);
  }

  private async streamPdf(id: string, req: any, res: Response) {
    const cert: any = await this.service.getCertificatPdf(id, req.user);
    const fileUrl = cert.urlPdfS3 || '';
    const isProtectedStoredPdf =
      fileUrl.startsWith('private://') ||
      /^\/(?:private\/)?uploads\/certificats\//.test(fileUrl) ||
      this.storage.isSupabaseCdnUrl(fileUrl, 'certificats');

    if (isProtectedStoredPdf) {
      const download = await this.storage.getPrivateDownload(fileUrl);
      if (download.kind === 'local' && !fs.existsSync(download.path)) {
        throw new NotFoundException('Le PDF privé du certificat est introuvable.');
      }
      sendProtectedDownload(res, download, `${cert.numeroSerie}.pdf`);
      return;
    }

    const localPath = cert.urlPdfS3 ? this.storage.getLocalPath(cert.urlPdfS3) : null;

    // 1. Si le fichier physique existe déjà sur disque, le streamer directement
    if (localPath && fs.existsSync(localPath)) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${cert.numeroSerie}.pdf"`);
      return fs.createReadStream(localPath).pipe(res);
    }

    // 2. Si le document n'est pas encore sur le disque local (seed/mock), le générer à la volée avec le sceau et QR Code
    const baseUrl = req.headers.origin || 'http://localhost:4200';
    const verifyUrl = `${baseUrl}/certificats/verifier/${cert.numeroSerie}`;

    const pdfBuffer = await this.pdfService.generateCertificatPdf({
      numeroSerie: cert.numeroSerie,
      apprenantNom: cert.utilisateur?.nom || 'Apprenant',
      apprenantPrenom: cert.utilisateur?.prenom || '',
      formationTitre: cert.formation?.titre || 'Formation Professionnelle',
      etablissementNom: cert.formation?.etablissement?.nom || 'Vitalis Center EUP',
      moyenne: Number(cert.moyenneGenerale) || 10,
      dateEmission: cert.dateEmission ? new Date(cert.dateEmission) : new Date(),
      verifyUrl,
    });

    // Sauvegarde sur le stockage local pour les futurs téléchargements instantanés
    try {
      const savedPath = await this.storage.uploadFile(
        pdfBuffer,
        `${cert.numeroSerie}.pdf`,
        'application/pdf',
        'certificats',
      );
      if (!cert.urlPdfS3 || cert.urlPdfS3.includes('vitalis-center.eup')) {
        await this.prisma.certificat.update({
          where: { id: cert.id },
          data: { urlPdfS3: savedPath },
        });
      }
    } catch (saveErr) {
      // Poursuivre l'envoi même si la mise en cache disque rencontre une contrainte
    }

    // 3. Envoyer directement le flux binaire PDF au navigateur (déclenche le téléchargement fichier réel)
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="${cert.numeroSerie}.pdf"`);
    return res.end(pdfBuffer);
  }
}
