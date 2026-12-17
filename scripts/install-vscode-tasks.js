#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatePath = path.resolve(__dirname, '../templates/vscode/tasks.json');
const targetDir = path.resolve(process.cwd(), '.vscode');
const targetPath = path.join(targetDir, 'tasks.json');

fs.mkdirSync(targetDir, { recursive: true });

if (!fs.existsSync(targetPath)) {
  fs.copyFileSync(templatePath, targetPath);
  console.log('[node-ahk-dll] Installed .vscode/tasks.json');
  process.exit(0);
}

const template = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
const target = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
const targetLabels = new Set((target.tasks ?? []).map((task) => task.label));
const tasksToAdd = (template.tasks ?? []).filter((task) => !targetLabels.has(task.label));

if (tasksToAdd.length === 0) {
  console.log('[node-ahk-dll] VS Code tasks already installed.');
  process.exit(0);
}

target.tasks = [...(target.tasks ?? []), ...tasksToAdd];
fs.writeFileSync(targetPath, `${JSON.stringify(target, null, 2)}\n`);
console.log(`[node-ahk-dll] Added ${tasksToAdd.length} VS Code task(s).`);
