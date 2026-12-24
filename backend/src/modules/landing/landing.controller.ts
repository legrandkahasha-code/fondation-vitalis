import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Req,
  Res,
  HttpStatus,
  ParseUUIDPipe,
  BadRequestException,
  Header,
  Sse,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { StorageService } from '../../common/services/storage.service';
import { LandingService } from './landing.service';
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

// Types MIME acceptés pour les médias d'actualités et assets vitrine (SVG bloqué côté upload public)
const ACTUALITE_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
];

const MAX_MEDIA_SIZE = 200 * 1024 * 1024; // 200 MB (vidéos de présentation incluses)

function actualiteMediaFilter(
  _req: any,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) {
  if (!ACTUALITE_MEDIA_MIME_TYPES.includes(file.mimetype)) {
    return callback(
      new Error('Type de fichier non supporté. Formats acceptés : JPG, PNG, WebP, GIF, MP4, WebM, MOV.'),
      false,
    );
  }
  callback(null, true);
}

@Controller('landing')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LandingController {
  constructor(
    private service: LandingService,
    private storage: StorageService,
  ) {}

  // --- PUBLIC ENDPOINTS ---
  @Get('public')
  @Public()
  @Header('Cache-Control', 'public, no-cache, must-revalidate')
  async getPublicLandingData(
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const data = await this.service.getPublicLandingData();
    const etag = data?._etag || this.service.getCachedLandingEtag();
    if (etag) {
      res.setHeader('ETag', etag);
      const ifNoneMatch = req?.headers?.['if-none-match'];
      if (ifNoneMatch && (ifNoneMatch === etag || ifNoneMatch === `W/${etag}`)) {
        res.status(HttpStatus.NOT_MODIFIED);
        return;
      }
    }
    return data;
  }

  @Get('public/whatsapp')
  @Public()
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  getWhatsappWidget() {
    return this.service.getWhatsappWidget();
  }

  @Get('public/brochure-pdf')
  @Public()
  async downloadBrochurePdf(@Req() req: any, @Res() res: any) {
    // Sécurité : ne jamais faire confiance aveuglément aux headers Origin/Referer/Host en production
    const baseUrl =
      process.env.PUBLIC_APP_URL ||
      process.env.FRONTEND_URL ||
      (process.env.NODE_ENV === 'production'
        ? 'https://vitaliseup.org'
        : req?.headers?.origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.origin))
          ? String(req.headers.origin)
          : 'http://localhost:4200');
    const pdfBuffer = await this.service.generateBrochurePdf(baseUrl);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Brochure-Officielle-Formations-${LandingService.SESSION_ADMISSION_YEAR}-Vitalis-Center.pdf"`,
    );
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.end(pdfBuffer);
  }

  @Get('public/events')
  @Public()
  @Sse()
  streamPublicLanding() {
    return this.service.streamPublicUpdates();
  }

  @Post('contact')
  @Public()
  submitContact(@Body() dto: ContactMessageDto) {
    return this.service.submitContact(dto);
  }

  @Post('newsletter')
  @Public()
  subscribeNewsletter(@Body() dto: NewsletterSubscribeDto) {
    return this.service.subscribeNewsletter(dto);
  }

  @Get('public/filieres')
  @Public()
  @Header('Cache-Control', 'public, max-age=300')
  getPublicFilieres() {
    return this.service.getPublicFilieres();
  }

  @Get('public/niveaux')
  @Public()
  @Header('Cache-Control', 'public, max-age=300')
  getPublicNiveaux() {
    return this.service.getPublicNiveaux();
  }

  @Get('public/formations-catalogue')
  @Public()
  @Header('Cache-Control', 'public, max-age=60')
  getPublicFormationsCatalogue(
    @Query('search') search?: string,
    @Query('filiereId') filiereId?: string,
    @Query('niveauId') niveauId?: string,
    @Query('etablissementId') etablissementId?: string,
    @Query('page') page?: string,
    @Query('take') take?: string,
  ) {
    return this.service.getPublicFormationsCatalogue({
      search,
      filiereId,
      niveauId,
      etablissementId,
      page: page ? parseInt(page, 10) : undefined,
      take: take ? parseInt(take, 10) : undefined,
    });
  }

  @Get('contacts')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT, Role.PERSONNEL_ADMINISTRATIF)
  getContactMessages() {
    return this.service.getContactMessages();
  }

  @Delete('contacts/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteContactMessage(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteContactMessage(id);
  }

  // --- ADMIN SETTINGS ---
  @Get('admin/stats-reelles')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getStatsReelles() {
    return this.service.getStatsReelles();
  }

  @Get('settings')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getSettings() {
    return this.service.getSettings();
  }

  @Put('settings')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updateSettings(@Body() dto: UpdateLandingSettingsDto, @Req() req: any) {
    return this.service.updateSettings(dto, req?.user);
  }

  @Post('hero/upload-image')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  async uploadHeroImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier fourni.');
    }
    try {
      return await this.storage.processAndSaveHeroImage(file.buffer, file.originalname, file.mimetype);
    } catch (err: any) {
      throw new BadRequestException(err?.message || 'Erreur lors du traitement de l\'image hero.');
    }
  }

  // --- ADMIN SECTIONS ---
  @Get('sections')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getSections(@Query('type') typeSection?: string) {
    return this.service.getSections(typeSection);
  }

  @Post('sections')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  createSection(@Body() dto: CreateLandingSectionDto) {
    return this.service.createSection(dto);
  }

  @Put('sections/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updateSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandingSectionDto,
  ) {
    return this.service.updateSection(id, dto);
  }

  @Delete('sections/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteSection(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteSection(id);
  }

  // --- ADMIN ACTUALITÉS & ÉVÉNEMENTS DU CENTRE ---
  @Get('actualites')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getActualites() {
    return this.service.getActualites();
  }

  @Post('actualites')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  createActualite(@Body() dto: CreateLandingActualiteDto) {
    return this.service.createActualite(dto);
  }

  @Put('actualites/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updateActualite(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandingActualiteDto,
  ) {
    return this.service.updateActualite(id, dto);
  }

  @Delete('actualites/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteActualite(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteActualite(id);
  }

  /**
   * Upload d'un média (image ou vidéo) pour une actualité ou asset vitrine.
   * Retourne l'URL publique du fichier téléversé.
   */
  @Post('actualites/upload-media')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: actualiteMediaFilter,
      limits: { fileSize: MAX_MEDIA_SIZE },
    }),
  )
  async uploadActualiteMedia(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier fourni.');
    }

    const isVideo = file.mimetype.startsWith('video/');
    const folder = isVideo ? 'actualites/videos' : 'actualites/images';
    const url = await this.storage.uploadFile(file.buffer, file.originalname, file.mimetype, folder);

    return {
      url,
      type: isVideo ? 'video' : 'image',
      originalName: file.originalname,
      size: file.size,
      mimeType: file.mimetype,
    };
  }

  // --- ADMIN TEMOIGNAGES ---
  @Get('temoignages')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getTemoignages() {
    return this.service.getTemoignages();
  }

  @Post('temoignages')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  createTemoignage(@Body() dto: CreateLandingTemoignageDto) {
    return this.service.createTemoignage(dto);
  }

  @Put('temoignages/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updateTemoignage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandingTemoignageDto,
  ) {
    return this.service.updateTemoignage(id, dto);
  }

  @Delete('temoignages/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteTemoignage(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteTemoignage(id);
  }

  // --- ADMIN FORMATEURS ---
  @Get('formateurs')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getFormateurs() {
    return this.service.getFormateurs();
  }

  @Post('formateurs')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  createFormateur(@Body() dto: CreateLandingFormateurDto) {
    return this.service.createFormateur(dto);
  }

  @Put('formateurs/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updateFormateur(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandingFormateurDto,
  ) {
    return this.service.updateFormateur(id, dto);
  }

  @Delete('formateurs/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteFormateur(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteFormateur(id);
  }

  // --- ADMIN CAMPUS ESPACES ---
  @Get('campus')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getCampus() {
    return this.service.getCampus();
  }

  @Post('campus')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  createCampus(@Body() dto: CreateLandingCampusDto, @Req() req: any) {
    return this.service.createCampus(dto, req?.user);
  }

  @Post('campus/upload-photo')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  async uploadCampusPhoto(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier fourni.');
    }
    try {
      return await this.storage.processAndSaveCampusPhoto(file.buffer, file.originalname, file.mimetype);
    } catch (err: any) {
      throw new BadRequestException(err?.message || 'Erreur lors du traitement de la photo campus.');
    }
  }

  @Put('campus/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updateCampus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandingCampusDto,
    @Req() req: any,
  ) {
    return this.service.updateCampus(id, dto, req?.user);
  }

  @Delete('campus/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteCampus(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCampus(id);
  }

  // --- ADMIN PARTENAIRES ---
  @Get('partenaires')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getPartenaires() {
    return this.service.getPartenaires();
  }

  @Post('partenaires')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  createPartenaire(@Body() dto: CreateLandingPartenaireDto) {
    return this.service.createPartenaire(dto);
  }

  @Put('partenaires/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  updatePartenaire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandingPartenaireDto,
  ) {
    return this.service.updatePartenaire(id, dto);
  }

  @Delete('partenaires/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deletePartenaire(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deletePartenaire(id);
  }

  // --- ADMIN NEWSLETTER ABONNÉS ---
  @Get('newsletter/abonnes')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  getNewsletterAbonnes() {
    return this.service.getNewsletterAbonnes();
  }

  @Delete('newsletter/abonnes/:id')
  @Roles(Role.ADMIN_CENTRE, Role.ADMIN_ETABLISSEMENT)
  deleteNewsletterAbonne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteNewsletterAbonne(id);
  }
}
