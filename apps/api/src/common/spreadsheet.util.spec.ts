import {
  buildTemplateCsv,
  buildTemplateXlsx,
  normalizeHeader,
  normalizePhoneDigits,
  normalizeTextKey,
  parseBooleanFlag,
  parseSpreadsheetFile,
} from './spreadsheet.util';

describe('spreadsheet.util', () => {
  it('normalizes headers and text keys ignoring accents and spaces', () => {
    expect(normalizeHeader('\uFEFFTeléfono / WhatsApp')).toBe(
      'telefono_whatsapp',
    );
    expect(normalizeTextKey('  Familia   Pérez  ')).toBe('familia perez');
    expect(normalizePhoneDigits('+51 999-888-777')).toBe('51999888777');
  });

  it('parses boolean flags with Spanish/English aliases', () => {
    expect(parseBooleanFlag('SI', false)).toBe(true);
    expect(parseBooleanFlag('sí', false)).toBe(true);
    expect(parseBooleanFlag('NO', true)).toBe(false);
    expect(parseBooleanFlag('', true)).toBe(true);
    expect(parseBooleanFlag('talvez', false)).toBeNull();
  });

  it('parses CSV with semicolon delimiter, quotes, and BOM', async () => {
    const csv =
      '\uFEFFNombre;Teléfono;Cupos;Mesa\r\n"Familia Pérez, Gómez";999888777;4;Mesa 1\r\nMaría;988777666;2;Mesa 2\r\n';
    const file = {
      originalname: 'invitados.csv',
      mimetype: 'text/csv',
      buffer: Buffer.from(csv, 'utf-8'),
    } as Express.Multer.File;

    const rows = await parseSpreadsheetFile(file);
    expect(rows).toHaveLength(2);
    expect(rows[0].values).toEqual({
      nombre: 'Familia Pérez, Gómez',
      telefono: '999888777',
      cupos: '4',
      mesa: 'Mesa 1',
    });
    expect(rows[1].values.nombre).toBe('María');
  });

  it('roundtrips generated XLSX template through parseSpreadsheetFile', async () => {
    const columns = [
      { header: 'Titulo', key: 'title', width: 28 },
      { header: 'Precio', key: 'price', width: 12 },
      { header: 'Categoría', key: 'category', width: 20 },
    ];
    const buffer = await buildTemplateXlsx('Regalos', columns, [
      { title: 'Licuadora Oster', price: 299.5, category: 'Cocina' },
    ]);

    const rows = await parseSpreadsheetFile({
      originalname: 'plantilla-regalos.xlsx',
      mimetype:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer,
    } as Express.Multer.File);

    expect(rows).toHaveLength(1);
    expect(rows[0].values).toEqual({
      titulo: 'Licuadora Oster',
      precio: '299.5',
      categoria: 'Cocina',
    });
  });

  it('builds valid UTF-8 BOM CSV template', () => {
    const csv = buildTemplateCsv(
      [
        { header: 'Nombre', key: 'groupName', width: 20 },
        { header: 'Cupos', key: 'maxGuests', width: 10 },
      ],
      [{ groupName: 'Familia López', maxGuests: 3 }],
    );
    expect(csv.startsWith('\uFEFFNombre,Cupos')).toBe(true);
    expect(csv).toContain('Familia López,3');
  });
});
