/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 * For full license text, see the LICENSE file in the repo root
 */

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import {
  showOrgInfoCommand,
  listModelsCommand,
  exportToFolderCommand,
  updateModelCommand,
  visualizeCompareERDCommand,
  visualizeModelHistoryCommand,
  visualizeLocalERDV2Command,
  // TODO: Re-enable grouped ERD commands when grouping feature is ready
  // visualizeGroupedERDCommand,
  // visualizeListGroupedERDCommand,
  testModelCommand,
  autoGenerateGroupsCommand,
  duplicateModelCommand,
  cloneRemoteModelCommand,
  extendRemoteModelCommand,
  validateModelCommand,
  addDataObjectsCommand,
  createModelCommand,
  openModelFromLaunchContext
} from './commands';
import { clearPositionCacheCommand, showPositionCacheStatsCommand } from './commands/clear-position-cache';
import {
  CustomSQLCodeLensProvider,
  editCustomSQLCommand,
  registerCustomSQLSaveHandler,
  registerCustomSQLCleanup,
} from './providers/custom-sql-codelens';
import {
  FieldVisibilityCodeLensProvider,
  toggleFieldVisibilityCommand,
  registerFieldVisibilityListeners,
} from './providers/field-visibility';
import {
  initTelemetry,
  sendActivationEvent,
  sendDeactivationEvent,
  sendCommandEvent,
  sendException,
  disposeTelemetry,
} from './telemetry';

