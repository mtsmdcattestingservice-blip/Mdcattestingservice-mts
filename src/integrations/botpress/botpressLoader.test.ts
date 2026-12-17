import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOTPRESS_BASE_URL,
  BOTPRESS_BOT_ID,
  BOTPRESS_CONFIG_URL,
  BOTPRESS_CSS_URL,
  BOTPRESS_EDGE_URL,
  BOTPRESS_JS_URL,
  MTS_ZENO_PRODUCT,
  ZENO_FEATURE_CARDS,
  ZENO_QUICK_PROMPTS,
} from './botpressConfig';
import {
  createIdempotentZenoController,
  getSafeZenoErrorMessage,
  validateBotpressConfigResponse,
  type VdkEdgeWebchatMountOptions,
} from './botpressLoader';

test('Botpress configuration constants match the exact supplied production endpoints and bot ID', () => {
  assert.equal(BOTPRESS_BOT_ID, '4fba0195-97cf-4edd-a446-afebb6ef8ba2');
  assert.equal(BOTPRESS_BASE_URL, 'https://vdk-viber-runtime-prod.bot.botpress.host');
  assert.equal(BOTPRESS_CSS_URL, 'https://vdk-viber-runtime-prod.bot.botpress.host/edge/webchat.css');
  assert.equal(BOTPRESS_JS_URL, 'https://vdk-viber-runtime-prod.bot.botpress.host/edge/webchat.js');
  assert.equal(
    BOTPRESS_CONFIG_URL,
    'https://vdk-viber-runtime-prod.bot.botpress.host/edge/bots/4fba0195-97cf-4edd-a446-afebb6ef8ba2/config'
  );
  assert.equal(
    BOTPRESS_EDGE_URL,
    'https://vdk-viber-runtime-prod.bot.botpress.host/edge/?botId=4fba0195-97cf-4edd-a446-afebb6ef8ba2'
  );
  assert.equal(MTS_ZENO_PRODUCT.name, 'MTS Zeno');
  assert.equal(MTS_ZENO_PRODUCT.tagline, 'Your AI-Powered MDCAT Guide');
  assert.equal(ZENO_FEATURE_CARDS.length, 6);
  assert.equal(ZENO_QUICK_PROMPTS.length, 6);
});

test('validateBotpressConfigResponse validates payload structure and rejects malformed JSON', () => {
  const valid = validateBotpressConfigResponse({
    webchat: { botName: 'MTS Assistant', color: '#0D47C9' },
  });
  assert.equal(valid.webchat.botName, 'MTS Assistant');

  assert.throws(() => validateBotpressConfigResponse(null));
  assert.throws(() => validateBotpressConfigResponse({}));
  assert.throws(() => validateBotpressConfigResponse({ webchat: 'invalid' }));
});

test('createIdempotentZenoController guarantees single script/stylesheet load and single Botpress mount across concurrent calls', async () => {
  let cssCount = 0;
  let scriptCount = 0;
  let fetchCount = 0;
  let mountCount = 0;
  let openCount = 0;
  const capturedMountOptions: VdkEdgeWebchatMountOptions[] = [];

  const controller = createIdempotentZenoController({
    ensureStylesheet: () => {
      cssCount += 1;
    },
    ensureScript: async () => {
      scriptCount += 1;
      return {
        mount: async (options) => {
          mountCount += 1;
          capturedMountOptions.push(options);
          return {
            open: () => {
              openCount += 1;
            },
            close: () => {},
          };
        },
      };
    },
    fetchConfig: async () => {
      fetchCount += 1;
      return {
        webchat: {
          botName: 'MTS Assistant',
          welcomeMessage: 'Welcome to MDCAT TESTING SERVICE!',
          calls: true,
        },
      };
    },
    mountWebchat: async (sdk, options) => sdk.mount(options),
  });

  // Fire 3 concurrent initializations (simulating React StrictMode / multiple consumers)
  const [inst1, inst2, inst3] = await Promise.all([
    controller.initialize(),
    controller.initialize(),
    controller.initialize(),
  ]);

  assert.ok(inst1);
  assert.equal(inst1, inst2);
  assert.equal(inst2, inst3);
  assert.equal(cssCount, 1);
  assert.equal(scriptCount, 1);
  assert.equal(fetchCount, 1);
  assert.equal(mountCount, 1);
  assert.equal(controller.getState().status, 'ready');
  assert.equal(capturedMountOptions.length, 1);
  assert.equal(capturedMountOptions[0].mode, 'bubble');
  assert.equal(capturedMountOptions[0].baseUrl, BOTPRESS_BASE_URL);
  assert.equal(capturedMountOptions[0].botId, BOTPRESS_BOT_ID);
  assert.equal(capturedMountOptions[0].botName, 'MTS Assistant');

  // Calling open() reuses the single mounted instance without re-mounting
  const opened = await controller.open();
  assert.equal(opened, true);
  assert.equal(openCount, 1);
  assert.equal(mountCount, 1);
  assert.equal(controller.getState().isOpen, true);
});

test('createIdempotentZenoController handles network failures gracefully with student-safe message and supports retry', async () => {
  let attempt = 0;
  let loggedErrors = 0;

  const controller = createIdempotentZenoController({
    ensureStylesheet: () => {},
    ensureScript: async () => ({
      mount: async () => ({
        open: () => {},
        close: () => {},
      }),
    }),
    fetchConfig: async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error(`CORS failure on ${BOTPRESS_CONFIG_URL} for ${BOTPRESS_BOT_ID}`);
      }
      return { webchat: { botName: 'MTS Assistant' } };
    },
    mountWebchat: async (sdk, options) => sdk.mount(options),
    logError: () => {
      loggedErrors += 1;
    },
  });

  const firstResult = await controller.initialize();
  assert.equal(firstResult, null);
  assert.equal(loggedErrors, 1);

  const errorState = controller.getState();
  assert.equal(errorState.status, 'error');
  assert.equal(errorState.userMessage, getSafeZenoErrorMessage());
  assert.equal(errorState.userMessage?.includes(BOTPRESS_BOT_ID), false);
  assert.equal(errorState.userMessage?.includes('http'), false);
  assert.equal(errorState.userMessage?.includes('CORS'), false);

  // Retry succeeds cleanly once network recovers
  const secondResult = await controller.retry();
  assert.ok(secondResult);
  assert.equal(controller.getState().status, 'ready');
  assert.equal(controller.getState().userMessage, null);
});
