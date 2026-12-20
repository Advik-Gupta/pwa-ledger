export function toCSV(rows: (string | number)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}

export function csvBlob(rows: (string | number)[][]): Blob {
  return new Blob([toCSV(rows)], { type: "text/csv" });
}
