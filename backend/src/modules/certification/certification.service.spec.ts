import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CertificationService } from './certification.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PedagogieService } from '../pedagogie/pedagogie.service';
import { PdfService } from '../../common/services/pdf.service';
import { StorageService } from '../../common/services/storage.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { NotificationsService } from '../notifications/notifications.service';

describe('CertificationService (Business Rules)', () => {
  let service: CertificationService;

  const mockPrisma = {
    utilisateur: { findUnique: jest.fn() },
    formation: { findUnique: jest.fn() },
    certificat: { findFirst: jest.fn(), create: jest.fn() },
    auditLog: { create: jest.fn() },
    module: { findMany: jest.fn() },
    $transaction: jest.fn((cb: any) => cb(mockPrisma)),
    $executeRawUnsafe: jest.fn(),
  };

  const mockPedagogie = {
    getProgressByFormation: jest.fn(),
    getMoyennePonderee: jest.fn(),
  };

  const mockPdf = { generateCertificatPdf: jest.fn().mockResolvedValue(Buffer.from('pdf')) };
  const mockStorage = {
    uploadFile: jest.fn().mockResolvedValue('/uploads/certificats/test.pdf'),
    getPrivateDownload: jest.fn().mockResolvedValue({ kind: 'buffer', body: Buffer.from('pdf') }),
  };
  const mockNotifications = { emit: jest.fn(), stream: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CertificationService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: PedagogieService, useValue: mockPedagogie },
        { provide: PdfService, useValue: mockPdf },
        { provide: StorageService, useValue: mockStorage },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();

    service = module.get<CertificationService>(CertificationService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('emettreCertificat', () => {
    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.utilisateur.findUnique.mockResolvedValue(null);
      await expect(service.emettreCertificat('f1', 'u1', 'http://localhost:4200')).rejects.toThrow(NotFoundException);
    });

    it('should throw if completion rate < 100% (BR-03)', async () => {
      mockPrisma.utilisateur.findUnique.mockResolvedValue({ id: 'u1', nom: 'D', prenom: 'J', etablissement: { nom: 'E' } });
      mockPrisma.formation.findUnique.mockResolvedValue({ id: 'f1', titre: 'T', etablissement: { nom: 'E' } });
      mockPrisma.certificat.findFirst.mockResolvedValue(null);
      mockPedagogie.getProgressByFormation.mockResolvedValue({ completionRate: 80 });
      await expect(service.emettreCertificat('f1', 'u1', 'http://localhost:4200')).rejects.toThrow(/BR-03/);
    });

    it('should throw if mandatory modules have no grades (BR-03 strict)', async () => {
      mockPrisma.utilisateur.findUnique.mockResolvedValue({ id: 'u1', nom: 'D', prenom: 'J', etablissement: { nom: 'E' } });
      mockPrisma.formation.findUnique.mockResolvedValue({ id: 'f1', titre: 'T', etablissement: { nom: 'E' } });
      mockPrisma.certificat.findFirst.mockResolvedValue(null);
      mockPedagogie.getProgressByFormation.mockResolvedValue({ completionRate: 100 });
      // auditCompletudeEvaluations appelle prisma.module.findMany — simule un module sans note
      mockPrisma.module.findMany.mockResolvedValue([
        { id: 'm1', titre: 'Module 1', coefficient: 1, evaluations: [], devoirs: [], quiz: [] },
      ]);
      await expect(service.emettreCertificat('f1', 'u1', 'http://localhost:4200')).rejects.toThrow(/BR-03/);
    });

    it('should emit cert with CERT-YYYY-XXXXX format (BR-04)', async () => {
      mockPrisma.utilisateur.findUnique.mockResolvedValue({ id: 'u1', nom: 'D', prenom: 'J', etablissement: { nom: 'E' } });
      mockPrisma.formation.findUnique.mockResolvedValue({ id: 'f1', titre: 'T', etablissement: { nom: 'E' } });
      mockPrisma.certificat.findFirst.mockResolvedValue(null);
      mockPedagogie.getProgressByFormation.mockResolvedValue({ completionRate: 100 });
      mockPedagogie.getMoyennePonderee.mockResolvedValue(15);
      // Tous les modules obligatoires sont évalués (audit passe)
      mockPrisma.module.findMany.mockResolvedValue([
        {
          id: 'm1', titre: 'Module 1', coefficient: 1,
          evaluations: [{ id: 'e1', notes: [{ utilisateurId: 'u1', valeur: 15 }] }],
          devoirs: [], quiz: [],
        },
      ]);
      mockPrisma.certificat.create.mockImplementation(({ data }) => ({ id: 'cert-1', ...data }));

      const res = await service.emettreCertificat('f1', 'u1', 'http://localhost:4200');
      expect(res.success).toBe(true);
      expect(res.certificat.numeroSerie).toMatch(new RegExp(`CERT-${new Date().getFullYear()}-\\d{5}`));
      expect(res.certificat.urlPdfS3).toBe(`/api/certification/download/${res.certificat.numeroSerie}`);
      expect(JSON.stringify(res)).not.toContain('/uploads/certificats/');
      expect(mockNotifications.emit).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          urlPdfS3: `/api/apprenant/certificats/${res.certificat.id}/download`,
        }),
      }));
    });
  });

  describe('downloadPdf', () => {
    it('refuses to expose a certificate to a different learner', async () => {
      mockPrisma.certificat.findFirst.mockResolvedValue({
        numeroSerie: 'CERT-2026-00001',
        utilisateurId: 'owner-1',
        formationId: 'formation-1',
        urlPdfS3: 'private://supabase/vitalis-private/certificats/test.pdf',
        formation: { etablissementId: 'etab-1' },
      });

      await expect(service.downloadPdf('CERT-2026-00001', {
        id: 'other-learner',
        role: 'APPRENANT',
      })).rejects.toThrow(ForbiddenException);
      expect(mockStorage.getPrivateDownload).not.toHaveBeenCalled();
    });
  });
});
