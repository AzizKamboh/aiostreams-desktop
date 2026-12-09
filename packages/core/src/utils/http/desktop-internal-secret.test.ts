// SPDX-License-Identifier: AGPL-3.0-only
// AIOStreams Integrated: the internal secret goes only to the internal origin.
// Kept in its own file so upstream's tests stay untouched.
import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { getGlobalDispatcher, MockAgent, setGlobalDispatcher } from 'undici';
import { settingsStore, config as appConfig } from '../../config/index.js';
import { INTERNAL_SECRET_HEADER } from '../constants.js';
import { SettingsRepository } from '../../db/repositories/settings.js';
import { makeRequest } from './index.js';

describe('internal HTTP credential boundary', () => {
  test('sends the internal secret only to its exact origin and removes it on redirect', async (t) => {
    mock.method(SettingsRepository, 'getAll', async () => []);
    mock.method(SettingsRepository, 'getVersion', async () => 0);
    await settingsStore.initialise();
    const agent = new MockAgent();
    agent.disableNetConnect();
    const previous = getGlobalDispatcher();
    setGlobalDispatcher(agent);
    t.after(async () => {
      setGlobalDispatcher(previous);
      await agent.close();
    });
    const internal = new URL(appConfig.bootstrap.internalUrl).origin;
    const prefixImpostor = `${internal}1`;
    const secret = appConfig.bootstrap.internalSecret;
    const seen: { internal?: boolean; prefix?: boolean; external?: boolean } =
      {};
    agent
      .get(internal)
      .intercept({ path: '/desktop-security-hop' })
      .reply((request) => {
        seen.internal = JSON.stringify(request.headers).includes(secret);
        return {
          statusCode: 302,
          responseOptions: { headers: { Location: `${prefixImpostor}/next` } },
        };
      });
    agent
      .get(prefixImpostor)
      .intercept({ path: '/next' })
      .reply((request) => {
        seen.prefix = JSON.stringify(request.headers).includes(secret);
        return {
          statusCode: 302,
          responseOptions: {
            headers: { Location: 'https://provider.test/final' },
          },
        };
      });
    agent
      .get('https://provider.test')
      .intercept({ path: '/final' })
      .reply((request) => {
        seen.external = JSON.stringify(request.headers).includes(secret);
        return { statusCode: 200, data: 'ok' };
      });
    const response = await makeRequest(`${internal}/desktop-security-hop`, {
      timeout: 2000,
    });
    assert.equal(response.status, 200);
    assert.deepEqual(seen, { internal: true, prefix: false, external: false });
    agent
      .get(prefixImpostor)
      .intercept({ path: '/direct' })
      .reply((request) => ({
        statusCode: JSON.stringify(request.headers).includes(secret)
          ? 500
          : 200,
      }));
    // Even a caller-supplied secret must not survive a wrong-origin request.
    const direct = await makeRequest(`${prefixImpostor}/direct`, {
      timeout: 2000,
      headers: { [INTERNAL_SECRET_HEADER]: secret },
    });
    assert.equal(direct.status, 200);
  });
});