export async function activate(context: vscode.ExtensionContext) {
  const activationStart = performance.now();
  console.log('Salesforce Semantic Layer extension is now active!');

  const currentVersion: string = context.extension.packageJSON.version ?? '0.0.0';
  const welcomeKey = `semanticLayer.welcomed_${currentVersion}`;

  if (!context.globalState.get<boolean>(welcomeKey)) {
    context.globalState.update(welcomeKey, true);
    // vsce packages the README as lowercase `readme.md`; check both so this works on
    // case-sensitive filesystems (Linux) as well as in local dev (README.md).
    const readmePath = ['readme.md', 'README.md']
      .map((name) => path.join(context.extensionPath, name))
      .find((p) => fs.existsSync(p));
    if (readmePath) {
      const readmeUri = vscode.Uri.file(readmePath);
      vscode.commands.executeCommand('markdown.showPreview', readmeUri).then(undefined, () => {
        vscode.commands.executeCommand('vscode.open', readmeUri);
      });
    }
  }

  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (workspaceRoot) {
    const semanticModelsFolder = path.join(workspaceRoot, 'Semantic Models');
    if (!fs.existsSync(semanticModelsFolder)) {
      fs.mkdirSync(semanticModelsFolder, { recursive: true });
    }
  }

  await initTelemetry(context);
  sendActivationEvent(activationStart);

  function trackedCommand(
    commandId: string,
    handler: (...args: unknown[]) => Promise<void>
  ): vscode.Disposable {
    return vscode.commands.registerCommand(commandId, async (...args: unknown[]) => {
      sendCommandEvent(commandId);
      try {
        await handler(...args);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Unknown error';
        sendException(commandId, msg);
        throw e;
      }
    });
  }

  const showOrgInfoDisposable = trackedCommand(
    'semanticLayer.showOrgInfo',
    async () => { await showOrgInfoCommand(context); }
  );

  const listModelsDisposable = trackedCommand(
    'semanticLayer.listModels',
    async () => { await listModelsCommand(context); }
  );

  const exportToFolderDisposable = trackedCommand(
    'semanticLayer.exportToFolder',
    async (...args: unknown[]) => { await exportToFolderCommand(args[0] as vscode.Uri); }
  );

  const updateModelDisposable = trackedCommand(
    'semanticLayer.updateModel',
    async (...args: unknown[]) => { await updateModelCommand(context, args[0] as vscode.Uri); }
  );

  const visualizeCompareERDDisposable = trackedCommand(
    'semanticLayer.visualizeCompareERD',
    async (...args: unknown[]) => { await visualizeCompareERDCommand(context, args[0] as vscode.Uri); }
  );

  const visualizeModelHistoryDisposable = trackedCommand(
    'semanticLayer.viewModelHistory',
    async (...args: unknown[]) => { await visualizeModelHistoryCommand(context, args[0] as vscode.Uri); }
  );

  const visualizeLocalERDV2Disposable = trackedCommand(
    'semanticLayer.visualizeLocalERDV2',
    async (...args: unknown[]) => { await visualizeLocalERDV2Command(context, args[0] as vscode.Uri); }
  );

  const testModelDisposable = trackedCommand(
    'semanticLayer.testModel',
    async (...args: unknown[]) => { await testModelCommand(context, args[0] as vscode.Uri); }
  );

  const clearPositionCacheDisposable = trackedCommand(
    'semanticLayer.clearPositionCache',
    async () => { await clearPositionCacheCommand(); }
  );

  const showPositionCacheStatsDisposable = trackedCommand(
    'semanticLayer.showPositionCacheStats',
    async () => { await showPositionCacheStatsCommand(); }
  );

  const autoGenerateGroupsDisposable = trackedCommand(
    'semanticLayer.autoGenerateGroups',
    async (...args: unknown[]) => { await autoGenerateGroupsCommand(args[0] as vscode.Uri); }
  );

  const duplicateModelDisposable = trackedCommand(
    'semanticLayer.duplicateModel',
    async (...args: unknown[]) => { await duplicateModelCommand(args[0] as vscode.Uri); }
  );

  const cloneRemoteModelDisposable = trackedCommand(
    'semanticLayer.cloneRemoteModel',
    async (...args: unknown[]) => { await cloneRemoteModelCommand(args[0] as vscode.Uri); }
  );

  const extendRemoteModelDisposable = trackedCommand(
    'semanticLayer.extendRemoteModel',
    async (...args: unknown[]) => { await extendRemoteModelCommand(args[0] as vscode.Uri); }
  );

  const validateModelDisposable = trackedCommand(
    'semanticLayer.validateModel',
    async (...args: unknown[]) => { await validateModelCommand(args[0] as vscode.Uri); }
  );

  const addDataObjectsDisposable = trackedCommand(
    'semanticLayer.addDataObjects',
    async (...args: unknown[]) => { await addDataObjectsCommand(context, args[0] as vscode.Uri); }
  );

  const createModelDisposable = trackedCommand(
    'semanticLayer.createModel',
    async (...args: unknown[]) => { await createModelCommand(context, args[0] as vscode.Uri); }
  );

  const editCustomSQLDisposable = trackedCommand(
    'semanticLayer.editCustomSQL',
    async (...args: unknown[]) => {
      await editCustomSQLCommand(args[0] as vscode.Uri, args[1] as string, args[2] as string);
    }
  );

  const codeLensProvider = vscode.languages.registerCodeLensProvider(
    { pattern: '**/logicalViews.json' },
    new CustomSQLCodeLensProvider()
  );

  const fieldVisibilityCodeLens = vscode.languages.registerCodeLensProvider(
    { pattern: '**/Semantic Models/**/*.json' },
    new FieldVisibilityCodeLensProvider()
  );

  const toggleFieldVisibilityDisposable = trackedCommand(
    'semanticLayer.toggleFieldVisibility',
    async (...args: unknown[]) => { await toggleFieldVisibilityCommand(args[0] as vscode.Uri | undefined); }
  );

  const fieldVisibilityListeners = registerFieldVisibilityListeners();

  const sqlSaveHandler = registerCustomSQLSaveHandler();
  const sqlCleanup = registerCustomSQLCleanup();

  // TODO: Re-enable grouped ERD commands when grouping feature is ready
  // const visualizeGroupedERDDisposable = vscode.commands.registerCommand(
  //   'semanticLayer.visualizeGroupedERD',
  //   async (uri: vscode.Uri) => {
  //     await visualizeGroupedERDCommand(context, uri);
  //   }
  // );
  //
  // const visualizeListGroupedERDDisposable = vscode.commands.registerCommand(
  //   'semanticLayer.visualizeListGroupedERD',
  //   async (uri: vscode.Uri) => {
  //     await visualizeListGroupedERDCommand(context, uri);
  //   }
  // );

  context.subscriptions.push(
    showOrgInfoDisposable,
    listModelsDisposable,
    exportToFolderDisposable,
    updateModelDisposable,
    visualizeCompareERDDisposable,
    visualizeModelHistoryDisposable,
    visualizeLocalERDV2Disposable,
    testModelDisposable,
    clearPositionCacheDisposable,
    showPositionCacheStatsDisposable,
    autoGenerateGroupsDisposable,
    duplicateModelDisposable,
    cloneRemoteModelDisposable,
    extendRemoteModelDisposable,
    validateModelDisposable,
    addDataObjectsDisposable,
    createModelDisposable,
    editCustomSQLDisposable,
    codeLensProvider,
    fieldVisibilityCodeLens,
    toggleFieldVisibilityDisposable,
    ...fieldVisibilityListeners,
    sqlSaveHandler,
    sqlCleanup
  );

  // Launched from Semantic Model Builder's "Agentforce Vibes" button: load the requested model.
  // Not awaited so activation isn't blocked on the org fetch.
  void openModelFromLaunchContext(context);
}

export function deactivate() {
  sendDeactivationEvent();
  disposeTelemetry();
}
