export interface FieldImportRow {
  fieldId: string;
  crop: string;
  plantedOn: string;
  areaHectares: number;
  latitude: number;
  longitude: number;
}

export interface RowIssue {
  row: number;
  fieldId: string | null;
  errors: string[];
}

export interface ImportReport {
  totalRows: number;
  accepted: FieldImportRow[];
  rejected: RowIssue[];
}

const requiredColumns = ["fieldId", "crop", "plantedOn", "areaHectares", "latitude", "longitude"];

export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error("CSV contains an unterminated quoted field");
  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  return rows;
}

export function validateFieldImport(csv: string): ImportReport {
  const rows = parseCsv(csv);
  if (rows.length === 0) throw new Error("CSV must include a header row");
  const headers = rows[0].map((header) => header.trim());
  if (new Set(headers).size !== headers.length) throw new Error("CSV contains duplicate column names");
  const missing = requiredColumns.filter((column) => !headers.includes(column));
  if (missing.length > 0) throw new Error(`CSV is missing required columns: ${missing.join(", ")}`);
  const indexes = new Map(headers.map((header, index) => [header, index]));
  const accepted: FieldImportRow[] = [];
  const rejected: RowIssue[] = [];
  const seenIds = new Set<string>();

  rows.slice(1).forEach((cells, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const get = (column: string): string => (cells[indexes.get(column) ?? -1] ?? "").trim();
    const fieldId = get("fieldId");
    const errors: string[] = [];
    const crop = get("crop");
    const plantedOn = get("plantedOn");
    const areaHectares = parseFinite(get("areaHectares"));
    const latitude = parseFinite(get("latitude"));
    const longitude = parseFinite(get("longitude"));
    if (!fieldId) errors.push("fieldId is required");
    else if (seenIds.has(fieldId)) errors.push("fieldId is duplicated in this import");
    if (!crop) errors.push("crop is required");
    if (!isCalendarDate(plantedOn)) errors.push("plantedOn must be a real date in YYYY-MM-DD format");
    if (areaHectares === null || areaHectares <= 0 || areaHectares > 1_000_000) {
      errors.push("areaHectares must be a number greater than 0 and at most 1000000");
    }
    if (latitude === null || latitude < -90 || latitude > 90) errors.push("latitude must be between -90 and 90");
    if (longitude === null || longitude < -180 || longitude > 180) errors.push("longitude must be between -180 and 180");

    if (errors.length > 0) {
      rejected.push({ row: rowNumber, fieldId: fieldId || null, errors });
      return;
    }
    seenIds.add(fieldId);
    accepted.push({
      fieldId,
      crop,
      plantedOn,
      areaHectares: areaHectares as number,
      latitude: latitude as number,
      longitude: longitude as number,
    });
  });
  return { totalRows: rows.length - 1, accepted, rejected };
}

function parseFinite(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}
