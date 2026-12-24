import { PdfService } from './pdf.service';

describe('PdfService brochure', () => {
  it('generates a valid PDF from public catalogue data', async () => {
    const service = new PdfService();
    const pdf = await service.generateBrochureCataloguePdf({
      anneeSession: '2027',
      qrOrientationUrl: 'https://vitaliseup.org/#formulaire-orientation',
      siteUrl: 'https://vitaliseup.org',
      formations: [
        {
          titre: 'Formation publiée',
          description: 'Présentation de la formation.',
          fraisInscription: 0,
          modulesCount: 1,
          modulesDetails: [{ titre: 'Module public' }],
        },
      ],
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1_000);
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(3);
  });
});
