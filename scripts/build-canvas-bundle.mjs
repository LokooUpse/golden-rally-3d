#!/usr/bin/env node
/**
 * Zero-dependency ES Module -> Single Inline <script type="module"> Bundler for Canvas.
 * Avoids `data:` URLs (which strict iframe CSPs can block) by compiling local ES modules
 * into a topologically sorted inline module registry inside one `<script type="module">`.
 */
import fs from 'node:fs';
import path from 'node:path';

const [,, entryRel, templateHtmlPath, outHtmlPath] = process.argv;
if (!entryRel || !templateHtmlPath || !outHtmlPath) {
  console.error('Usage: node build-canvas-bundle.mjs <entryRel> <templateHtml> <outHtml>');
  process.exit(1);
}

const projectRoot = process.cwd();
const modules = new Map(); // rel -> { id, code, deps }
const order = [];
let nextId = 0;

function normalizeRel(absPath) {
  return path.relative(projectRoot, absPath).split(path.sep).join('/');
}

const SIDE_EFFECT_IMPORT_RE = /^import\s+['"]([^'"]+)['"];?(?:\s*\/\/[^\n]*)?\s*$/gm;
const IMPORT_STMT_RE = /^import\s+([^;'"]+?)\s+from\s+['"]([^'"]+)['"];?(?:\s*\/\/[^\n]*)?\s*$/gm;
const visiting = new Set();

function collect(absPath) {
  const rel = normalizeRel(absPath);
  if (visiting.has(rel)) {
    throw new Error(`Circular ES module import detected involving: ${rel}`);
  }
  if (modules.has(rel)) return modules.get(rel).id;
  visiting.add(rel);
  const id = `__m${nextId++}`;
  const rec = { id, rel, code: '', deps: [] };
  modules.set(rel, rec);

  const raw = fs.readFileSync(absPath, 'utf8');
  const dir = path.dirname(absPath);

  const deps = [];
  const strippedSideEffects = raw.replace(SIDE_EFFECT_IMPORT_RE, (_, spec) => {
    if (spec.startsWith('.')) deps.push(path.resolve(dir, spec));
    return '';
  });
  strippedSideEffects.replace(IMPORT_STMT_RE, (_, clause, spec) => {
    if (spec.startsWith('.')) deps.push(path.resolve(dir, spec));
    return '';
  });

  for (const depAbs of deps) {
    collect(depAbs);
  }

  rec.code = transformModule(raw, dir);
  visiting.delete(rel);
  order.push(rec);
  return id;
}

function transformModule(code, dir) {
  const exportedNames = new Set();

  // 1. Rewrite side-effect imports first so IMPORT_STMT_RE cannot swallow across them
  let out = code.replace(SIDE_EFFECT_IMPORT_RE, (full, spec) => {
    if (!spec.startsWith('.')) return full;
    return `/* side-effect import resolved */`;
  });

  out = out.replace(IMPORT_STMT_RE, (full, clause, spec) => {
    if (spec === 'three') {
      return `/* external three */`;
    }
    if (spec.startsWith('three/addons/')) {
      return `/* external addon ${spec} */`;
    }
    if (!spec.startsWith('.')) {
      return full;
    }
    const depRel = normalizeRel(path.resolve(dir, spec));
    const depRec = modules.get(depRel);
    if (!depRec) throw new Error(`Unresolved module import: ${spec} (resolved: ${depRel})`);
    const depId = depRec.id;
    const trimmed = clause.trim();
    if (trimmed.startsWith('* as ')) {
      const alias = trimmed.slice(5).trim();
      return `const ${alias} = ${depId};`;
    }
    if (trimmed.startsWith('{')) {
      // Handle `as` aliases inside destructuring: { a as b } -> { a: b }
      const inner = trimmed.slice(1, -1).replace(/\b(\w+)\s+as\s+(\w+)\b/g, '$1: $2');
      return `const { ${inner} } = ${depId};`;
    }
    const comboMatch = trimmed.match(/^(\w+)\s*,\s*\{([\s\S]*)\}$/);
    if (comboMatch) {
      const defName = comboMatch[1];
      const inner = comboMatch[2].replace(/\b(\w+)\s+as\s+(\w+)\b/g, '$1: $2');
      return `const ${defName} = ${depId}.default ?? ${depId}; const { ${inner} } = ${depId};`;
    }
    // Default import
    return `const ${trimmed} = ${depId}.default ?? ${depId};`;
  });

  // 2. Rewrite exports -> plain declarations + collect exported names
  out = out.replace(/^export\s+async\s+function\s+(\w+)/gm, (_, name) => {
    exportedNames.add(name);
    return `async function ${name}`;
  });
  out = out.replace(/^export\s+function\s+(\w+)/gm, (_, name) => {
    exportedNames.add(name);
    return `function ${name}`;
  });
  out = out.replace(/^export\s+class\s+(\w+)/gm, (_, name) => {
    exportedNames.add(name);
    return `class ${name}`;
  });
  out = out.replace(/^export\s+(const|let|var)\s+(\w+)/gm, (_, kw, name) => {
    exportedNames.add(name);
    return `${kw} ${name}`;
  });
  out = out.replace(/^export\s+\{([^}]+)\};?/gm, (_, list) => {
    list.split(',').map((s) => s.trim()).filter(Boolean).forEach((item) => {
      const m = item.match(/^(\w+)\s+as\s+(\w+)$/);
      if (m) exportedNames.add(`${m[2]}: ${m[1]}`);
      else exportedNames.add(item);
    });
    return '';
  });
  out = out.replace(/^export\s+default\s+class\s+(\w+)/gm, (_, name) => {
    exportedNames.add(`default: ${name}`);
    return `class ${name}`;
  });
  out = out.replace(/^export\s+default\s+(async\s+)?function\s+(\w+)/gm, (_, asyncKw, name) => {
    exportedNames.add(`default: ${name}`);
    return `${asyncKw || ''}function ${name}`;
  });
  out = out.replace(/^export\s+default\s+([^;\n]+);?/gm, (_, expr) => {
    const clean = expr.replace(/\/\/[^\n]*$/, '').trim();
    if (/^\w+$/.test(clean)) {
      exportedNames.add(`default: ${clean}`);
      return '';
    }
    exportedNames.add('default: __defaultExport');
    const needsSemi = !/[{(\[]$/.test(clean);
    return `const __defaultExport = ${clean}${needsSemi ? ';' : ''}`;
  });

  const exportObj = Array.from(exportedNames).join(', ');
  return `${out}\nreturn { ${exportObj} };`;
}

const entryAbs = path.resolve(projectRoot, entryRel);
collect(entryAbs);

const bundleLines = [
  `import * as THREE from 'three';`,
  `import { OrbitControls } from 'three/addons/controls/OrbitControls.js';`,
  `import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';`,
  `import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';`,
  `import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';`,
  `import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';`,
  '',
];

for (const rec of order) {
  bundleLines.push(`// === ${rec.rel} ===`);
  bundleLines.push(`const ${rec.id} = (() => {\n${rec.code}\n})();\n`);
}

const bundleJs = bundleLines.join('\n');

const importsMap = {
  imports: {
    'three': 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
    'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/',
  },
};

const template = fs.readFileSync(templateHtmlPath, 'utf8');
const out = template
  .replace('/*__IMPORTMAP_JSON__*/', JSON.stringify(importsMap, null, 2))
  .replace("import '/*__ENTRY_SPEC__*/';", () => bundleJs);

fs.mkdirSync(path.dirname(outHtmlPath), { recursive: true });
fs.writeFileSync(outHtmlPath, out, 'utf8');
console.log(`Inline-bundled ${order.length} ES modules -> ${outHtmlPath} (${(Buffer.byteLength(out) / 1024).toFixed(1)} KB)`);
