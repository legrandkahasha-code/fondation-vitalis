import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

const PRIVATE_UPLOAD_FOLDERS = ['dossiers', 'candidatures', 'justificatifs', 'devoirs', 'certificats'];

export type PrivateFileDownload =
  | { kind: 'local'; path: string }
  | { kind: 'buffer'; body: Buffer };

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3Client: S3Client | null = null;
  private s3Bucket: string;
  private s3PublicUrl: string;
  private supabaseUrl: string | null = null;
  private supabaseKey: string | null = null;
  private supabasePrivateKey: string | null = null;
  private supabaseBucket: string = 'vitalis-media';
  private supabasePrivateBucket: string = 'vitalis-private';
  private localDir: string;

  constructor(private config: ConfigService) {
    this.s3Bucket = this.config.get('S3_BUCKET', 'vitalis-center');
    this.s3PublicUrl = (this.config.get('S3_PUBLIC_URL') || `https://${this.s3Bucket}.s3.amazonaws.com`).replace(/\/+$/, '');

    // Détection Supabase Cloud Storage
    this.supabaseUrl = (this.config.get('SUPABASE_URL') || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    this.supabasePrivateKey = this.config.get('SUPABASE_SECRET_KEY') || process.env.SUPABASE_SECRET_KEY || null;
    this.supabaseKey = this.supabasePrivateKey || this.config.get('SUPABASE_PUBLISHABLE_KEY') || process.env.SUPABASE_PUBLISHABLE_KEY || null;
    this.supabaseBucket = this.config.get('SUPABASE_STORAGE_BUCKET') || process.env.SUPABASE_STORAGE_BUCKET || 'vitalis-media';
    this.supabasePrivateBucket = this.config.get('SUPABASE_PRIVATE_STORAGE_BUCKET') || process.env.SUPABASE_PRIVATE_STORAGE_BUCKET || 'vitalis-private';

    // Local directory canonique (résolution robuste indépendamment du CWD)
    const baseDir = process.cwd();
    this.localDir = fs.existsSync(path.join(baseDir, 'backend', 'uploads'))
      ? path.join(baseDir, 'backend', 'uploads')
      : path.join(baseDir, 'uploads');

    if (!fs.existsSync(this.localDir)) {
      try {
        fs.mkdirSync(this.localDir, { recursive: true });
      } catch (e) {
        this.logger.warn(`Impossible de créer le dossier local ${this.localDir}: ${e}`);
      }
    }

    // Configuration S3 optionnelle
    const awsKey = this.config.get('AWS_ACCESS_KEY_ID');
    if (awsKey) {
      this.s3Client = new S3Client({
        region: this.config.get('AWS_REGION', 'eu-west-3'),
        credentials: {
          accessKeyId: awsKey,
          secretAccessKey: this.config.get('AWS_SECRET_ACCESS_KEY', ''),
        },
        endpoint: this.config.get('S3_ENDPOINT'),
        forcePathStyle: true,
      });
    }

    if (this.supabaseUrl && this.supabaseKey) {
      this.logger.log(`Stockage Cloud Supabase activé sur le bucket : ${this.supabaseBucket}`);
    } else if (this.s3Client) {
      this.logger.log(`Stockage Cloud S3 activé sur le bucket : ${this.s3Bucket}`);
    } else {
      this.logger.log(`Stockage local activé : ${this.localDir}`);
    }
  }

  private sanitizeFilename(filename: string): string {
    const ext = path.extname(filename).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 10);
    const nameWithoutExt = path.basename(filename, ext);
    const sanitizedBase = nameWithoutExt
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_{2,}/g, '_')
      .slice(0, 60);
    return `${sanitizedBase || 'fichier'}${ext}`;
  }

  private validateBufferMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (!buffer || buffer.length === 0) return false;

    // PDF: %PDF (0x25, 0x50, 0x44, 0x46)
    if (mimeType === 'application/pdf') {
      return buffer.length >= 4 && buffer.slice(0, 4).toString() === '%PDF';
    }
    // PNG: 0x89 50 4E 47
    if (mimeType === 'image/png') {
      return buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    // JPEG: 0xFF D8 FF
    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    // WebP: RIFF .... WEBP
    if (mimeType === 'image/webp') {
      return buffer.length >= 12 && buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP';
    }
    // GIF: GIF87a or GIF89a
    if (mimeType === 'image/gif') {
      return buffer.length >= 4 && buffer.slice(0, 4).toString() === 'GIF8';
    }
    // MP4 / QuickTime: ftyp at offset 4
    if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
      return buffer.length >= 8 && buffer.slice(4, 8).toString() === 'ftyp';
    }
    // WebM: EBML header 0x1A 0x45 0xDF 0xA3
    if (mimeType === 'video/webm') {
      return buffer.length >= 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
    }
    // OGG: OggS
    if (mimeType === 'video/ogg') {
      return buffer.length >= 4 && buffer.slice(0, 4).toString() === 'OggS';
    }
    // SVG: refuser tout contenu actif (<script, on*=, javascript:, foreignObject)
    if (mimeType === 'image/svg+xml') {
      const text = buffer.toString('utf8').toLowerCase();
      if (!text.includes('<svg') || /<script|foreignobject|\bon\w+\s*=|javascript:/i.test(text)) {
        return false;
      }
      return true;
    }
    // DOCX (ZIP archive): PK\x03\x04
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;
    }
    // DOC (OLE2): 0xD0 CF 11 E0
    if (mimeType === 'application/msword') {
      return buffer.length >= 2 && buffer[0] === 0xd0 && buffer[1] === 0xcf;
    }
    return true; // text/plain, etc.
  }

  /**
   * Téléverse un fichier sur le stockage Cloud persistant (Supabase CDN)
   * avec réplication locale et repli de secours automatique en cas d'erreur réseau.
   */
  async uploadFile(buffer: Buffer, filename: string, mimeType: string, folder = 'documents'): Promise<string> {
    if (!this.validateBufferMagicBytes(buffer, mimeType)) {
      throw new Error('Échec de la validation de sécurité : la signature binaire du fichier ne correspond pas au type MIME déclaré.');
    }

    const safeFilename = this.sanitizeFilename(filename);
    const safeFolder = folder.replace(/[^a-zA-Z0-9_\-\/]/g, '').replace(/\.\./g, '');
    const uniqueName = `${randomUUID()}-${safeFilename}`;
    const key = `${safeFolder}/${uniqueName}`;
    const isPrivate = PRIVATE_UPLOAD_FOLDERS.some((prefix) => safeFolder === prefix || safeFolder.startsWith(`${prefix}/`));
    const uploadKey = isPrivate ? this.supabasePrivateKey : this.supabaseKey;

    // 1. Sauvegarde locale de secours (pour prévisualisation rapide et cache hors-ligne)
    try {
      const localTargetDir = path.join(this.localDir, safeFolder);
      if (!fs.existsSync(localTargetDir)) fs.mkdirSync(localTargetDir, { recursive: true });
      fs.writeFileSync(path.join(localTargetDir, uniqueName), buffer);
    } catch (e) {
      this.logger.debug(`Écriture locale de secours ignorée: ${e}`);
    }

    // 2. Priorité 1 : Supabase Cloud Storage (CDN public persistant et immuable)
    if (this.supabaseUrl && uploadKey) {
      try {
        const cloudBucket = isPrivate ? this.supabasePrivateBucket : this.supabaseBucket;
        const uploadEndpoint = `${this.supabaseUrl}/storage/v1/object/${cloudBucket}/${key}`;
        const resp = await fetch(uploadEndpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${uploadKey}`,
            apikey: uploadKey,
            'Content-Type': mimeType,
            'x-upsert': 'true',
          },
          body: new Uint8Array(buffer) as any,
        });

        if (resp.ok) {
          if (isPrivate) {
            this.logger.log(`Fichier privé stocké sur Supabase.`);
            return `private://supabase/${cloudBucket}/${key}`;
          }
          const publicUrl = `${this.supabaseUrl}/storage/v1/object/public/${cloudBucket}/${key}`;
          this.logger.log(`Fichier public stocké sur Supabase CDN.`);
          return publicUrl;
        }

        const errText = await resp.text();
        this.logger.warn(`Échec upload Supabase (${resp.status}): ${errText}. Repli vers le stockage alternatif.`);
      } catch (err: any) {
        this.logger.warn(`Erreur réseau Supabase Storage: ${err?.message}. Repli vers le stockage alternatif.`);
      }
    }

    // 3. Priorité 2 : AWS S3 si configuré
    if (this.s3Client) {
      try {
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: this.s3Bucket,
            Key: key,
            Body: buffer,
            ContentType: mimeType,
            ServerSideEncryption: 'AES256',
          }),
        );
        if (isPrivate) return `private://s3/${this.s3Bucket}/${key}`;
        const endpoint = this.config.get('S3_PUBLIC_URL', `https://${this.s3Bucket}.s3.amazonaws.com`);
        return `${endpoint}/${key}`;
      } catch (s3Err: any) {
        this.logger.warn(`Erreur S3: ${s3Err?.message}. Repli vers le stockage local.`);
      }
    }

    // 4. Repli final : Stockage local
    return isPrivate ? `/private/uploads/${safeFolder}/${uniqueName}` : `/uploads/${safeFolder}/${uniqueName}`;
  }

  getLocalPath(relativeUrl: string): string | null {
    if (!relativeUrl) return null;
    const cleanSubpath = relativeUrl.startsWith('/uploads/')
      ? relativeUrl.replace(/^\/uploads\//, '')
      : relativeUrl.startsWith('/private/uploads/')
        ? relativeUrl.replace(/^\/private\/uploads\//, '')
        : null;
    if (!cleanSubpath) return null;

    const candidates = [
      path.resolve(this.localDir),
      path.resolve(process.cwd(), 'backend', 'uploads'),
      path.resolve(process.cwd(), 'uploads'),
    ];

    for (const baseDir of candidates) {
      const resolved = path.resolve(baseDir, cleanSubpath);
      const relative = path.relative(baseDir, resolved);
      if (!relative || relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative) || !fs.existsSync(resolved)) {
        continue;
      }
      try {
        const realBase = fs.realpathSync(baseDir);
        const realResolved = fs.realpathSync(resolved);
        const realRelative = path.relative(realBase, realResolved);
        if (realRelative && !realRelative.startsWith(`..${path.sep}`) && realRelative !== '..' && !path.isAbsolute(realRelative)) {
          return realResolved;
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  resolveUrl(fileUrl: string): string {
    if (!fileUrl) return '';
    return fileUrl;
  }

  /**
   * Vérifie si une URL est une URL Supabase CDN valide pour un dossier donné (hero, campus, etc.)
   */
  isSupabaseCdnUrl(url: string, folder: string): boolean {
    if (!url || !this.supabaseUrl) return false;
    const prefix = `${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/${folder}/`;
    return url.startsWith(prefix);
  }

  /**
   * Vérifie si une URL est un chemin local ou une URL Supabase CDN valide pour un préfixe donné.
   */
  isValidImageUrl(url: string, folder: 'hero' | 'campus'): boolean {
    if (!url) return false;
    return url.startsWith(`/uploads/${folder}/`) || this.isSupabaseCdnUrl(url, folder);
  }

  /**
   * Pipeline d'upload sécurisé pour les ateliers du Campus :
   * Validation signature binaire, refus strict SVG, limite 8 Mo,
   * Sharp avec limitInputPixels (50 Mpx), dimension minimale (640x480), suppression GPS/EXIF (.rotate()),
   * Génération variantes Desktop (1280x960 4:3 WebP) et Mobile (640x480 4:3 WebP) sans agrandissement artificiel.
   */
  async processAndSaveCampusPhoto(buffer: Buffer, originalname: string, declaredMimeType?: string) {
    if (!buffer || buffer.length === 0) {
      throw new Error('Fichier vide.');
    }
    if (buffer.length > 8 * 1024 * 1024) {
      throw new Error('Taille de fichier excessive : 8 Mo maximum.');
    }

    // Validation signature binaire (JPEG, PNG, WebP uniquement)
    const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng = buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebp = buffer.length >= 12 && buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      // Pas un raster reconnu → vérifier si c'est un SVG
      const startStr = buffer.slice(0, 300).toString('utf-8').toLowerCase();
      if (startStr.includes('<svg') || startStr.includes('<?xml')) {
        throw new Error('Les fichiers vectoriels SVG sont strictement interdits.');
      }
      throw new Error('Format d\'image non supporté ou fichier corrompu. Formats acceptés : JPEG, PNG, WebP.');
    }

    // Magic bytes JPEG/PNG/WebP confirmés → pas de check SVG textuel
    // (les JPEG avec métadonnées XMP contiennent <?xml, ce qui causait un faux positif)

    const sharp = require('sharp');
    const meta = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata();
    const width = meta.width || 0;
    const height = meta.height || 0;
    if (width < 640 || height < 480) {
      throw new Error(`Dimension minimale insuffisante : la photo de campus doit mesurer au moins 640x480 pixels (reçu : ${width}x${height} px).`);
    }

    const id = randomUUID();
    const desktopFilename = `campus-${id}-desktop.webp`;
    const mobileFilename = `campus-${id}-mobile.webp`;

    const desktopBuffer = await sharp(buffer, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(1280, 960, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();

    const mobileBuffer = await sharp(buffer, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(640, 480, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();

    // 1. Sauvegarde locale de secours
    const campusDirs = [
      path.join(this.localDir, 'campus'),
      path.join(process.cwd(), 'uploads', 'campus'),
      path.join(process.cwd(), 'backend', 'uploads', 'campus'),
    ];
    for (const d of campusDirs) {
      if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, desktopFilename), desktopBuffer);
      fs.writeFileSync(path.join(d, mobileFilename), mobileBuffer);
    }

    // 2. Upload vers Supabase CDN pour persistance en production
    let desktopUrl = `/uploads/campus/${desktopFilename}`;
    let mobileUrl = `/uploads/campus/${mobileFilename}`;

    if (this.supabaseUrl && this.supabaseKey) {
      try {
        const desktopKey = `campus/${desktopFilename}`;
        const mobileKey = `campus/${mobileFilename}`;

        const [desktopResp, mobileResp] = await Promise.all([
          fetch(`${this.supabaseUrl}/storage/v1/object/${this.supabaseBucket}/${desktopKey}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${this.supabaseKey}`,
              apikey: this.supabaseKey,
              'Content-Type': 'image/webp',
              'x-upsert': 'true',
            },
            body: new Uint8Array(desktopBuffer) as any,
          }),
          fetch(`${this.supabaseUrl}/storage/v1/object/${this.supabaseBucket}/${mobileKey}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${this.supabaseKey}`,
              apikey: this.supabaseKey,
              'Content-Type': 'image/webp',
              'x-upsert': 'true',
            },
            body: new Uint8Array(mobileBuffer) as any,
          }),
        ]);

        if (desktopResp.ok && mobileResp.ok) {
          desktopUrl = `${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/${desktopKey}`;
          mobileUrl = `${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/${mobileKey}`;
          this.logger.log(`Photos campus uploadées sur Supabase CDN: ${desktopUrl}`);
        } else {
          const errDesktop = !desktopResp.ok ? await desktopResp.text() : '';
          const errMobile = !mobileResp.ok ? await mobileResp.text() : '';
          this.logger.warn(`Échec upload campus Supabase: desktop=${desktopResp.status} ${errDesktop}, mobile=${mobileResp.status} ${errMobile}. Repli local.`);
        }
      } catch (err: any) {
        this.logger.warn(`Erreur réseau Supabase campus: ${err?.message}. Repli local.`);
      }
    }

    return {
      photoUrl: desktopUrl,
      photoUrlMobile: mobileUrl,
      desktopSize: desktopBuffer.length,
      mobileSize: mobileBuffer.length,
    };
  }

  /**
   * Pipeline d'upload sécurisé pour le Hero :
   * Validation signature binaire, refus strict SVG, limite 8 Mo,
   * Sharp avec limitInputPixels (50 Mpx), dimension minimale (1280x720), suppression GPS/EXIF (.rotate()),
   * Génération variantes Desktop (1920x1080 16:9 WebP) et Mobile (768x1024 3:4 WebP) sans agrandissement artificiel.
   */
  async processAndSaveHeroImage(buffer: Buffer, originalname: string, declaredMimeType?: string) {
    if (!buffer || buffer.length === 0) {
      throw new Error('Fichier vide.');
    }
    if (buffer.length > 8 * 1024 * 1024) {
      throw new Error('Taille de fichier excessive : 8 Mo maximum.');
    }

    const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng = buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebp = buffer.length >= 12 && buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      // Pas un raster reconnu → vérifier si c'est un SVG
      const startStr = buffer.slice(0, 300).toString('utf-8').toLowerCase();
      if (startStr.includes('<svg') || startStr.includes('<?xml')) {
        throw new Error('Les fichiers vectoriels SVG sont strictement interdits.');
      }
      throw new Error('Format d\'image non supporté ou fichier corrompu. Formats acceptés : JPEG, PNG, WebP.');
    }

    // Magic bytes JPEG/PNG/WebP confirmés → pas de check SVG textuel
    // (les JPEG avec métadonnées XMP contiennent <?xml, ce qui causait un faux positif)

    const sharp = require('sharp');
    const meta = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata();
    const width = meta.width || 0;
    const height = meta.height || 0;
    if (width < 1280 || height < 720) {
      throw new Error(`Dimension minimale insuffisante : l'image hero doit mesurer au moins 1280x720 pixels (reçu : ${width}x${height} px).`);
    }

    const id = randomUUID();
    const desktopFilename = `hero-${id}-desktop.webp`;
    const mobileFilename = `hero-${id}-mobile.webp`;

    const desktopBuffer = await sharp(buffer, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(1920, 1080, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();

    const mobileBuffer = await sharp(buffer, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(768, 1024, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();

    // 1. Sauvegarde locale de secours
    const heroDirs = [
      path.join(this.localDir, 'hero'),
      path.join(process.cwd(), 'uploads', 'hero'),
      path.join(process.cwd(), 'backend', 'uploads', 'hero'),
    ];
    for (const d of heroDirs) {
      if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, desktopFilename), desktopBuffer);
      fs.writeFileSync(path.join(d, mobileFilename), mobileBuffer);
    }

    // 2. Upload vers Supabase CDN pour persistance en production
    let desktopUrl = `/uploads/hero/${desktopFilename}`;
    let mobileUrl = `/uploads/hero/${mobileFilename}`;

    if (this.supabaseUrl && this.supabaseKey) {
      try {
        const desktopKey = `hero/${desktopFilename}`;
        const mobileKey = `hero/${mobileFilename}`;

        const [desktopResp, mobileResp] = await Promise.all([
          fetch(`${this.supabaseUrl}/storage/v1/object/${this.supabaseBucket}/${desktopKey}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${this.supabaseKey}`,
              apikey: this.supabaseKey,
              'Content-Type': 'image/webp',
              'x-upsert': 'true',
            },
            body: new Uint8Array(desktopBuffer) as any,
          }),
          fetch(`${this.supabaseUrl}/storage/v1/object/${this.supabaseBucket}/${mobileKey}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${this.supabaseKey}`,
              apikey: this.supabaseKey,
              'Content-Type': 'image/webp',
              'x-upsert': 'true',
            },
            body: new Uint8Array(mobileBuffer) as any,
          }),
        ]);

        if (desktopResp.ok && mobileResp.ok) {
          desktopUrl = `${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/${desktopKey}`;
          mobileUrl = `${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/${mobileKey}`;
          this.logger.log(`Images hero uploadées sur Supabase CDN: ${desktopUrl}`);
        } else {
          const errDesktop = !desktopResp.ok ? await desktopResp.text() : '';
          const errMobile = !mobileResp.ok ? await mobileResp.text() : '';
          this.logger.warn(`Échec upload hero Supabase: desktop=${desktopResp.status} ${errDesktop}, mobile=${mobileResp.status} ${errMobile}. Repli local.`);
        }
      } catch (err: any) {
        this.logger.warn(`Erreur réseau Supabase hero: ${err?.message}. Repli local.`);
      }
    }

    return {
      heroImage: desktopUrl,
      heroImageMobile: mobileUrl,
      desktopSize: desktopBuffer.length,
      mobileSize: mobileBuffer.length,
    };
  }

  async getPrivateDownload(fileUrl: string): Promise<PrivateFileDownload> {
    if (fileUrl.startsWith('private://supabase/')) {
      if (!this.supabaseUrl || !this.supabasePrivateKey) throw new Error('Stockage privé Supabase non configuré.');
      const remainder = fileUrl.replace('private://supabase/', '');
      const separator = remainder.indexOf('/');
      const bucket = remainder.slice(0, separator);
      const key = remainder.slice(separator + 1);
      if (bucket !== this.supabasePrivateBucket || !key || key.includes('..')) throw new Error('Référence de fichier privé invalide.');
      const response = await fetch(`${this.supabaseUrl}/storage/v1/object/sign/${bucket}/${key}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.supabasePrivateKey}`,
          apikey: this.supabasePrivateKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expiresIn: 300 }),
      });
      if (!response.ok) throw new Error('Impossible de créer le lien privé temporaire.');
      const result = await response.json() as { signedURL?: string; signedUrl?: string };
      const signedPath = result.signedURL || result.signedUrl;
      if (!signedPath) throw new Error('Lien privé temporaire indisponible.');
      const signedUrl = signedPath.startsWith('http') ? signedPath : `${this.supabaseUrl}/storage/v1${signedPath}`;
      if (new URL(signedUrl).origin !== new URL(this.supabaseUrl).origin) {
        throw new Error('Le stockage a retourné un lien privé externe invalide.');
      }
      return { kind: 'buffer', body: await this.fetchPrivateBuffer(signedUrl) };
    }

    if (fileUrl.startsWith('private://s3/')) {
      if (!this.s3Client) throw new Error('Stockage privé S3 non configuré.');
      const remainder = fileUrl.replace('private://s3/', '');
      const separator = remainder.indexOf('/');
      const bucket = remainder.slice(0, separator);
      const key = remainder.slice(separator + 1);
      if (bucket !== this.s3Bucket || !key || key.includes('..')) throw new Error('Référence de fichier privé invalide.');
      const response = await this.s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!response.Body) throw new Error('Fichier privé introuvable.');
      if (response.ContentLength && response.ContentLength > 10 * 1024 * 1024) {
        throw new Error('Le fichier privé dépasse la limite de téléchargement.');
      }
      const body = Buffer.from(await response.Body.transformToByteArray());
      if (body.length > 10 * 1024 * 1024) throw new Error('Le fichier privé dépasse la limite de téléchargement.');
      return { kind: 'buffer', body };
    }

    if (fileUrl.startsWith('/private/uploads/')) {
      const localPath = this.getLocalPath(fileUrl);
      if (!localPath) throw new Error('Fichier privé introuvable.');
      return { kind: 'local', path: localPath };
    }

    if (fileUrl.startsWith('/uploads/')) {
      const relativePath = fileUrl.replace(/^\/uploads\//, '');
      if (PRIVATE_UPLOAD_FOLDERS.some((folder) => relativePath.startsWith(`${folder}/`))) {
        const localPath = this.getLocalPath(fileUrl);
        if (localPath) return { kind: 'local', path: localPath };
      }
    }

    if (this.supabaseUrl && fileUrl.startsWith(`${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/`)) {
      const publicPrefix = `${this.supabaseUrl}/storage/v1/object/public/${this.supabaseBucket}/`;
      const key = decodeURIComponent(fileUrl.slice(publicPrefix.length).split('?')[0]);
      if (PRIVATE_UPLOAD_FOLDERS.some((folder) => key.startsWith(`${folder}/`))) {
        return { kind: 'buffer', body: await this.fetchPrivateBuffer(fileUrl) };
      }
    }

    if (fileUrl.startsWith('https://') || fileUrl.startsWith('http://')) {
      const publicS3Base = new URL(this.s3PublicUrl);
      const candidateS3Url = new URL(fileUrl);
      const publicS3Path = publicS3Base.pathname.replace(/\/+$/, '');
      const keyPrefix = publicS3Path ? `${publicS3Path}/` : '/';
      if (candidateS3Url.origin === publicS3Base.origin && candidateS3Url.pathname.startsWith(keyPrefix)) {
        const key = decodeURIComponent(candidateS3Url.pathname.slice(keyPrefix.length));
        if (PRIVATE_UPLOAD_FOLDERS.some((folder) => key.startsWith(`${folder}/`))) {
          return { kind: 'buffer', body: await this.fetchPrivateBuffer(fileUrl) };
        }
      }
    }

    throw new Error('Ce fichier est hébergé par une référence publique obsolète et doit être migré vers le stockage privé.');
  }

  private async fetchPrivateBuffer(url: string): Promise<Buffer> {
    const response = await fetch(url, { redirect: 'error' });
    if (!response.ok) throw new Error('Impossible de lire le fichier privé dans le stockage.');
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > 10 * 1024 * 1024) throw new Error('Le fichier privé dépasse la limite de téléchargement.');
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > 10 * 1024 * 1024) throw new Error('Le fichier privé dépasse la limite de téléchargement.');
    return body;
  }

  /**
   * Supprime physiquement un fichier local d'upload lors d'un remplacement ou de suppression.
   */
  async deleteLocalUpload(relativeUrl: string | null | undefined): Promise<void> {
    if (!relativeUrl || typeof relativeUrl !== 'string' || !relativeUrl.startsWith('/uploads/')) return;
    if (relativeUrl.includes('..') || relativeUrl.includes('\0')) return;
    const cleanSubpath = relativeUrl.replace(/^\/uploads\//, '');
    const candidateDirs = [
      this.localDir,
      path.join(process.cwd(), 'uploads'),
      path.join(process.cwd(), 'backend', 'uploads'),
    ];
    for (const base of candidateDirs) {
      const fullPath = path.resolve(base, cleanSubpath);
      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
          this.logger.log(`Fichier d'upload supprimé du disque : ${fullPath}`);
        } catch (e: any) {
          this.logger.warn(`Impossible de supprimer le fichier ${fullPath} : ${e.message}`);
        }
      }
    }
  }

  /**
   * Vérifie formellement qu'un chemin de fichier commence par le préfixe autorisé,
   * ne contient aucune évasion de répertoire (..), et existe physiquement sur le disque.
   */
  async validateUploadPath(url: string | null | undefined, prefix: '/uploads/campus/' | '/uploads/hero/'): Promise<boolean> {
    if (!url || typeof url !== 'string') {
      return false;
    }

    // Les URLs Supabase CDN sont toujours considérées comme valides (fichier persisté sur le cloud)
    const folder = prefix === '/uploads/hero/' ? 'hero' : 'campus';
    if (this.isSupabaseCdnUrl(url, folder)) {
      return true;
    }

    if (!url.startsWith(prefix)) {
      return false;
    }
    if (url.includes('..') || url.includes('\0')) {
      return false;
    }
    const relativeSubPath = url.replace(/^\/uploads\//, '');
    const candidateDirs = [
      this.localDir,
      path.join(process.cwd(), 'uploads'),
      path.join(process.cwd(), 'backend', 'uploads'),
    ];

    for (const base of candidateDirs) {
      const resolved = path.resolve(base, relativeSubPath);
      const expectedDir = path.resolve(base, prefix.replace(/^\/uploads\//, ''));
      if (resolved.startsWith(expectedDir)) {
        try {
          await fs.promises.access(resolved, fs.constants.R_OK);
          return true;
        } catch {
          // Continuer sur le candidat suivant
        }
      }
    }
    return false;
  }
}

