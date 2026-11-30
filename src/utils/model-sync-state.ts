/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 * For full license text, see the LICENSE file in the repo root
 */

import * as vscode from 'vscode';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const METADATA_DIR = 'metadata';
/** workspaceState key prefix: stores a hash of the model files as last synced (pulled or deployed) with the org. */
const STATE_KEY_PREFIX = 'openModelFromLaunch.pulledHash.';

function stateKey(apiName: string): string {
  return `${STATE_KEY_PREFIX}${apiName}`;
}

/**
 * Hashes the model's JSON files (including base/ partitions). The metadata/ folder is excluded:
 * it holds org info and UI state such as ERD positions, which aren't model content.
 */
export function hashModelFolder(modelFolderPath: string): string {
  const hash = crypto.createHash('sha256');
  const walk = (dir: string): void => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!(dir === modelFolderPath && entry.name === METADATA_DIR)) {
          walk(fullPath);
        }
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        hash.update(path.relative(modelFolderPath, fullPath)).update('\0');
        hash.update(fs.readFileSync(fullPath)).update('\0');
      }
    }
  };
  walk(modelFolderPath);
  return hash.digest('hex');
}

/** Records that the model files, as hashed, match the org (after a pull or a successful deploy). */
export async function recordSyncedHash(context: vscode.ExtensionContext, apiName: string, hash: string): Promise<void> {
  await context.workspaceState.update(stateKey(apiName), hash);
}

/**
 * True if the local model files differ from what was last synced with the org. With no recorded
 * sync (e.g. the folder was created some other way) we can't tell, so treat it as changed to be safe.
 */
export function hasLocalChanges(context: vscode.ExtensionContext, apiName: string, modelFolderPath: string): boolean {
  return context.workspaceState.get<string>(stateKey(apiName)) !== hashModelFolder(modelFolderPath);
}
