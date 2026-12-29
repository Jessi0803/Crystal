export function replaceInitialPageContent(template: string, content: string) {
  return template.replace(
    /<div id="root">(?:\s*<!-- initial-page-content -->[\s\S]*?<!-- \/initial-page-content -->\s*)?<\/div>/,
    () => `<div id="root">${content}</div>`
  );
}
