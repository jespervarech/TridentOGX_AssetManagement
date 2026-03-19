import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  Paragraph,
  Table as DocxTable,
  TableCell as DocxTableCell,
  TableRow as DocxTableRow,
  TextRun,
  WidthType,
  ShadingType,
  convertInchesToTwip,
} from 'docx';
import { Database } from '@/lib/supabase';

type Asset = Database['public']['Tables']['assets']['Row'];
type Assignment = Database['public']['Tables']['asset_assignments']['Row'];
type Maintenance = Database['public']['Tables']['maintenance_records']['Row'];
type Employee = Database['public']['Tables']['employees']['Row'];
type AssignmentWithEmployee = Assignment & { employee?: Employee };
type LogoAsset = {
  bytes: Uint8Array;
  type: 'png' | 'jpg';
  width: number;
  height: number;
};
const DEFAULT_LOGO_URL =
  'https://kuygmkkhxwfdlrzjeuyy.supabase.co/storage/v1/object/public/logo/Arda_Sponsor_Logos_Trident.png';
const FIXED_FOOTER_TEXT =
  'Document Confidentiel · Usage Interne Uniquement     |     FAM-2026-TOGX--OM-PC12';

// ─── Design tokens (mirrors the HTML design) ────────────────────────────────
const C = {
  ink:       '0F1923',
  blue:      '1A56DB',
  blueLight: '3B7CF4',
  muted:     '6B7A90',
  paperDark: 'F3F5F8',
  rule:      'DDE2EA',
  white:     'FFFFFF',
  green:     '2E9A5A',
  greenBg:   'E8F8EF',
  greenBdr:  'A3D9BC',
  greyBg:    'F3F5F8',
  greyBdr:   'DDE2EA',
  blueBg:    'EBF1FD',
  blueBdr:   'A3BDEE',
  amberBg:   'FDF6E8',
  amberBdr:  'E8C96A',
  amber:     'B8963E',
} as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatAssignmentPeriod(assignedDate: string, returnedDate: string | null) {
  return returnedDate
    ? `${assignedDate}  →  ${returnedDate}`
    : `${assignedDate}  →  Présent`;
}

function today(): string {
  return new Date().toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function base64ToBytes(base64: string): Uint8Array {
  const cleanBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
  const binary = window.atob(cleanBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window.btoa(binary);
}

function getImageDimensions(bytes: Uint8Array, mimeType: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const imageUrl = `data:${mimeType};base64,${bytesToBase64(bytes)}`;
    const image = new Image();

    image.onload = () => {
      const width = image.naturalWidth || 1;
      const height = image.naturalHeight || 1;
      resolve({ width, height });
    };

    image.onerror = () => {
      resolve({ width: 320, height: 90 });
    };

    image.src = imageUrl;
  });
}

function scaleLogo(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

async function resolveLogoAsset(logoBase64?: string): Promise<LogoAsset | null> {
  if (logoBase64) {
    const bytes = base64ToBytes(logoBase64);
    const dimensions = await getImageDimensions(bytes, 'image/png');
    return {
      bytes,
      type: 'png',
      width: dimensions.width,
      height: dimensions.height,
    };
  }

  try {
    const response = await fetch(DEFAULT_LOGO_URL);
    if (!response.ok) return null;
    const mimeType = response.headers.get('content-type') || 'image/png';
    const type: 'png' | 'jpg' = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
    const bytes = new Uint8Array(await response.arrayBuffer());
    const dimensions = await getImageDimensions(bytes, mimeType);
    return {
      bytes,
      type,
      width: dimensions.width,
      height: dimensions.height,
    };
  } catch {
    return null;
  }
}

/** Thin horizontal rule paragraph */
function rule(color: string = C.rule, thickness = 4): Paragraph {
  return new Paragraph({
    border: {
      bottom: { style: BorderStyle.SINGLE, size: thickness, color },
    },
    spacing: { before: 0, after: 0 },
  });
}

/** Vertical spacer */
function spacer(before = 160, after = 0): Paragraph {
  return new Paragraph({ spacing: { before, after }, children: [] });
}

/** Section header: "01  INFORMATIONS MACHINE  ─────────────" */
function sectionHeader(number: string, title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 280, after: 120 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 2, color: C.rule },
    },
    children: [
      new TextRun({
        text: `${number}  `,
        color: C.blue,
        size: 18,
        font: 'Courier New',
      }),
      new TextRun({
        text: title.toUpperCase(),
        color: C.muted,
        size: 16,
        font: 'Courier New',
        characterSpacing: 60,
      }),
    ],
  });
}

