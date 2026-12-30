import assert from 'node:assert/strict';
import { evaluateBillingExpression, tokenUsageByModelProjection as definition } from '../index.js';

const event = (type, data) => ({ type, data, seq: 0, time: 0 });
const applyAll = (state, events) => events.reduce((current, item) => definition.apply(current, item), state);
const chunk = (value) => ({ type: 'chunk', time: 1, chunk: value });
const usage = (inputTokens, outputTokens, cacheReadTokens = 0, cacheWriteTokens = 0) => ({
  inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens,
});
const header = (provider, model) => event('request/header', {
  header: { config: { provider, model } }, reason: 'initial',
});
const message = (turn, step, provider, model, value) => event('assistant/message', {
  turn, step, message: { source: { kind: 'model', provider, model } }, stream: [], usage: value,
});

let state = definition.init();
assert.deepEqual(definition.wire.view(state), { models: [] });

// A final message replaces the earlier streaming sample from the same attempt.
state = applyAll(state, [
  header('zhyt', 'deepseek-v4.1-flash'),
  event('assistant/attempt', { turn: 1, step: 1, stream: [chunk({ type: 'usage', usage: usage(100, 5, 30, 10) })] }),
]);
assert.deepEqual(definition.wire.view(state).models, [{
  provider: 'zhyt', model: 'deepseek-v4.1-flash',
  uncachedInputTokens: 100, outputTokens: 5, cacheReadTokens: 30, cacheWriteTokens: 10,
}]);
state = definition.apply(state, message(1, 1, 'zhyt', 'deepseek-v4.1-flash', usage(100, 20, 30, 10)));
assert.deepEqual(definition.wire.view(state).models, [{
  provider: 'zhyt', model: 'deepseek-v4.1-flash',
  uncachedInputTokens: 100, outputTokens: 20, cacheReadTokens: 30, cacheWriteTokens: 10,
}]);

// A header change does not change the view reference when totals stay still.
const viewBefore = definition.wire.view(state);
state = applyAll(state, [header('zhyt', 'glm-5.4')]);
assert.equal(definition.wire.view(state), viewBefore);
state = applyAll(state, [header('zhyt', 'deepseek-v4.1-flash')]);

// A retry closes the replacement slot, so the next attempt is added, not merged.
state = applyAll(state, [
  event('llm/retry-started', { turn: 1, step: 1 }),
  event('assistant/attempt', {
    turn: 1, step: 1,
    stream: [chunk({ type: 'usage', usage: usage(100, 8, 30, 10) }), chunk({ type: 'finish', reason: { kind: 'stop' } })],
  }),
]);
assert.deepEqual(definition.wire.view(state).models, [{
  provider: 'zhyt', model: 'deepseek-v4.1-flash',
  uncachedInputTokens: 200, outputTokens: 28, cacheReadTokens: 60, cacheWriteTokens: 20,
}]);
assert.equal(state.last, null);

// A second model gets its own buckets; stream-only usage on a message is attributed by its source.
state = applyAll(state, [
  header('zhyt', 'glm-5.4'),
  event('assistant/attempt', {
    turn: 1, step: 2,
    stream: [chunk({ type: 'usage', usage: usage(50, 10) })],
  }),
  event('assistant/message', {
    turn: 1, step: 2,
    message: { source: { kind: 'model', provider: 'zhyt', model: 'glm-5.4' } },
    stream: [chunk({ type: 'usage', usage: usage(50, 10) })],
  }),
  event('llm/retry-started', { turn: 1, step: 2 }),
  event('assistant/attempt', {
    turn: 1, step: 2,
    stream: [chunk({ type: 'usage', usage: usage(7, 3) }), chunk({ type: 'finish', reason: { kind: 'stop' } })],
  }),
]);
const mergedByModel = definition.wire.view(state).models;
assert.equal(mergedByModel.length, 2);
assert.deepEqual(mergedByModel.find(item => item.model === 'glm-5.4'), {
  provider: 'zhyt', model: 'glm-5.4',
  uncachedInputTokens: 57, outputTokens: 13, cacheReadTokens: 0, cacheWriteTokens: 0,
});

// A replacement that names another model moves the earlier sample's buckets.
state = applyAll(definition.init(), [
  header('provider-a', 'model-a'),
  event('assistant/attempt', {
    turn: 2, step: 1,
    stream: [chunk({ type: 'usage', usage: usage(10, 1) })],
  }),
  header('provider-b', 'model-b'),
  message(2, 1, 'provider-b', 'model-b', usage(20, 2)),
]);
assert.deepEqual(definition.wire.view(state).models, [{
  provider: 'provider-b', model: 'model-b',
  uncachedInputTokens: 20, outputTokens: 2, cacheReadTokens: 0, cacheWriteTokens: 0,
}]);

// Stored state and wire views pass their schemas; malformed views are rejected.
assert.equal(definition.stateSchema.parse(state), state);
assert.equal(definition.wire.viewSchema.parse(definition.wire.view(state)), definition.wire.view(state));
assert.throws(() => definition.wire.viewSchema.parse({ models: [{ provider: 'p' }] }));

// Provider billing expressions are evaluated without executing their text.
assert.deepEqual(
  evaluateBillingExpression('tier("base", p * 2 + c * 3 + cr * 0.5)'),
  { input: 2, output: 3, cacheRead: 0.5, cacheWrite: 0 },
);
assert.deepEqual(
  evaluateBillingExpression('true ? tier("peak", p * 2 + c * 3) : tier("off", p * 4 + c * 5)'),
  { input: 2, output: 3, cacheRead: 0, cacheWrite: 0 },
);
assert.deepEqual(
  evaluateBillingExpression('false ? tier("peak", p * 2 + c * 3) : tier("off", p * 4 + c * 5)'),
  { input: 4, output: 5, cacheRead: 0, cacheWrite: 0 },
);
assert.equal(evaluateBillingExpression('process.exit(1)'), null);

console.log('tokenUsageByModel projection: all assertions passed');
