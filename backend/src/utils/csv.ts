export type Cell = string | number | boolean | null | undefined;

// A leading = + - @ (or tab/CR) gets a ' in front so spreadsheets read the cell
// as text instead of a formula. Plain negative numbers are left alone.
const csvCell = (value: Cell) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text) && !/^-\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// The BOM makes Excel read the file as UTF-8.
export const toCsv = (rows: Cell[][]) => `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
