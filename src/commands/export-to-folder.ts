/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 * For full license text, see the LICENSE file in the repo root
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getOrgInfo, callSalesforceApi, SF_API_VERSION } from '../api';
import { SemanticModel, SemanticModelsResponse } from '../types';
import { saveOrgInfo } from '../utils/org-info-storage';
import { resolveModelFolder, resolveSemanticModelsFolder } from '../utils/model-folder';

export async function exportToFolderCommand(uri: vscode.Uri) {
  try {
    const orgInfo = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Fetching semantic models...',
        cancellable: false,
      },
      async () => await getOrgInfo()
    );

    const { instanceUrl, accessToken } = orgInfo.result;

    const config = vscode.workspace.getConfiguration('semanticLayer');
    const defaultFilter = config.get<string>('defaultModelFilter', '');
    
    const queryParams: Record<string, string> = {};
    if (defaultFilter && defaultFilter.trim() !== '') {
      queryParams.searchTerm = defaultFilter.trim();
    }

    const modelsResponse = await callSalesforceApi(
      instanceUrl,
      accessToken,
      `/services/data/${SF_API_VERSION}/ssot/semantic/models`,
      queryParams
    ) as SemanticModelsResponse;

    const models = modelsResponse?.items ?? [];
    
    if (models.length === 0) {
      vscode.window.showWarningMessage('No semantic models found in this org.');
      return;
    }

    // With a default filter applied, the first page can't hold every model in the org.
    const allModelsLoaded = !modelsResponse?.nextPageUrl && !queryParams.searchTerm;
    const model = await pickModelWithServerSearch(instanceUrl, accessToken, models, allModelsLoaded);

    if (!model) {
      return;
    }

    let folderPath: string;
    
    if (uri) {
      folderPath = resolveSemanticModelsFolder(uri.fsPath);
    } else {
      const selectedFolder = await vscode.window.showOpenDialog({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        openLabel: 'Select Export Folder',
      });
      
      if (!selectedFolder || selectedFolder.length === 0) {
        return;
      }
      folderPath = selectedFolder[0].fsPath;
    }

    const modelFolderPath = resolveModelFolder(folderPath, model.label, model.apiName);
    
    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Exporting ${model.label}...`,
        cancellable: false,
      },
      async (progress) => {
        progress.report({ message: 'Fetching model data...' });

        const fullModelUrl = `/services/data/${SF_API_VERSION}/ssot/semantic/models/${model.apiName}`;

        const unmapped = { allowUnmapped: 'true' };
        const fullModel = await callSalesforceApi(instanceUrl, accessToken, fullModelUrl, unmapped);

        // Decode HTML entities from API responses before saving
        const decoded = decodeHtmlEntitiesDeep(fullModel) as Record<string, unknown>;

        progress.report({ message: 'Writing files...' });

        if (!fs.existsSync(modelFolderPath)) {
          fs.mkdirSync(modelFolderPath, { recursive: true });
        }

        // Build model.json with full metadata (not just the list item)
        const modelMeta: Record<string, unknown> = {};
        const entityKeys = new Set([
          'semanticDataObjects', 'semanticRelationships', 'semanticCalculatedDimensions',
          'semanticCalculatedMeasurements', 'semanticGroupings', 'semanticLogicalViews',
          'semanticParameters', 'semanticDimensionHierarchies', 'semanticMetrics',
          'semanticModelInfo', 'semanticModelFilters', 'fieldsOverrides',
        ]);
        for (const [key, val] of Object.entries(decoded)) {
          if (!entityKeys.has(key) && !key.endsWith('Url')) {
            modelMeta[key] = val;
          }
        }

        const entities: Record<string, unknown> = {
          'model.json': modelMeta,
          'dataObjects.json': { items: decoded.semanticDataObjects ?? [] },
          'relationships.json': { items: decoded.semanticRelationships ?? [] },
          'calculatedDimensions.json': { items: decoded.semanticCalculatedDimensions ?? [] },
          'calculatedMeasurements.json': { items: decoded.semanticCalculatedMeasurements ?? [] },
          'groupings.json': { groupings: decoded.semanticGroupings ?? [] },
          'parameters.json': { items: decoded.semanticParameters ?? [] },
          'logicalViews.json': { items: decoded.semanticLogicalViews ?? [] },
          'dimensionHierarchies.json': { items: decoded.semanticDimensionHierarchies ?? [] },
          'metrics.json': { items: decoded.semanticMetrics ?? [] },
          'modelInfo.json': decoded.semanticModelInfo ?? {},
          'fieldsOverrides.json': { items: decoded.fieldsOverrides ?? [] },
          'modelFilters.json': { items: decoded.semanticModelFilters ?? [] },
        };

        // Partition base model entities into separate folders
        const baseModels = (modelMeta.baseModels ?? []) as { apiName: string; label: string }[];
        if (baseModels.length > 0) {
          const baseModelLabelMap = new Map(baseModels.map(bm => [bm.apiName, bm.label]));

          const partitionableFiles = [
            'dataObjects.json', 'relationships.json', 'calculatedDimensions.json',
            'calculatedMeasurements.json', 'parameters.json', 'logicalViews.json',
            'dimensionHierarchies.json', 'metrics.json', 'fieldsOverrides.json',
            'modelFilters.json', 'groupings.json',
          ];

          for (const fileName of partitionableFiles) {
            const data = entities[fileName] as Record<string, unknown>;
            const itemsKey = fileName === 'groupings.json' ? 'groupings' : 'items';
            const allItems = (data[itemsKey] as Array<Record<string, unknown>>) ?? [];

            const mainItems: Record<string, unknown>[] = [];
            const byBase = new Map<string, Record<string, unknown>[]>();

            for (const item of allItems) {
              const baseApiName = item.baseModelApiName as string | undefined;
              if (baseApiName && baseModelLabelMap.has(baseApiName)) {
                const label = baseModelLabelMap.get(baseApiName)!;
                if (!byBase.has(label)) { byBase.set(label, []); }
                byBase.get(label)!.push(item);
              } else {
                mainItems.push(item);
              }
            }

            data[itemsKey] = mainItems;

            for (const [label, items] of byBase) {
              if (items.length === 0) { continue; }
              const baseFolderPath = path.join(modelFolderPath, 'base', label);
              if (!fs.existsSync(baseFolderPath)) {
                fs.mkdirSync(baseFolderPath, { recursive: true });
              }
              fs.writeFileSync(
                path.join(baseFolderPath, fileName),
                JSON.stringify({ [itemsKey]: items }, null, 2),
                'utf8'
              );
            }
          }
        }

        for (const [fileName, data] of Object.entries(entities)) {
          const filePath = path.join(modelFolderPath, fileName);
          fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
        }

        saveOrgInfo(modelFolderPath, orgInfo.result);
      }
    );

    const modelJsonUri = vscode.Uri.file(path.join(modelFolderPath, 'model.json'));

    vscode.window.showInformationMessage(
      `Successfully exported "${model.label}" to ${modelFolderPath}`,
      'Open Folder',
      'Visualize ERD',
      'Test Model'
    ).then(action => {
      if (action === 'Open Folder') {
        vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(path.join(modelFolderPath, 'model.json')));
      } else if (action === 'Visualize ERD') {
        vscode.commands.executeCommand('semanticLayer.visualizeLocalERDV2', modelJsonUri);
      } else if (action === 'Test Model') {
        vscode.commands.executeCommand('semanticLayer.testModel', modelJsonUri);
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    vscode.window.showErrorMessage(`Failed to export semantic models: ${message}`);
  }
}

const SEARCH_DEBOUNCE_MS = 400;

type ModelPickItem = vscode.QuickPickItem & { model: SemanticModel };

function toPickItems(models: SemanticModel[]): ModelPickItem[] {
  return models.map(m => ({ label: m.label, description: m.apiName, model: m }));
}

/**
 * Shows a QuickPick seeded with the first page of models.
 *
 * If that page already holds every model in the org (`nextPageUrl` is null),
 * filtering is local only and no extra requests are made.
 *
 * Otherwise, when the user stops typing, the typed text is sent to the server
 * as `searchTerm`. The results are added to the current list (skipping
 * duplicates) instead of replacing it, so matches already on screen stay put.
 * Clearing the input restores the initial list.
 */
function pickModelWithServerSearch(
  instanceUrl: string,
  accessToken: string,
  initialModels: SemanticModel[],
  allModelsLoaded: boolean
): Promise<SemanticModel | undefined> {
  return new Promise(resolve => {
    const qp = vscode.window.createQuickPick<ModelPickItem>();
    qp.title = 'Export Semantic Model';
    qp.placeholder = allModelsLoaded
      ? 'Select a semantic model to export'
      : 'Select a semantic model to export (type to search the org)';
    qp.matchOnDescription = true;
    const initialItems = toPickItems(initialModels);
    qp.items = initialItems;

    if (allModelsLoaded) {
      // The first page has every model, so a server search can't find anything new.
      qp.onDidAccept(() => {
        resolve(qp.selectedItems[0]?.model);
        qp.hide();
      });
      qp.onDidHide(() => {
        resolve(undefined);
        qp.dispose();
      });
      qp.show();
      return;
    }

    let debounceTimer: NodeJS.Timeout | undefined;
    // Incremented per search so responses for stale search terms are ignored.
    let requestSeq = 0;
    let settled = false;

    const finish = (result: SemanticModel | undefined) => {
      if (settled) { return; }
      settled = true;
      if (debounceTimer) { clearTimeout(debounceTimer); }
      resolve(result);
      qp.dispose();
    };

    qp.onDidChangeValue(value => {
      if (debounceTimer) { clearTimeout(debounceTimer); }
      const term = value.trim();

      if (!term) {
        requestSeq++;
        qp.busy = false;
        qp.items = initialItems;
        return;
      }

      debounceTimer = setTimeout(async () => {
        const seq = ++requestSeq;
        qp.busy = true;
        try {
          const response = await callSalesforceApi(
            instanceUrl,
            accessToken,
            `/services/data/${SF_API_VERSION}/ssot/semantic/models`,
            { searchTerm: term }
          ) as SemanticModelsResponse;
          if (seq !== requestSeq || settled) { return; }
          // Add only models not already listed, so on-screen items don't disappear or move.
          const listed = new Set(qp.items.map(i => i.model.apiName));
          const added = toPickItems((response?.items ?? []).filter(m => !listed.has(m.apiName)));
          if (added.length > 0) {
            qp.items = [...qp.items, ...added];
          }
        } catch (error) {
          if (seq !== requestSeq || settled) { return; }
          const message = error instanceof Error ? error.message : 'Unknown error';
          vscode.window.showErrorMessage(`Failed to search semantic models: ${message}`);
        } finally {
          if (seq === requestSeq && !settled) { qp.busy = false; }
        }
      }, SEARCH_DEBOUNCE_MS);
    });

    qp.onDidAccept(() => finish(qp.selectedItems[0]?.model));
    qp.onDidHide(() => finish(undefined));
    qp.show();
  });
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function decodeHtmlEntitiesDeep(obj: unknown): unknown {
  if (typeof obj === 'string') {
    return decodeHtmlEntities(obj);
  }
  if (Array.isArray(obj)) {
    return obj.map(decodeHtmlEntitiesDeep);
  }
  if (obj !== null && typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = decodeHtmlEntitiesDeep(val);
    }
    return result;
  }
  return obj;
}