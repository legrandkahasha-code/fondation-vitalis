import type { Response } from 'express';
import type { PrivateFileDownload } from '../services/storage.service';

const CONTENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

export function sendProtectedDownload(
  response: Response,
  file: PrivateFileDownload,
  filename: string,
): void {
  response.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (file.kind === 'local') {
    response.download(file.path, filename);
    return;
  }

  const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase();
  response
    .status(200)
    .set({
      'Content-Type': CONTENT_TYPES[extension] || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
    })
    .send(file.body);
}
