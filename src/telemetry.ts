/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 * For full license text, see the LICENSE file in the repo root
 */

import { env, ExtensionContext, UIKind } from 'vscode';
import {
  ServiceProvider,
  ServiceType,
  TelemetryServiceInterface,
} from '@salesforce/vscode-service-provider';
import { getLaunchModelApiName } from './utils/launch-context';

const EXTENSION_NAME = 'Salesforce-Tableau-Semantics';

let telemetryService: TelemetryServiceInterface | undefined;
let extensionVersion = '0.0.0';

export type LaunchSource = 'vibes' | 'local';

/**
 * Where the extension is running: Agentforce Vibes (the web IDE, or launched from Semantic Model
 * Builder with a model in its launch context) or a local desktop VS Code.
 */
export function getLaunchSource(): LaunchSource {
  if (getLaunchModelApiName() || env.uiKind === UIKind.Web) {
    return 'vibes';
  }
  return 'local';
}

export async function initTelemetry(context: ExtensionContext): Promise<void> {
  try {
    extensionVersion = context.extension.packageJSON.version ?? '0.0.0';

    let isAvailable = false;
    for (let i = 0; i < 5; i++) {
      isAvailable = await ServiceProvider.isServiceAvailable(ServiceType.Telemetry);
      if (isAvailable) { break; }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!isAvailable) {
      console.log('Telemetry service not available after retries.');
      return;
    }

    telemetryService = await ServiceProvider.getService(
      ServiceType.Telemetry,
      EXTENSION_NAME
    );
    await telemetryService.initializeService(context);
  } catch (e) {
    console.log('Failed to initialize telemetry:', e);
  }
}

export function sendActivationEvent(startTime: number): void {
  telemetryService?.sendExtensionActivationEvent(startTime);
}

export function sendDeactivationEvent(): void {
  telemetryService?.sendExtensionDeactivationEvent();
}

/** PFT eventName per action (e.g. `semanticLayer.publishModel` → `publishModel`) for PDP dashboards. */
const toPftEventName = (commandName: string): string => commandName.replace(/^semanticLayer\./, '');

export function sendCommandEvent(commandName: string, startTime?: number): void {
  telemetryService?.sendCommandEvent(
    `${commandName}__v${extensionVersion}__${getLaunchSource()}`,
    startTime,
    { pftEventName: toPftEventName(commandName) }
  );
}

export function sendException(name: string, message: string): void {
  telemetryService?.sendException(name, message);
}

export function sendEventData(
  eventName: string,
  properties?: Record<string, string>,
  measurements?: Record<string, number>
): void {
  telemetryService?.sendEventData(eventName, properties, measurements);
}

export function disposeTelemetry(): void {
  telemetryService?.dispose();
}