/** Shaded cell (left label column) */
function labelCell(text: string, widthPct = 32): DocxTableCell {
  return new DocxTableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.SOLID, color: C.paperDark, fill: C.paperDark },
    borders: {
      top:    { style: BorderStyle.SINGLE, size: 1, color: C.rule },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: C.rule },
      left:   { style: BorderStyle.NONE,   size: 0, color: C.rule },
      right:  { style: BorderStyle.SINGLE, size: 1, color: C.rule },
    },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text.toUpperCase(),
            color: C.muted,
            size: 14,
            font: 'Courier New',
            characterSpacing: 40,
          }),
        ],
      }),
    ],
  });
}

/** Value cell (right column) */
function valueCell(
  text: string,
  opts: { highlight?: boolean; accent?: boolean } = {}
): DocxTableCell {
  return new DocxTableCell({
    width: { size: 68, type: WidthType.PERCENTAGE },
    borders: {
      top:    { style: BorderStyle.SINGLE, size: 1, color: C.rule },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: C.rule },
      left:   { style: BorderStyle.NONE,   size: 0, color: C.rule },
      right:  { style: BorderStyle.NONE,   size: 0, color: C.rule },
    },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text || '—',
            color: opts.highlight ? C.blue : C.ink,
            size: 18,
            font: 'Courier New',
            bold: opts.highlight,
          }),
        ],
      }),
    ],
  });
}

/** Build a label/value info table */
function infoTable(rows: Array<[string, string, boolean?]>): DocxTable {
  return new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top:              { style: BorderStyle.SINGLE, size: 2, color: C.rule },
      bottom:           { style: BorderStyle.SINGLE, size: 2, color: C.rule },
      left:             { style: BorderStyle.NONE,   size: 0, color: C.rule },
      right:            { style: BorderStyle.NONE,   size: 0, color: C.rule },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: C.rule },
      insideVertical:   { style: BorderStyle.NONE,   size: 0, color: C.rule },
    },
    rows: rows.map(([label, value, highlight]) =>
      new DocxTableRow({
        children: [labelCell(label), valueCell(value, { highlight })],
      })
    ),
  });
}

/** Current assignment table — blue-tinted border */
function currentAssignmentTable(rows: Array<[string, string]>): DocxTable {
  return new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top:              { style: BorderStyle.SINGLE, size: 6, color: C.blue },
      bottom:           { style: BorderStyle.SINGLE, size: 2, color: C.blueBdr },
      left:             { style: BorderStyle.SINGLE, size: 6, color: C.blue },
      right:            { style: BorderStyle.SINGLE, size: 2, color: C.blueBdr },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: C.blueBdr },
      insideVertical:   { style: BorderStyle.NONE,   size: 0, color: C.blueBdr },
    },
    rows: rows.map(([label, value]) =>
      new DocxTableRow({
        children: [
          new DocxTableCell({
            width: { size: 32, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.SOLID, color: C.blueBg, fill: C.blueBg },
            borders: {
              top:    { style: BorderStyle.SINGLE, size: 1, color: C.blueBdr },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: C.blueBdr },
              left:   { style: BorderStyle.NONE,   size: 0, color: C.blueBdr },
              right:  { style: BorderStyle.SINGLE, size: 1, color: C.blueBdr },
            },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: label.toUpperCase(),
                    color: C.blueLight,
                    size: 14,
                    font: 'Courier New',
                    characterSpacing: 40,
                  }),
                ],
              }),
            ],
          }),
          new DocxTableCell({
            width: { size: 68, type: WidthType.PERCENTAGE },
            borders: {
              top:    { style: BorderStyle.SINGLE, size: 1, color: C.blueBdr },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: C.blueBdr },
              left:   { style: BorderStyle.NONE,   size: 0, color: C.blueBdr },
              right:  { style: BorderStyle.NONE,   size: 0, color: C.blueBdr },
            },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: value || '—',
                    color: C.ink,
                    size: 18,
                    font: 'Courier New',
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    ),
  });
}

/** Status badge — returns inline TextRun styled as a badge */
function statusText(status: string): TextRun {
  const map: Record<string, { color: string; bg: string }> = {
    active:    { color: C.green,  bg: C.greenBg  },
    assigned:  { color: C.green,  bg: C.greenBg  },
    returned:  { color: C.muted,  bg: C.greyBg   },
    completed: { color: '2E5E9A', bg: C.blueBg   },
    done:      { color: '2E5E9A', bg: C.blueBg   },
    pending:   { color: C.amber,  bg: C.amberBg  },
    'en cours':{ color: C.amber,  bg: C.amberBg  },
  };
  const key = status.toLowerCase();
  const style = map[key] ?? { color: C.muted, bg: C.greyBg };
  return new TextRun({
    text: `  ${status.toUpperCase()}  `,
    color: style.color,
    size: 14,
    font: 'Courier New',
    characterSpacing: 30,
    shading: { type: ShadingType.SOLID, color: style.bg, fill: style.bg },
  });
}

