/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 * For full license text, see the LICENSE file in the repo root
 */

/**
 * Set by Agentforce Vibes when launched from Semantic Model Builder, via the launch URL's
 * base64 `instanceEnvironmentContext` param, e.g. {"TABLEAU_MODEL_ID":"Account_SDM"}.
 */
export const LAUNCH_MODEL_ENV_KEY = 'TABLEAU_MODEL_ID';

/** The model API name from the launch context, or undefined if none was provided. */
export function getLaunchModelApiName(): string | undefined {
  return process.env[LAUNCH_MODEL_ENV_KEY]?.trim() || undefined;
}
