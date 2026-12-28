import { BadRequestException } from '@nestjs/common';
import ExcelJS from 'exceljs';

export interface ParsedSpreadsheetRow {
  rowNumber: number;
  values: Record<string, string>;
}

export interface TemplateColumn {
  header: string;
  key: string;
  width: number;
}

export interface BulkImportRowResult<TData> {
  rowNumber: number;
  status: 'new' | 'duplicate' | 'error';
  message?: string;
  data: TData;
}

export interface BulkImportSummary {
  total: number;
  newCount: number;
  duplicateCount: number;
  errorCount: number;
}

export function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizeTextKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizePhoneDigits(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\D/g, '');
}

export function parseBooleanFlag(
  raw: string | undefined,
  defaultValue: boolean,
): boolean | null {
  if (raw === undefined || raw.trim() === '') return defaultValue;
  const normalized = normalizeTextKey(raw);
  if (['si', 'sí', 's', 'yes', 'y', 'true', '1', 'activo'].includes(normalized)) {
    return true;
  }
  if (['no', 'n', 'false', '0', 'inactivo'].includes(normalized)) {
    return false;
  }
  return null;
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
    if ('result' in value && value.result !== undefined && value.result !== null) {
      return String(value.result).trim();
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText
        .map((part) => part.text ?? '')
        .join('')
        .trim();
    }
  }
  return String(value).trim();
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectCsvDelimiter(headerLine: string): string {
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  return semiCount > commaCount ? ';' : ',';
}

function parseCsvBuffer(buffer: Buffer): ParsedSpreadsheetRow[] {
  const text = buffer
    .toString('utf-8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = text.split('\n');
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim().length > 0);
  if (firstNonEmptyIdx === -1) {
    throw new BadRequestException('El archivo está vacío.');
  }

  const delimiter = detectCsvDelimiter(lines[firstNonEmptyIdx]);
  const headers = splitCsvLine(lines[firstNonEmptyIdx], delimiter).map(
    normalizeHeader,
  );

  if (headers.every((h) => !h)) {
    throw new BadRequestException(
      'No se encontraron encabezados válidos en la primera fila.',
    );
  }

  const rows: ParsedSpreadsheetRow[] = [];
  for (let i = firstNonEmptyIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cols = splitCsvLine(line, delimiter);
    const values: Record<string, string> = {};
    let hasAnyValue = false;
    headers.forEach((header, idx) => {
      if (!header) return;
      const val = (cols[idx] ?? '').trim();
      values[header] = val;
      if (val) hasAnyValue = true;
    });
    if (hasAnyValue) {
      rows.push({ rowNumber: i + 1, values });
    }
  }

  return rows;
}

async function parseXlsxBuffer(buffer: Buffer): Promise<ParsedSpreadsheetRow[]> {
  const workbook = new ExcelJS.Workbook();
  const arrayBuffer = Uint8Array.from(buffer).buffer;
  await workbook.xlsx.load(arrayBuffer as never);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new BadRequestException('El archivo Excel no contiene hojas.');
  }

  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = normalizeHeader(cellValueToString(cell.value));
  });

  if (!headers.some((h) => Boolean(h))) {
    throw new BadRequestException(
      'No se encontraron encabezados válidos en la primera fila del Excel.',
    );
  }

  const rows: ParsedSpreadsheetRow[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const values: Record<string, string> = {};
    let hasAnyValue = false;

    for (let col = 1; col < headers.length; col += 1) {
      const header = headers[col];
      if (!header) continue;
      const val = cellValueToString(row.getCell(col).value);
      values[header] = val;
      if (val) hasAnyValue = true;
    }

    if (hasAnyValue) {
      rows.push({ rowNumber, values });
    }
  });

  return rows;
}

export async function parseSpreadsheetFile(
  file?: Express.Multer.File,
): Promise<ParsedSpreadsheetRow[]> {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new BadRequestException(
      'Debes adjuntar un archivo .xlsx o .csv válido.',
    );
  }

  const name = (file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (
    name.endsWith('.xlsx') ||
    mime.includes('spreadsheetml') ||
    mime.includes('ms-excel')
  ) {
    if (name.endsWith('.csv') || mime.includes('text/csv')) {
      return parseCsvBuffer(file.buffer);
    }
    try {
      return await parseXlsxBuffer(file.buffer);
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        'No se pudo leer el archivo Excel (.xlsx). Verifica que no esté dañado o usa la plantilla descargable.',
      );
    }
  }

  if (name.endsWith('.csv') || mime.includes('csv') || mime.includes('text/plain')) {
    return parseCsvBuffer(file.buffer);
  }

  throw new BadRequestException(
    'Formato no soportado. Sube un archivo .xlsx o .csv.',
  );
}

export async function buildTemplateXlsx(
  sheetName: string,
  columns: TemplateColumn[],
  exampleRows: Record<string, string | number>[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E466E' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  exampleRows.forEach((row) => sheet.addRow(row));
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTemplateCsv(
  columns: TemplateColumn[],
  exampleRows: Record<string, string | number>[],
): string {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = exampleRows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key] ?? '')).join(','),
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

export function pickFirstValue(
  values: Record<string, string>,
  aliases: string[],
): string {
  for (const key of aliases) {
    if (values[key] !== undefined && values[key] !== '') {
      return values[key];
    }
  }
  return '';
}