/** Data table (assignments / maintenance) with dark header row */
function dataTable(
  headers: string[],
  bodyRows: (string | TextRun)[][]
): DocxTable {
  const headerRow = new DocxTableRow({
    children: headers.map((h) =>
      new DocxTableCell({
        shading: { type: ShadingType.SOLID, color: C.ink, fill: C.ink },
        borders: {
          top:    { style: BorderStyle.NONE, size: 0, color: C.ink },
          bottom: { style: BorderStyle.NONE, size: 0, color: C.ink },
          left:   { style: BorderStyle.NONE, size: 0, color: C.ink },
          right:  { style: BorderStyle.SINGLE, size: 1, color: '1E2D3D' },
        },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: h.toUpperCase(),
                color: C.blueLight,
                size: 14,
                font: 'Courier New',
                characterSpacing: 40,
              }),
            ],
          }),
        ],
      })
    ),
  });

  const rows = bodyRows.map((cells, i) =>
    new DocxTableRow({
      children: cells.map((cell) =>
        new DocxTableCell({
          shading:
            i % 2 === 1
              ? { type: ShadingType.SOLID, color: 'FAFBFD', fill: 'FAFBFD' }
              : undefined,
          borders: {
            top:    { style: BorderStyle.SINGLE, size: 1, color: C.rule },
            bottom: { style: BorderStyle.SINGLE, size: 1, color: C.rule },
            left:   { style: BorderStyle.NONE,   size: 0, color: C.rule },
            right:  { style: BorderStyle.SINGLE, size: 1, color: C.rule },
          },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [
            new Paragraph({
              children: [
                typeof cell === 'string'
                  ? new TextRun({ text: cell || '—', color: C.ink, size: 18, font: 'Courier New' })
                  : cell,
              ],
            }),
          ],
        })
      ),
    })
  );

  return new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top:              { style: BorderStyle.SINGLE, size: 2, color: C.ink },
      bottom:           { style: BorderStyle.SINGLE, size: 2, color: C.rule },
      left:             { style: BorderStyle.NONE,   size: 0, color: C.rule },
      right:            { style: BorderStyle.NONE,   size: 0, color: C.rule },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: C.rule },
      insideVertical:   { style: BorderStyle.SINGLE, size: 1, color: C.rule },
    },
    rows: [headerRow, ...rows],
  });
}

// ─── Main export ─────────────────────────────────────────────────────────────

