import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export interface StoredFileResult {
  url: string;
  storageKey: string;
}

export interface StoredPrivateFileResult {
  storageKey: string;
  mimeType: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
};

const AUDIO_MIME_TO_EXT: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
};

const RECEIPT_MIME_TO_EXT: Record<string, string> = {
  ...MIME_TO_EXT,
  'application/pdf': '.pdf',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.pdf': 'application/pdf',
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: 'local' | 'r2';
  private readonly uploadDir: string;
  private readonly privateUploadDir: string;
  private readonly publicApiUrl: string;
  private r2Client: S3Client | null = null;

  constructor(private readonly configService: ConfigService) {
    const configuredDriver = (
      this.configService.get<string>('STORAGE_DRIVER') || 'local'
    ).toLowerCase();
    this.driver = configuredDriver === 'r2' ? 'r2' : 'local';

    const rawUploadDir =
      this.configService.get<string>('UPLOAD_DIR') || './uploads';
    this.uploadDir = path.resolve(process.cwd(), rawUploadDir);

    const rawPrivateUploadDir =
      this.configService.get<string>('PRIVATE_UPLOAD_DIR') ||
      './private-uploads';
    this.privateUploadDir = path.resolve(process.cwd(), rawPrivateUploadDir);

    this.publicApiUrl = (
      this.configService.get<string>('PUBLIC_API_URL') || ''
    ).replace(/\/$/, '');
  }

  async uploadImage(
    file: Express.Multer.File,
    folder = 'events',
  ): Promise<StoredFileResult> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar una imagen');
    }

    const ext = MIME_TO_EXT[file.mimetype];
    if (!ext) {
      throw new BadRequestException(
        'Formato de imagen no permitido. Usa JPG, PNG, WEBP o AVIF.',
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException('La imagen no debe superar los 8 MB.');
    }

    const safeFolder = this.sanitizeFolder(folder);
    const storageKey = `${safeFolder}/${randomUUID()}${ext}`;

    if (this.driver === 'r2') {
      return this.uploadToR2(file.buffer, file.mimetype, storageKey);
    }

    return this.uploadToLocal(file.buffer, storageKey);
  }

  async uploadAudio(
    file: Express.Multer.File,
    folder = 'audio',
  ): Promise<StoredFileResult> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo de audio');
    }

    const ext = AUDIO_MIME_TO_EXT[file.mimetype];
    if (!ext) {
      throw new BadRequestException(
        'Formato de audio no permitido. Usa MP3, M4A, AAC, OGG o WAV.',
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      throw new BadRequestException('El audio no debe superar los 15 MB.');
    }

    const safeFolder = this.sanitizeFolder(folder);
    const storageKey = `${safeFolder}/${randomUUID()}${ext}`;

    if (this.driver === 'r2') {
      return this.uploadToR2(file.buffer, file.mimetype, storageKey);
    }

    return this.uploadToLocal(file.buffer, storageKey);
  }

  async uploadPrivateFile(
    file: Express.Multer.File,
    folder = 'receipts',
  ): Promise<StoredPrivateFileResult> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo');
    }

    const ext = RECEIPT_MIME_TO_EXT[file.mimetype];
    if (!ext) {
      throw new BadRequestException(
        'Formato de comprobante no permitido. Usa JPG, PNG, WEBP, AVIF o PDF.',
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException('El comprobante no debe superar los 8 MB.');
    }

    const safeFolder = this.sanitizeFolder(folder);
    const storageKey = `private/${safeFolder}/${randomUUID()}${ext}`;

    if (this.driver === 'r2') {
      const { client, bucket } = this.getR2Config();
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: storageKey,
          Body: file.buffer,
          ContentType: file.mimetype,
        }),
      );
      return { storageKey, mimeType: file.mimetype };
    }

    const targetPath = path.resolve(this.privateUploadDir, storageKey);
    if (!targetPath.startsWith(this.privateUploadDir + path.sep)) {
      throw new BadRequestException('Ruta de almacenamiento inválida');
    }

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, file.buffer);
    return { storageKey, mimeType: file.mimetype };
  }

  async readPrivateFile(
    storageKey: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const ext = path.extname(storageKey).toLowerCase();
    const mimeType = EXT_TO_MIME[ext] || 'application/octet-stream';

    if (this.driver === 'r2') {
      const { client, bucket } = this.getR2Config();
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );
      const byteArray = await response.Body?.transformToByteArray();
      if (!byteArray) {
        throw new InternalServerErrorException(
          'No se pudo leer el comprobante desde almacenamiento',
        );
      }
      return {
        buffer: Buffer.from(byteArray),
        mimeType: response.ContentType || mimeType,
      };
    }

    const targetPath = path.resolve(this.privateUploadDir, storageKey);
    if (!targetPath.startsWith(this.privateUploadDir + path.sep)) {
      throw new BadRequestException('Ruta de almacenamiento inválida');
    }

    const buffer = await fs.readFile(targetPath);
    return { buffer, mimeType };
  }

  async deletePrivateFile(storageKey: string | null | undefined): Promise<void> {
    if (!storageKey) return;

    if (this.driver === 'r2') {
      await this.deleteFromR2(storageKey);
      return;
    }

    const targetPath = path.resolve(this.privateUploadDir, storageKey);
    if (!targetPath.startsWith(this.privateUploadDir + path.sep)) {
      return;
    }

    try {
      await fs.unlink(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        this.logger.warn(
          `No se pudo eliminar comprobante privado ${storageKey}`,
        );
      }
    }
  }

  async deleteImage(storageKey: string | null | undefined): Promise<void> {
    if (!storageKey) return;

    if (this.driver === 'r2') {
      await this.deleteFromR2(storageKey);
      return;
    }

    await this.deleteFromLocal(storageKey);
  }

  private sanitizeFolder(folder: string): string {
    return (
      folder
        .split('/')
        .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, ''))
        .filter((segment) => segment.length > 0 && segment !== '..')
        .join('/') || 'files'
    );
  }

  private async uploadToLocal(
    buffer: Buffer,
    storageKey: string,
  ): Promise<StoredFileResult> {
    const targetPath = path.resolve(this.uploadDir, storageKey);
    if (!targetPath.startsWith(this.uploadDir)) {
      throw new BadRequestException('Ruta de almacenamiento inválida');
    }

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    const urlPrefix = this.publicApiUrl ? `${this.publicApiUrl}/uploads` : '/uploads';
    return {
      url: `${urlPrefix}/${storageKey}`,
      storageKey,
    };
  }

  private async deleteFromLocal(storageKey: string): Promise<void> {
    const targetPath = path.resolve(this.uploadDir, storageKey);
    if (!targetPath.startsWith(this.uploadDir)) {
      return;
    }

    try {
      await fs.unlink(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        this.logger.warn(`No se pudo eliminar archivo local ${storageKey}`);
      }
    }
  }

  private getR2Config() {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>(
      'R2_SECRET_ACCESS_KEY',
    );
    const bucket = this.configService.get<string>('R2_BUCKET');
    const publicUrl = (
      this.configService.get<string>('R2_PUBLIC_URL') || ''
    ).replace(/\/$/, '');

    if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
      throw new InternalServerErrorException(
        'Faltan variables de configuración de Cloudflare R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL).',
      );
    }

    if (!this.r2Client) {
      this.r2Client = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
      });
    }

    return { client: this.r2Client, bucket, publicUrl };
  }

  private async uploadToR2(
    buffer: Buffer,
    contentType: string,
    storageKey: string,
  ): Promise<StoredFileResult> {
    const { client, bucket, publicUrl } = this.getR2Config();

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: contentType,
      }),
    );

    return {
      url: `${publicUrl}/${storageKey}`,
      storageKey,
    };
  }

  private async deleteFromR2(storageKey: string): Promise<void> {
    try {
      const { client, bucket } = this.getR2Config();
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error eliminando en R2';
      this.logger.warn(`No se pudo eliminar ${storageKey} de R2: ${message}`);
    }
  }
}
