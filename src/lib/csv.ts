export function encodeCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
    return rows.map(row => row.map(value => {
        let text = String(value ?? '');
        // Preserve numeric amounts and force formula-like text into a literal cell.
        if (typeof value === 'string' && (/^[\t\r\n]/u.test(text) || /^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(text))) {
            text = "'" + text;
        }
        return '"' + text.replaceAll('"', '""') + '"';
    }).join(',')).join('\r\n');
}