export async function downloadAssignmentSheetDocx(params: {
  asset: Asset;
  currentAssignment?: AssignmentWithEmployee;
  assignments: AssignmentWithEmployee[];
  maintenance: Maintenance[];
  logoBase64?: string; // optional: pass your Trident logo as a base64 string
}) {
  const { asset, currentAssignment, assignments, maintenance, logoBase64 } = params;
  const logoAsset = await resolveLogoAsset(logoBase64);
  const headerLogoSize = logoAsset
    ? scaleLogo(logoAsset.width, logoAsset.height, 210, 58)
    : null;
  const footerLogoSize = logoAsset
    ? scaleLogo(logoAsset.width, logoAsset.height, 130, 34)
    : null;

  // ── Logo paragraph (optional) ──────────────────────────────────────────────
  const logoParagraph = logoAsset && headerLogoSize
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0 },
        children: [
          new ImageRun({
            data: logoAsset.bytes,
            transformation: headerLogoSize,
            type: logoAsset.type,
          }),
        ],
      })
    : new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: 'TRIDENT OGX',
            color: C.blue,
            size: 28,
            font: 'Courier New',
            bold: true,
          }),
        ],
      });

  // ── Document title block ────────────────────────────────────────────────────
  const titleBlock = new Paragraph({
    spacing: { before: 200, after: 0 },
    children: [
      new TextRun({ text: 'FICHE ', color: C.ink,  size: 52, font: 'Courier New', bold: true }),
      new TextRun({ text: 'ASSIGNEMENT', color: C.blue, size: 52, font: 'Courier New', bold: true }),
      new TextRun({ text: ' MACHINE',   color: C.ink,  size: 52, font: 'Courier New', bold: true }),
    ],
  });

  const subtitleBlock = new Paragraph({
    spacing: { before: 80, after: 0 },
    children: [
      new TextRun({
        text: `Document Interne · RH / IT     |     Généré le ${today()}`,
        color: C.muted,
        size: 14,
        font: 'Courier New',
        characterSpacing: 30,
      }),
    ],
  });

  const serialBlock = new Paragraph({
    spacing: { before: 60, after: 0 },
    children: [
      new TextRun({
        text: `Numéro de série : `,
        color: C.muted,
        size: 16,
        font: 'Courier New',
      }),
      new TextRun({
        text: asset.serial_number,
        color: C.blue,
        size: 18,
        font: 'Courier New',
        bold: true,
      }),
    ],
  });

  // ── Section 01 — Machine Info ───────────────────────────────────────────────
  const machineInfoSection = [
    sectionHeader('01', 'Informations Machine'),
    infoTable([
      ['Asset ID',        asset.asset_id,                     true],
      ['Numéro de série', asset.serial_number],
      ['Type',            asset.asset_type],
      ['Marque / Modèle', `${asset.brand} ${asset.model}`],
      ['Localisation',    asset.location              || '—'],
    ]),
  ];

  // ── Section 02 — Current Assignment ────────────────────────────────────────
  const currentAssignmentSection = [
    sectionHeader('02', 'Assignation en Cours'),
    currentAssignmentTable([
      ['Assigné à', currentAssignment?.employee?.full_name || asset.assigned_to || '—'],
      ['Fonction',  currentAssignment?.employee?.position  || asset.user_role   || '—'],
      ['Depuis',    currentAssignment?.assigned_date       || '—'],
    ]),
  ];

  // ── Section 03 — Assignment History ────────────────────────────────────────
  const assignmentBodyRows: (string | TextRun)[][] =
    assignments.length === 0
      ? [['Aucune assignation trouvée', '', '', '']]
      : assignments.map((a) => [
          a.employee?.full_name || asset.assigned_to || 'Inconnu',
          a.employee?.position  || asset.user_role   || '—',
          formatAssignmentPeriod(a.assigned_date, a.returned_date),
          statusText(a.status),
        ]);

  const assignmentHistorySection = [
    sectionHeader('03', 'Historique des Assignations'),
    dataTable(['Employé', 'Fonction', 'Période', 'Statut'], assignmentBodyRows),
  ];

  // ── Section 04 — Maintenance History ───────────────────────────────────────
  const maintenanceBodyRows: (string | TextRun)[][] =
    maintenance.length === 0
      ? [['Aucun enregistrement trouvé', '', '', '']]
      : maintenance.map((r) => [
          r.maintenance_date,
          r.maintenance_type,
          r.technician,
          statusText(r.status),
        ]);

  const maintenanceSection = [
    sectionHeader('04', 'Historique de Maintenance'),
    dataTable(['Date', 'Type', 'Technicien', 'Statut'], maintenanceBodyRows),
  ];

  // ── Real footer (section footer) ───────────────────────────────────────────
  const footerChildren: Paragraph[] = [
    new Paragraph({
      border: {
        top: { style: BorderStyle.SINGLE, size: 2, color: C.rule },
      },
      spacing: { before: 60, after: 80 },
      children: [],
    }),
  ];

  if (logoAsset && footerLogoSize) {
    footerChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 60 },
        children: [
          new ImageRun({
            data: logoAsset.bytes,
            transformation: footerLogoSize,
            type: logoAsset.type,
          }),
        ],
      })
    );
  }

  footerChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 0 },
      children: [
        new TextRun({
          text: FIXED_FOOTER_TEXT,
          color: C.muted,
          size: 14,
          font: 'Courier New',
          characterSpacing: 15,
        }),
      ],
    })
  );

  // ── Assemble document ───────────────────────────────────────────────────────
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Courier New', size: 18, color: C.ink },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top:    convertInchesToTwip(0.9),
              bottom: convertInchesToTwip(0.9),
              left:   convertInchesToTwip(0.9),
              right:  convertInchesToTwip(0.9),
            },
          },
        },
        footers: {
          default: new Footer({
            children: footerChildren,
          }),
        },
        children: [
          // Header
          logoParagraph,
          rule(C.rule, 2),
          spacer(120),
          titleBlock,
          subtitleBlock,
          serialBlock,
          spacer(60),
          rule(C.blue, 6),

          // Sections
          ...machineInfoSection,
          spacer(40),
          ...currentAssignmentSection,
          spacer(40),
          ...assignmentHistorySection,
          spacer(40),
          ...maintenanceSection,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fiche-assignement-${asset.serial_number}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}