import * as ts from 'https://esm.sh/typescript@5.9.3?bundle';
const base = new URL('./', import.meta.url);
async function source(path) {
  const response = await fetch(new URL(path, base));
  if (!response.ok) throw new Error('Nelze načíst ' + path + ': ' + response.status);
  return response.text();
}
function transpile(code, fileName) {
  return ts.transpileModule(code, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove
    },
    fileName
  }).outputText;
}
try {
  const worldSource = await source('src/world.ts');
  const worldUrl = URL.createObjectURL(new Blob([transpile(worldSource, 'world.ts')], {type:'text/javascript'}));
  let mainSource = await source('src/main.ts');
  mainSource = mainSource.replace("from './world'", "from '" + worldUrl + "'");
  mainSource = mainSource.replace("import './style.css';", '');
  const mainUrl = URL.createObjectURL(new Blob([transpile(mainSource, 'main.ts')], {type:'text/javascript'}));
  await import(mainUrl);
} catch (error) {
  console.error(error);
  const loading = document.querySelector('#loading');
  if (loading) {
    loading.textContent = 'Chyba při načítání: ' + (error?.message || error);
    loading.classList.add('error');
    loading.style.pointerEvents = 'auto';
  }
}
