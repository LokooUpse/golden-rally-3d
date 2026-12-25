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

const IMPORT_STMT_RE = /^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?\s*$/gm;
const SIDE_EFFECT_IMPORT_RE = /^import\s+['"]([^'"]+)['"];?\s*$/gm;

function collect(absPath) {
  const rel = normalizeRel(absPath);
  if (modules.has(rel)) return modules.get(rel).id;
  const id = `__m${nextId++}`;
  const rec = { id, rel, code: '', deps: [] };
  modules.set(rel, rec);

  const raw = fs.readFileSync(absPath, 'utf8');
  const dir = path.dirname(absPath);

  const deps = [];
  raw.replace(IMPORT_STMT_RE, (_, clause, spec) => {
    if (spec.startsWith('.')) deps.push(path.resolve(dir, spec));
    return '';
  });
  raw.replace(SIDE_EFFECT_IMPORT_RE, (_, spec) => {
    if (spec.startsWith('.')) deps.push(path.resolve(dir, spec));
    return '';
  });

  for (const depAbs of deps) {
    collect(depAbs);
  }

  rec.code = transformModule(raw, dir);
  order.push(rec);
  return id;
}

function transformModule(code, dir) {
  const exportedNames = new Set();

  // 1. Rewrite imports
  let out = code.replace(IMPORT_STMT_RE, (full, clause, spec) => {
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
    const depId = modules.get(depRel).id;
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
    // Default import
    return `const ${trimmed} = ${depId}.default ?? ${depId};`;
  });

  out = out.replace(SIDE_EFFECT_IMPORT_RE, (full, spec) => {
    if (!spec.startsWith('.')) return full;
    return `/* side-effect import resolved */`;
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
  out = out.replace(/^export\s+default\s+function\s+(\w+)/gm, (_, name) => {
    exportedNames.add(`default: ${name}`);
    return `function ${name}`;
  });
  out = out.replace(/^export\s+default\s+([^;\n]+);?/gm, (_, expr) => {
    const clean = expr.trim();
    if (/^\w+$/.test(clean)) {
      exportedNames.add(`default: ${clean}`);
      return '';
    }
    exportedNames.add('default: __defaultExport');
    return `const __defaultExport = ${clean};`;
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
  .replace("import '/*__ENTRY_SPEC__*/';", bundleJs);

fs.mkdirSync(path.dirname(outHtmlPath), { recursive: true });
fs.writeFileSync(outHtmlPath, out, 'utf8');
console.log(`Inline-bundled ${order.length} ES modules -> ${outHtmlPath} (${(Buffer.byteLength(out) / 1024).toFixed(1)} KB)`);
