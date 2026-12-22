// Build the printable sheet from plain text so resume content stays local.
export function printSheet(title, sections) {
  document.querySelector('.print-sheet')?.remove();
  const sheet = document.createElement('article');
  sheet.className = 'print-sheet';
  function append(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    sheet.appendChild(element);
  }
  append('h1', title);
  for (const [heading, items] of sections) {
    append('h2', heading);
    items.forEach(([question, outline], index) => {
      append('h3', `${index + 1}. ${question}`);
      if (outline) append('p', outline);
    });
  }
  document.body.appendChild(sheet);
  window.addEventListener('afterprint', () => sheet.remove(), { once: true });
  window.print();
}
