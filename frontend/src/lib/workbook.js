// ASCII and the standard PDF Courier font keep practice exports self-contained.
function plain(value) {
  return String(value)
    .replaceAll('₹', 'Rs. ')
    .replace(/[–—−]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replaceAll('×', ' x ')
    .replaceAll('…', '...')
    .replaceAll('°', ' degrees')
    .replaceAll('π', 'pi')
    .replaceAll('·', ' | ')
    .replace(/[^\x20-\x7E]/g, ' ');
}
export function makeWorkbook(title, rows) {
  const streams = [];
  let y = 0;
  function line(value, bold = false) {
    const escaped = plain(value).replace(/[\\()]/g, '\\$&');
    streams[streams.length - 1] +=
      'BT /' + (bold ? 'B' : 'R') + ' 10 Tf 46 ' + y + ' Td (' + escaped + ') Tj ET\n';
    y -= 15;
  }
  function page(label) {
    streams.push('');
    y = 790;
    line('REHEARSE LIFT    /    ' + title + '    /    ' + streams.length, true);
    line(label + '    -    Original practice material');
    y -= 16;
  }
  function wrap(text) {
    const lines = [];
    for (const word of plain(text).split(/\s+/)) {
      if (!lines.length || lines.at(-1).length + word.length >= 82) lines.push(word);
      else lines[lines.length - 1] += ' ' + word;
    }
    return lines;
  }
  for (const answers of [false, true]) {
    const label = answers ? 'Answer key and solution outlines' : 'Questions';
    page(label);
    rows.forEach(([question, answer, choices], i) => {
      const lines = wrap(i + 1 + '. ' + (answers ? answer : question));
      if (!answers && choices)
        choices.forEach((c, j) => lines.push(...wrap('   ' + 'ABCD'[j] + '. ' + c)));
      if (y - lines.length * 15 < 42) page(label);
      lines.forEach((l, j) => line(l, j === 0));
      y -= 12;
    });
  }
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count ' +
      streams.length +
      ' /Kids [' +
      streams.map((_, i) => 5 + 2 * i + ' 0 R').join(' ') +
      '] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
  ];
  streams.forEach((stream, i) =>
    objects.push(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ' +
        (6 + 2 * i) +
        ' 0 R >>',
      '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream',
    ),
  );
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
  });
  return (
    pdf +
    xref +
    'trailer\n<< /Size ' +
    (objects.length + 1) +
    ' /Root 1 0 R >>\nstartxref\n' +
    pdf.length +
    '\n%%EOF\n'
  );
}
export function downloadWorkbook(title, rows) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([makeWorkbook(title, rows)], { type: 'application/pdf' }));
  a.download = title.replace(/[^a-z0-9]+/gi, '-') + '.pdf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
