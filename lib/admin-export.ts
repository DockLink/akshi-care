import type { AdminPatient } from "../app/admin/admin-data";

const hospitals = [
  "Durdans Hospital",
  "Golden Key",
  "Nine Wells",
  "Asiri Kandy",
  "Venus Hospital Avissawella",
  "Hospital not configured",
];

function localDateIso(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatAdminDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function formatAdminTime(value: string) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatLensPower(value: string | null) {
  return value ? `${value} D` : "Not recorded";
}

export type AdminExportFormat = "excel" | "pdf";
export type AdminExportSource = "dashboard" | "patients";

export type AdminExportFilters = {
  query: string;
  hospital: string;
  dateRange: string;
};

export type AdminExportRequest = {
  source: AdminExportSource;
  patients: AdminPatient[];
  filters: AdminExportFilters;
};

const PATIENT_HEADERS = [
  "Name",
  "NIC",
  "Contact",
  "Hospital",
  "Status",
  "Eye",
  "Lens power",
  "Surgery date",
  "Surgery time",
  "Consent",
  "Created",
] as const;

const DATE_RANGE_LABELS: Record<string, string> = {
  "7": "Last 7 days",
  "30": "Last 30 days",
};

function xmlEscape(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pdfEscape(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function text(value: string | null | undefined, fallback = "Not recorded") {
  const trimmed = value?.trim() ?? "";
  return trimmed || fallback;
}

function createdDate(value: string) {
  return value ? formatAdminDate(value.slice(0, 10)) : "Not recorded";
}

function filterSummary(filters: AdminExportFilters) {
  return {
    nic: filters.query.trim() || "All NIC numbers",
    hospital: filters.hospital || "All hospitals",
    dateRange: DATE_RANGE_LABELS[filters.dateRange] ?? "All dates",
  };
}

function sourceTitle(source: AdminExportSource) {
  return source === "dashboard" ? "Dashboard export" : "Patient directory export";
}

function fileStem(source: AdminExportSource) {
  const date = localDateIso(new Date());
  return source === "dashboard" ? `akshi-care-dashboard-${date}` : `akshi-care-patients-${date}`;
}

function patientRow(patient: AdminPatient) {
  return [
    patient.name,
    patient.nic,
    text(patient.phone),
    patient.hospital ?? "Hospital not configured",
    patient.status,
    patient.eye ? `${patient.eye[0]}${patient.eye.slice(1).toLowerCase()}` : "Not recorded",
    formatLensPower(patient.lensPower),
    patient.surgeryDate ? formatAdminDate(patient.surgeryDate) : "Not recorded",
    patient.surgeryTime ? formatAdminTime(patient.surgeryTime) : "Not recorded",
    patient.consentReceived ? "Consent received" : "Consent pending",
    createdDate(patient.createdAt),
  ];
}

function dashboardCounts(patients: AdminPatient[]) {
  const hospitalCounts = hospitals.map((hospital) => ({
    hospital,
    count: patients.filter((patient) =>
      hospital === "Hospital not configured" ? !patient.hospital : patient.hospital === hospital,
    ).length,
  }));

  return {
    total: patients.length,
    awaiting: patients.filter((patient) => patient.status === "Awaiting approval").length,
    pending: patients.filter((patient) => patient.status === "Consent pending").length,
    approved: patients.filter((patient) => patient.status === "Approved").length,
    hospitalCounts,
  };
}

function columnLetter(index: number) {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
}

function inlineCell(row: number, column: number, value: string) {
  return `<c r="${columnLetter(column)}${row}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

function sheetXml(rows: string[][], columnWidths: number[], freezeRows = 1) {
  const cols = columnWidths
    .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
    .join("");
  const sheetData = rows
    .map((row, rowIndex) => {
      const cells = row.map((value, columnIndex) => inlineCell(rowIndex + 1, columnIndex, value)).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  const freeze = freezeRows > 0
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRows}" topLeftCell="A${freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${freeze}
  <cols>${cols}</cols>
  <sheetData>${sheetData}</sheetData>
</worksheet>`;
}

function workbookXml(sheetNames: string[]) {
  const sheets = sheetNames
    .map((name, index) => `<sheet name="${xmlEscape(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheets}</sheets>
</workbook>`;
}

function workbookRelsXml(sheetCount: number) {
  const sheets = Array.from({ length: sheetCount }, (_, index) =>
    `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
  ).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets}</Relationships>`;
}

function contentTypesXml(sheetCount: number) {
  const sheets = Array.from({ length: sheetCount }, (_, index) =>
    `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
  ).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheets}
</Types>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array) {
  let value = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    value = CRC_TABLE[(value ^ bytes[index]) & 0xff] ^ (value >>> 8);
  }
  return (value ^ 0xffffffff) >>> 0;
}

function concatBytes(parts: Uint8Array[]) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });
  return output;
}

function u16(value: number) {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff);
}

function u32(value: number) {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
}

function zipStore(files: { name: string; data: Uint8Array }[]) {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  files.forEach((file) => {
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(file.data);
    const local = concatBytes([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(file.data.length),
      u32(file.data.length),
      u16(nameBytes.length),
      u16(0),
      nameBytes,
      file.data,
    ]);
    const central = concatBytes([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(file.data.length),
      u32(file.data.length),
      u16(nameBytes.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      nameBytes,
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  });

  const localBytes = concatBytes(locals);
  const centralBytes = concatBytes(centrals);
  const end = concatBytes([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralBytes.length),
    u32(localBytes.length),
    u16(0),
  ]);
  return concatBytes([localBytes, centralBytes, end]);
}

function patientSheetRows(patients: AdminPatient[]) {
  const rows: string[][] = [Array.from(PATIENT_HEADERS)];
  if (patients.length === 0) {
    rows.push(["No patients found.", "", "", "", "", "", "", "", "", "", ""]);
    return rows;
  }
  patients.forEach((patient) => rows.push(patientRow(patient)));
  return rows;
}

function summarySheetRows(request: AdminExportRequest) {
  const filters = filterSummary(request.filters);
  const counts = dashboardCounts(request.patients);
  const rows = [
    ["AKSHI CARE", sourceTitle(request.source)],
    ["Exported", formatAdminDate(localDateIso(new Date()))],
    ["NIC search", filters.nic],
    ["Hospital", filters.hospital],
    ["Date range", filters.dateRange],
    ["", ""],
    ["Metric", "Count"],
    ["Total patients", String(counts.total)],
    ["Awaiting approval", String(counts.awaiting)],
    ["Consent pending", String(counts.pending)],
    ["Approved", String(counts.approved)],
    ["", ""],
    ["Hospital", "Patients"],
    ...counts.hospitalCounts.map((item) => [item.hospital, String(item.count)]),
  ];
  return rows;
}

export function buildExcelFile(request: AdminExportRequest) {
  const encoder = new TextEncoder();
  const sheets =
    request.source === "dashboard"
      ? [
          { name: "Summary", rows: summarySheetRows(request), widths: [28, 36], freezeRows: 0 },
          { name: "Patients", rows: patientSheetRows(request.patients), widths: [22, 16, 16, 22, 18, 12, 12, 16, 14, 18, 14], freezeRows: 1 },
        ]
      : [
          {
            name: "Patients",
            rows: [
              ["AKSHI CARE", sourceTitle(request.source), "", "", "", "", "", "", "", "", ""],
              ["NIC search", filterSummary(request.filters).nic, "", "", "", "", "", "", "", "", ""],
              ["Hospital", filterSummary(request.filters).hospital, "", "", "", "", "", "", "", "", ""],
              ["Date range", filterSummary(request.filters).dateRange, "", "", "", "", "", "", "", "", ""],
              ["Exported", formatAdminDate(localDateIso(new Date())), "", "", "", "", "", "", "", "", ""],
              ["", "", "", "", "", "", "", "", "", "", ""],
              ...patientSheetRows(request.patients),
            ],
            widths: [22, 16, 16, 22, 18, 12, 12, 16, 14, 18, 14],
            freezeRows: 7,
          },
        ];

  const files = [
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml(sheets.length)) },
    {
      name: "_rels/.rels",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    },
    { name: "xl/workbook.xml", data: encoder.encode(workbookXml(sheets.map((sheet) => sheet.name))) },
    { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(workbookRelsXml(sheets.length)) },
    ...sheets.map((sheet, index) => ({
      name: `xl/worksheets/sheet${index + 1}.xml`,
      data: encoder.encode(sheetXml(sheet.rows, sheet.widths, sheet.freezeRows)),
    })),
  ];

  return zipStore(files);
}

type PdfPage = { commands: string[] };

function wrapText(value: string, maxChars: number) {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  words.forEach((word) => {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
      return;
    }
    if (current) lines.push(current);
    if (word.length <= maxChars) {
      current = word;
      return;
    }
    for (let index = 0; index < word.length; index += maxChars) {
      const chunk = word.slice(index, index + maxChars);
      if (index + maxChars < word.length) lines.push(chunk);
      else current = chunk;
    }
  });
  if (current) lines.push(current);
  return lines;
}

function drawText(page: PdfPage, textValue: string, x: number, y: number, size: number, bold = false) {
  page.commands.push("BT");
  page.commands.push(`/${bold ? "F2" : "F1"} ${size} Tf`);
  page.commands.push(`${x.toFixed(2)} ${y.toFixed(2)} Td`);
  page.commands.push(`(${pdfEscape(textValue)}) Tj`);
  page.commands.push("ET");
}

function drawRect(page: PdfPage, x: number, y: number, width: number, height: number, fill: string) {
  page.commands.push(`${fill} rg`);
  page.commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`);
  page.commands.push("0 0 0 rg");
}

export function buildPdfFile(request: AdminExportRequest) {
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const margin = 28;
  const filters = filterSummary(request.filters);
  const pages: PdfPage[] = [{ commands: [] }];
  let page = pages[0];
  let y = pageHeight - margin;

  const newPage = () => {
    page = { commands: [] };
    pages.push(page);
    y = pageHeight - margin;
    drawText(page, `AKSHI CARE  |  ${sourceTitle(request.source)}`, margin, y, 11, true);
    y -= 18;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 16) newPage();
  };

  drawText(page, "AKSHI CARE", margin, y, 16, true);
  y -= 18;
  drawText(page, sourceTitle(request.source), margin, y, 12, true);
  y -= 16;
  drawText(page, `Exported ${formatAdminDate(localDateIso(new Date()))}`, margin, y, 9);
  y -= 14;
  drawText(page, `NIC search: ${filters.nic}    Hospital: ${filters.hospital}    Date range: ${filters.dateRange}`, margin, y, 9);
  y -= 18;

  if (request.source === "dashboard") {
    const counts = dashboardCounts(request.patients);
    drawText(page, "Summary", margin, y, 11, true);
    y -= 14;
    drawText(
      page,
      `Total patients: ${counts.total}    Awaiting approval: ${counts.awaiting}    Consent pending: ${counts.pending}    Approved: ${counts.approved}`,
      margin,
      y,
      9,
    );
    y -= 16;
    drawText(page, "Patients by hospital", margin, y, 11, true);
    y -= 14;
    counts.hospitalCounts.forEach((item) => {
      drawText(page, `${item.hospital}: ${item.count}`, margin, y, 9);
      y -= 12;
    });
    y -= 8;
  }

  const columns = [
    { title: "Name", width: 108, chars: 18 },
    { title: "NIC", width: 78, chars: 13 },
    { title: "Contact", width: 72, chars: 12 },
    { title: "Hospital", width: 92, chars: 16 },
    { title: "Status", width: 78, chars: 14 },
    { title: "Eye", width: 42, chars: 8 },
    { title: "Lens", width: 52, chars: 10 },
    { title: "Surgery date", width: 70, chars: 12 },
    { title: "Surgery time", width: 62, chars: 10 },
    { title: "Consent", width: 78, chars: 14 },
    { title: "Created", width: 62, chars: 12 },
  ];
  const tableWidth = columns.reduce((sum, column) => sum + column.width, 0);
  const headerHeight = 16;

  const drawHeader = () => {
    ensureSpace(headerHeight + 8);
    drawRect(page, margin, y - headerHeight + 4, tableWidth, headerHeight, "0.93 0.96 0.98");
    let x = margin + 3;
    columns.forEach((column) => {
      drawText(page, column.title, x, y - 8, 7, true);
      x += column.width;
    });
    y -= headerHeight;
  };

  drawText(page, "Patients", margin, y, 11, true);
  y -= 16;
  drawHeader();

  const rows = request.patients.length === 0
    ? [["No patients found.", "", "", "", "", "", "", "", "", "", ""]]
    : request.patients.map(patientRow);

  rows.forEach((row, rowIndex) => {
    const wrapped = row.map((value, index) => wrapText(value, columns[index].chars));
    const lineCount = Math.max(...wrapped.map((lines) => lines.length));
    const rowHeight = Math.max(16, lineCount * 9 + 6);
    if (y - rowHeight < margin + 16) {
      newPage();
      drawHeader();
    }
    if (rowIndex % 2 === 1) {
      drawRect(page, margin, y - rowHeight + 4, tableWidth, rowHeight, "0.97 0.98 0.99");
    }
    let x = margin + 3;
    wrapped.forEach((lines, index) => {
      lines.forEach((line, lineIndex) => {
        drawText(page, line, x, y - 8 - lineIndex * 9, 7);
      });
      x += columns[index].width;
    });
    y -= rowHeight;
  });

  pages.forEach((item, index) => {
    drawText(item, `Page ${index + 1} of ${pages.length}`, pageWidth - margin - 70, 16, 8);
  });

  return encodePdf(pages, pageWidth, pageHeight);
}

function encodePdf(pages: PdfPage[], pageWidth: number, pageHeight: number) {
  const encoder = new TextEncoder();
  const objects: string[] = [];
  const pageIds: number[] = [];

  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push("");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  pages.forEach((page) => {
    const stream = page.commands.join("\n");
    const contentId = objects.length + 1;
    objects.push(`<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`);
    const pageId = objects.length + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`,
    );
    pageIds.push(pageId);
  });

  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  offsets.slice(1).forEach((offset) => {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return encoder.encode(pdf);
}

function downloadBytes(bytes: Uint8Array, filename: string, type: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportAdminData(format: AdminExportFormat, request: AdminExportRequest) {
  const stem = fileStem(request.source);
  if (format === "excel") {
    downloadBytes(
      buildExcelFile(request),
      `${stem}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    return;
  }
  downloadBytes(buildPdfFile(request), `${stem}.pdf`, "application/pdf");
}
