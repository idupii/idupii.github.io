#!/usr/bin/env node
/**
 * 本地电子书索引生成脚本（可选）
 *
 * 用法：
 *   node generate-index.js                 使用 config.js 中的 rootDir
 *   node generate-index.js ./mybooks out.json
 *
 * 生成的 books.json 会作为页面的回退索引，也适合私有仓库使用。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const cwd = process.cwd();
const configFile = path.join(cwd, 'config.js');

function readString(key, fallback) {
  if (!fs.existsSync(configFile)) return fallback;
  const text = fs.readFileSync(configFile, 'utf8');
  const m = text.match(new RegExp(key + '\\s*:\\s*["\']([^"\']*)["\']'));
  return m ? m[1] : fallback;
}

function readArray(key, fallback) {
  if (!fs.existsSync(configFile)) return fallback;
  const text = fs.readFileSync(configFile, 'utf8');
  const m = text.match(new RegExp(key + '\\s*:\\s*\\[([^\\]]*)\\]'));
  if (!m) return fallback;
  const items = m[1].split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  return items.length ? items : fallback;
}

const bookDir = process.argv[2] || readString('rootDir', 'books');
const output = process.argv[3] || 'books.json';
const extensions = readArray('extensions', ['pdf', 'epub', 'mobi', 'azw3', 'txt', 'djvu', 'cbz']);
const allowed = new Set(extensions.map(e => '.' + e.toLowerCase().replace(/^\./, '')));

const target = path.resolve(cwd, bookDir || '.');
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
  console.error('目录不存在：' + target);
  process.exit(1);
}

function walk(dir) {
  let result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result = result.concat(walk(full));
    } else if (entry.isFile() && allowed.has(path.extname(entry.name).toLowerCase())) {
      const rel = path.relative(cwd, full).split(path.sep).join('/');
      result.push({ path: rel, name: entry.name, size: fs.statSync(full).size });
    }
  }
  return result;
}

const books = walk(target).sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));
const payload = {
  generatedAt: new Date().toISOString().slice(0, 10),
  books
};

const outPath = path.resolve(cwd, output);
fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
console.log('已生成 ' + outPath + '，共 ' + books.length + ' 本电子书。');
