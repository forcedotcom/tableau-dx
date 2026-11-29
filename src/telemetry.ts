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
import { LAUNCH_MODEL_ENV_KEY } from './commands/open-model-from-launch';

const EXTENSION_NAME = 'Salesforce-Tableau-Semantics';

let telemetryService: TelemetryServiceInterface | undefined;
let extensionVersion = '0.0.0';

export type LaunchSource = 'vibes' | 'local';

/**
 * Where the extension is running: Agentforce Vibes (the web IDE, or launched from Semantic Model
 * Builder with a model in its launch context) or a local desktop VS Code.
 */
export function getLaunchSource(): LaunchSource {
  if (process.env[LAUNCH_MODEL_ENV_KEY]?.trim() || env.uiKind === UIKind.Web) {
    return 'vibes';
  }
  return 'local';
}

function withCommonProperties(properties?: Record<string, string>): Record<string, string> {
  return { source: getLaunchSource(), appHost: env.appHost, ...properties };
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
  telemetryService?.sendExtensionActivationEvent(startTime, undefined, {
    properties: withCommonProperties(),
  });
}

export function sendDeactivationEvent(): void {
  telemetryService?.sendExtensionDeactivationEvent();
}

export function sendCommandEvent(commandName: string, startTime?: number): void {
  telemetryService?.sendCommandEvent(
    `${commandName}__v${extensionVersion}`,
    startTime,
    withCommonProperties()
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
  telemetryService?.sendEventData(eventName, withCommonProperties(properties), measurements);
}

export function disposeTelemetry(): void {
  telemetryService?.dispose();
}