/**
 * Host half of the Token usage bundle.
 *
 * Registers the client-visible `tokenUsageByModel` session projection, which
 * folds provider-reported usage per provider/model, including retry attempts
 * that are billed even when no final assistant message is kept. This mirrors
 * the built-in `tokenUsage` fold so costs can be attributed to the model that
 * actually produced each sample.
 */

/** Required projection registry; the unit registers on this plugin's fiber. */
export const inject = ['sessionProjections'];

const PROJECTION_KEY = 'tokenUsageByModel';
const STATE_VERSION = 1;
const UNKNOWN = 'unknown';
const PRICE_ROUTE = '/api/token-usage/prices';
const PRICE_TIMEOUT_MS = 15000;

function keyOf(provider, model) {
  return `${provider}\u0000${model}`;
}

function zeroBuckets() {
  return { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
}

function bucketsFrom(usage) {
  return {
    uncachedInputTokens: usage.inputTokens ?? 0,
    outputTokens: usage.outputTokens ?? 0,
    cacheReadTokens: usage.cacheReadTokens ?? 0,
    cacheWriteTokens: usage.cacheWriteTokens ?? 0,
  };
}

function bucketsEqual(left, right) {
  return left.uncachedInputTokens === right.uncachedInputTokens
    && left.outputTokens === right.outputTokens
    && left.cacheReadTokens === right.cacheReadTokens
    && left.cacheWriteTokens === right.cacheWriteTokens;
}

function isZero(entry) {
  return entry.uncachedInputTokens === 0
    && entry.outputTokens === 0
    && entry.cacheReadTokens === 0
    && entry.cacheWriteTokens === 0;
}

function lastStreamChunk(stream, type) {
  if (!Array.isArray(stream)) return undefined;
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index];
    if (record && record.type === 'chunk' && record.chunk && record.chunk.type === type) {
      return record.chunk;
    }
  }
  return undefined;
}

function sampleOf(event) {
  if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return undefined;
  const data = event.data;
  if (data.usage !== undefined) return data.usage;
  return lastStreamChunk(data.stream, 'usage')?.usage;
}

function buildView(usage) {
  const models = Object.keys(usage)
    .map(key => usage[key])
    .sort((left, right) => {
      const leftKey = `${left.provider}/${left.model}`;
      const rightKey = `${right.provider}/${right.model}`;
      return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
    });
  return { models };
}

function validateBuckets(value, field) {
  if (value === null || typeof value !== 'object') throw new Error(`token usage ${field} must be an object`);
  for (const name of ['uncachedInputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens']) {
    if (!Number.isSafeInteger(value[name]) || value[name] < 0) {
      throw new Error(`token usage ${field}.${name} must be a non-negative integer`);
    }
  }
}

function validateView(value) {
  if (value === null || typeof value !== 'object' || !Array.isArray(value.models)) {
    throw new Error('token usage view must carry a models array');
  }
  for (const model of value.models) {
    if (model === null || typeof model !== 'object'
      || typeof model.provider !== 'string' || typeof model.model !== 'string') {
      throw new Error('token usage view model must name a provider and model');
    }
    validateBuckets(model, 'view.model');
  }
  return value;
}

function validateState(value) {
  if (value === null || typeof value !== 'object' || value.usage === null || typeof value.usage !== 'object') {
    throw new Error('token usage state must carry a usage map');
  }
  for (const entry of Object.values(value.usage)) {
    if (entry === null || typeof entry !== 'object'
      || typeof entry.provider !== 'string' || typeof entry.model !== 'string') {
      throw new Error('token usage state entry must name a provider and model');
    }
    validateBuckets(entry, 'usage');
  }
  if (value.last !== null) {
    if (value.last === undefined || typeof value.last !== 'object'
      || typeof value.last.turn !== 'number' || typeof value.last.step !== 'number'
      || typeof value.last.key !== 'string') {
      throw new Error('token usage state last must carry a turn, step, and key');
    }
    validateBuckets(value.last.buckets, 'last');
  }
  validateView(value.view);
  return value;
}

/** Client-visible per-model usage projection definition. */
export const tokenUsageByModelProjection = {
  key: PROJECTION_KEY,
  stateVersion: STATE_VERSION,
  stateSchema: { parse: validateState },
  init: () => ({
    usage: {},
    last: null,
    currentProvider: null,
    currentModel: null,
    view: { models: [] },
  }),
  apply(state, event) {
    let next = state;

    if (event.type === 'request/header') {
      const config = event.data?.header?.config;
      const provider = config && typeof config.provider === 'string' ? config.provider : null;
      const model = config && typeof config.model === 'string' ? config.model : null;
      if (provider !== null && model !== null
        && (provider !== state.currentProvider || model !== state.currentModel)) {
        next = { ...next, currentProvider: provider, currentModel: model };
      }
    }

    if (event.type === 'llm/retry-started') {
      return next.last !== null && next.last.turn === event.data.turn && next.last.step === event.data.step
        ? { ...next, last: null }
        : next;
    }

    const sample = sampleOf(event);
    if (sample === undefined) return next;
    const { turn, step } = event.data;

    let provider = null;
    let model = null;
    if (event.type === 'assistant/message') {
      const source = event.data.message?.source;
      if (source && typeof source.provider === 'string') provider = source.provider;
      if (source && typeof source.model === 'string') model = source.model;
    }
    if (provider === null) provider = next.currentProvider;
    if (model === null) model = next.currentModel;
    const providerKey = typeof provider === 'string' && provider !== '' ? provider : UNKNOWN;
    const modelKey = typeof model === 'string' && model !== '' ? model : UNKNOWN;
    const key = keyOf(providerKey, modelKey);
    const buckets = bucketsFrom(sample);

    const previous = next.last !== null && next.last.turn === turn && next.last.step === step
      ? next.last
      : null;
    const finishedAttempt = event.type === 'assistant/attempt'
      && lastStreamChunk(event.data.stream, 'finish') !== undefined;
    const last = finishedAttempt ? null : { turn, step, key, buckets };

    if (previous !== null && previous.key === key && bucketsEqual(previous.buckets, buckets)) {
      return last === null ? { ...next, last: null } : next;
    }

    const usage = { ...next.usage };
    if (previous !== null) {
      const priorEntry = usage[previous.key];
      if (priorEntry !== undefined) {
        const remaining = {
          provider: priorEntry.provider,
          model: priorEntry.model,
          uncachedInputTokens: priorEntry.uncachedInputTokens - previous.buckets.uncachedInputTokens,
          outputTokens: priorEntry.outputTokens - previous.buckets.outputTokens,
          cacheReadTokens: priorEntry.cacheReadTokens - previous.buckets.cacheReadTokens,
          cacheWriteTokens: priorEntry.cacheWriteTokens - previous.buckets.cacheWriteTokens,
        };
        if (isZero(remaining)) delete usage[previous.key];
        else usage[previous.key] = remaining;
      }
    }
    const current = usage[key] ?? { provider: providerKey, model: modelKey, ...zeroBuckets() };
    usage[key] = {
      provider: providerKey,
      model: modelKey,
      uncachedInputTokens: current.uncachedInputTokens + buckets.uncachedInputTokens,
      outputTokens: current.outputTokens + buckets.outputTokens,
      cacheReadTokens: current.cacheReadTokens + buckets.cacheReadTokens,
      cacheWriteTokens: current.cacheWriteTokens + buckets.cacheWriteTokens,
    };
    return { ...next, usage, last, view: buildView(usage) };
  },
  wire: {
    viewSchema: { parse: validateView },
    view: state => state.view,
    summary: false,
  },
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

async function fetchJson(url, signal) {
  const response = await fetch(url, {
    signal,
    headers: { accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function parsePriceNumber(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function parseTimeWindow(label) {
  const match = /^(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})$/u.exec(String(label ?? '').trim());
  if (match === null) return null;
  return {
    start: Number(match[1]) * 60 + Number(match[2]),
    end: Number(match[3]) * 60 + Number(match[4]),
  };
}

function inTimeWindow(windowRange, minutes) {
  if (windowRange.end > windowRange.start) {
    return minutes >= windowRange.start && minutes < windowRange.end;
  }
  return minutes >= windowRange.start || minutes < windowRange.end;
}

function quoteFromCatalogEntry(entry, minutes) {
  const tables = Array.isArray(entry.priceTables) && entry.priceTables.length > 0
    ? entry.priceTables
    : entry.priceTable ? [entry.priceTable] : [];
  const table = tables.find(candidate => candidate && String(candidate.billingType).toLowerCase() === 'token');
  if (table === undefined) return null;
  const quotes = [];
  for (const row of Array.isArray(table.rows) ? table.rows : []) {
    for (const slot of Array.isArray(row.timePrices) ? row.timePrices : []) {
      const cell = slot && slot.cell;
      if (!cell) continue;
      const input = parsePriceNumber(cell.inputPrice);
      const output = parsePriceNumber(cell.outputPrice);
      if (input === null || output === null) continue;
      quotes.push({
        window: String(slot.timeLabel ?? '').trim(),
        windowRange: parseTimeWindow(slot.timeLabel),
        input,
        output,
        cacheRead: parsePriceNumber(cell.cacheReadPrice) ?? 0,
        cacheWrite: parsePriceNumber(cell.cacheWritePrice) ?? 0,
      });
    }
  }
  if (quotes.length === 0) return null;
  return quotes.find(quote => quote.windowRange !== null && inTimeWindow(quote.windowRange, minutes)) ?? quotes[0];
}

function timeZoneHour(timeZone) {
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hour12: false });
  } catch {
    throw new Error('invalid time zone');
  }
  const part = formatter.formatToParts(new Date()).find(item => item.type === 'hour');
  const hour = Number(part && part.value);
  if (!Number.isFinite(hour)) throw new Error('invalid hour');
  return ((hour % 24) + 24) % 24;
}

function tokenizeBillingExpression(expression) {
  const tokens = [];
  let index = 0;
  while (index < expression.length) {
    const character = expression[index];
    if (/\s/u.test(character)) {
      index += 1;
      continue;
    }
    if (character === '"' || character === "'") {
      let value = '';
      index += 1;
      while (index < expression.length && expression[index] !== character) {
        if (expression[index] === '\\') {
          index += 1;
          value += expression[index] ?? '';
        } else {
          value += expression[index];
        }
        index += 1;
      }
      if (index >= expression.length) throw new Error('unterminated string');
      index += 1;
      tokens.push({ type: 'string', value });
      continue;
    }
    if (/[0-9.]/u.test(character)) {
      const match = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)/u.exec(expression.slice(index));
      if (match === null) throw new Error('invalid number');
      tokens.push({ type: 'number', value: Number(match[0]) });
      index += match[0].length;
      continue;
    }
    if (/[A-Za-z_]/u.test(character)) {
      const match = /^[A-Za-z_][A-Za-z0-9_]*/u.exec(expression.slice(index));
      tokens.push({ type: 'identifier', value: match[0] });
      index += match[0].length;
      continue;
    }
    const two = expression.slice(index, index + 2);
    if (['&&', '||', '==', '!=', '>=', '<='].includes(two)) {
      tokens.push({ type: 'operator', value: two });
      index += 2;
      continue;
    }
    if ('+-*/?:(),><'.includes(character)) {
      tokens.push({ type: 'operator', value: character });
      index += 1;
      continue;
    }
    throw new Error('unsupported billing expression token');
  }
  return tokens;
}

function toBillingNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
}

function billingTruthy(value) {
  return Boolean(value);
}

/** Parse and evaluate one provider billing expression without executing its text as code. */
function evaluateBillingValue(expression, variables) {
  const tokens = tokenizeBillingExpression(expression);
  let index = 0;
  const peek = () => tokens[index];
  const consume = (operator) => {
    const token = peek();
    if (token && token.type === 'operator' && token.value === operator) {
      index += 1;
      return true;
    }
    return false;
  };
  const callFunction = (name, args) => {
    if (name === 'hour') {
      const timeZone = typeof args[0] === 'string' && args[0] !== '' ? args[0] : 'UTC';
      return timeZoneHour(timeZone);
    }
    if (name === 'tier') {
      if (args.length < 2) throw new Error('tier needs a name and an amount');
      return args[1];
    }
    throw new Error('unsupported billing function');
  };
  function parsePrimary() {
    const token = peek();
    if (token === undefined) throw new Error('unexpected end of billing expression');
    if (token.type === 'number' || token.type === 'string') {
      index += 1;
      return token.value;
    }
    if (token.type === 'identifier') {
      index += 1;
      if (token.value === 'true') return true;
      if (token.value === 'false') return false;
      if (consume('(')) {
        const args = [];
        if (!consume(')')) {
          for (;;) {
            args.push(parseConditional());
            if (consume(')')) break;
            if (!consume(',')) throw new Error('expected argument delimiter');
          }
        }
        return callFunction(token.value, args);
      }
      if (Object.hasOwn(variables, token.value)) return variables[token.value];
      throw new Error('unknown billing variable');
    }
    if (consume('(')) {
      const value = parseConditional();
      if (!consume(')')) throw new Error('expected closing parenthesis');
      return value;
    }
    throw new Error('unexpected billing expression token');
  }
  function parseUnary() {
    if (consume('-')) return -toBillingNumber(parseUnary());
    if (consume('+')) return toBillingNumber(parseUnary());
    if (consume('!')) return !billingTruthy(parseUnary());
    return parsePrimary();
  }
  function parseMultiplicative() {
    let value = parseUnary();
    for (;;) {
      if (consume('*')) value = toBillingNumber(value) * toBillingNumber(parseUnary());
      else if (consume('/')) {
        const divisor = toBillingNumber(parseUnary());
        value = divisor === 0 ? Number.NaN : toBillingNumber(value) / divisor;
      } else return value;
    }
  }
  function parseAdditive() {
    let value = parseMultiplicative();
    for (;;) {
      if (consume('+')) value = toBillingNumber(value) + toBillingNumber(parseMultiplicative());
      else if (consume('-')) value = toBillingNumber(value) - toBillingNumber(parseMultiplicative());
      else return value;
    }
  }
  function parseRelational() {
    let value = parseAdditive();
    for (;;) {
      if (consume('>=')) value = toBillingNumber(value) >= toBillingNumber(parseAdditive());
      else if (consume('<=')) value = toBillingNumber(value) <= toBillingNumber(parseAdditive());
      else if (consume('>')) value = toBillingNumber(value) > toBillingNumber(parseAdditive());
      else if (consume('<')) value = toBillingNumber(value) < toBillingNumber(parseAdditive());
      else return value;
    }
  }
  function parseEquality() {
    let value = parseRelational();
    for (;;) {
      if (consume('==')) value = toBillingNumber(value) === toBillingNumber(parseRelational());
      else if (consume('!=')) value = toBillingNumber(value) !== toBillingNumber(parseRelational());
      else return value;
    }
  }
  function parseLogicalAnd() {
    let value = parseEquality();
    while (consume('&&')) {
      const right = parseEquality();
      value = billingTruthy(value) && billingTruthy(right);
    }
    return value;
  }
  function parseLogicalOr() {
    let value = parseLogicalAnd();
    while (consume('||')) {
      const right = parseLogicalAnd();
      value = billingTruthy(value) || billingTruthy(right);
    }
    return value;
  }
  function parseConditional() {
    const condition = parseLogicalOr();
    if (!consume('?')) return condition;
    const whenTrue = parseConditional();
    if (!consume(':')) throw new Error('expected ternary colon');
    const whenFalse = parseConditional();
    return billingTruthy(condition) ? whenTrue : whenFalse;
  }
  const result = parseConditional();
  if (index !== tokens.length) throw new Error('trailing billing expression tokens');
  return result;
}

/** Convert a new-api billing expression into per-unit p/c/cr/cw coefficients. */
export function evaluateBillingExpression(expression) {
  if (typeof expression !== 'string' || expression.trim() === '') return null;
  const variables = { p: 0, c: 0, cr: 0, cw: 0 };
  try {
    const coefficientFor = (name) => {
      const value = evaluateBillingValue(expression, { ...variables, [name]: 1 });
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
    };
    const input = coefficientFor('p');
    const output = coefficientFor('c');
    const cacheRead = coefficientFor('cr');
    const cacheWrite = coefficientFor('cw');
    if (input === null || output === null || cacheRead === null || cacheWrite === null) return null;
    return { input, output, cacheRead, cacheWrite };
  } catch {
    return null;
  }
}

function displayCurrency(status) {
  const data = status && status.data;
  if (!data || typeof data !== 'object') return null;
  const type = String(data.quota_display_type ?? '').trim().toUpperCase();
  if (type === 'USD' || type === '') return { currency: 'USD', factor: 1 };
  if (type === 'CNY' || type === 'RMB') {
    const factor = Number(data.price);
    return Number.isFinite(factor) && factor > 0 ? { currency: 'CNY', factor } : null;
  }
  return null;
}

/** Common new-api/one-api public pricing endpoints on the provider's own origin. */
async function fetchNewApiPrice(origin, model, signal) {
  const [pricingResult, statusResult] = await Promise.allSettled([
    fetchJson(`${origin}/api/pricing`, signal),
    fetchJson(`${origin}/api/status`, signal),
  ]);
  if (pricingResult.status !== 'fulfilled' || statusResult.status !== 'fulfilled') return null;
  const pricing = pricingResult.value;
  const status = statusResult.value;
  if (!pricing || pricing.success === false || !Array.isArray(pricing.data)) return null;
  const lowerModel = model.toLowerCase();
  const entry = pricing.data.find(item => item && typeof item.model_name === 'string'
    && (item.model_name === model || item.model_name.toLowerCase() === lowerModel));
  if (entry === undefined) return null;
  if (entry.quota_type !== undefined && Number(entry.quota_type) !== 0) return null;
  const currency = displayCurrency(status);
  if (currency === null) return null;

  const billingBase = evaluateBillingExpression(entry.billing_expr);
  let input;
  let output;
  let cacheRead;
  let cacheWrite = 0;
  if (billingBase !== null) {
    input = billingBase.input;
    output = billingBase.output;
    cacheRead = billingBase.cacheRead;
    cacheWrite = billingBase.cacheWrite;
  } else {
    const modelRatio = Number(entry.model_ratio);
    const completionRatio = Number(entry.completion_ratio);
    if (!Number.isFinite(modelRatio) || modelRatio < 0
      || !Number.isFinite(completionRatio) || completionRatio < 0) return null;
    const groupRatioRaw = pricing.group_ratio && Number(pricing.group_ratio.default);
    const groupRatio = Number.isFinite(groupRatioRaw) && groupRatioRaw > 0 ? groupRatioRaw : 1;
    input = modelRatio * 2 * groupRatio;
    output = input * completionRatio;
    const cacheRatio = Number(entry.cache_ratio);
    cacheRead = Number.isFinite(cacheRatio) && cacheRatio >= 0 ? input * cacheRatio : 0;
  }
  return {
    model: entry.model_name,
    currency: currency.currency,
    input: input * currency.factor,
    output: output * currency.factor,
    cacheRead: cacheRead * currency.factor,
    cacheWrite: cacheWrite * currency.factor,
  };
}

/**
 * Some gateways publish their model directory on a separate public catalog
 * origin instead of serving `/api/pricing` themselves. The catalog entry may
 * carry time-window prices; select the current local window.
 */
async function fetchPublicCatalogPrice(model, signal) {
  const url = new URL('https://wlaicloud.com/app-api/fc/portal/model-service/models');
  url.searchParams.set('pageNo', '1');
  url.searchParams.set('pageSize', '20');
  url.searchParams.set('keyword', model);
  const payload = await fetchJson(url.toString(), signal);
  if (!payload || payload.code !== 0 || !payload.data || !Array.isArray(payload.data.list)) return null;
  const lowerModel = model.toLowerCase();
  const entry = payload.data.list.find(item => item && typeof item.name === 'string'
    && item.name.toLowerCase() === lowerModel);
  if (entry === undefined) return null;
  const now = new Date();
  const quote = quoteFromCatalogEntry(entry, now.getHours() * 60 + now.getMinutes());
  if (quote === null) return null;
  return {
    model: entry.name,
    currency: 'CNY',
    input: quote.input,
    output: quote.output,
    cacheRead: quote.cacheRead,
    cacheWrite: quote.cacheWrite,
    ...(quote.window === '' ? {} : { window: quote.window }),
  };
}

async function fetchOpenRouterPrice(origin, model, signal) {
  const payload = await fetchJson(`${origin}/api/v1/models`, signal);
  const list = payload && Array.isArray(payload.data) ? payload.data : [];
  const lowerModel = model.toLowerCase();
  let entry = list.find(item => item && item.id === model);
  if (entry === undefined) entry = list.find(item => item && typeof item.id === 'string' && item.id.toLowerCase() === lowerModel);
  if (entry === undefined) {
    const matches = list.filter(item => item && typeof item.id === 'string'
      && item.id.toLowerCase().endsWith(`/${lowerModel}`));
    if (matches.length === 1) entry = matches[0];
  }
  if (!entry || !entry.pricing) return null;
  const prompt = Number(entry.pricing.prompt);
  const completion = Number(entry.pricing.completion);
  if (!Number.isFinite(prompt) || prompt < 0 || !Number.isFinite(completion) || completion < 0) return null;
  const cacheRead = Number(entry.pricing.input_cache_read ?? 0);
  const cacheWrite = Number(entry.pricing.input_cache_write ?? 0);
  return {
    model: entry.id,
    currency: 'USD',
    input: prompt * 1000000,
    output: completion * 1000000,
    cacheRead: Number.isFinite(cacheRead) && cacheRead >= 0 ? cacheRead * 1000000 : 0,
    cacheWrite: Number.isFinite(cacheWrite) && cacheWrite >= 0 ? cacheWrite * 1000000 : 0,
  };
}

function providerBaseURL(ctx, provider) {
  const llm = ctx.get('llm');
  const entries = llm && typeof llm.listConfigurableProviders === 'function'
    ? llm.listConfigurableProviders() : [];
  const entry = Array.isArray(entries) ? entries.find(item => item.provider === provider) : undefined;
  let baseURL = entry?.defaultBaseURL;
  let descriptors = [];
  try {
    const settings = ctx.get('settings');
    descriptors = settings && typeof settings.describe === 'function'
      ? settings.describe({ redactSecrets: true }) : [];
  } catch {
    descriptors = [];
  }
  if (Array.isArray(descriptors)) {
    let descriptor = entry?.settingsNs === undefined
      ? undefined : descriptors.find(item => item.ns === entry.settingsNs);
    if (descriptor === undefined) {
      descriptor = descriptors.find(item => item.value && typeof item.value === 'object'
        && item.value.providers && Object.hasOwn(item.value.providers, provider));
    }
    if (descriptor !== undefined) {
      let value = descriptor.value;
      for (const segment of entry?.settingsPath ?? []) {
        value = value && typeof value === 'object' ? value[segment] : undefined;
      }
      if (value && typeof value === 'object' && typeof value.baseURL === 'string') baseURL = value.baseURL;
    }
    if (typeof baseURL !== 'string') {
      for (const item of descriptors) {
        const profiles = item.value && typeof item.value === 'object' ? item.value.providers : undefined;
        const profile = profiles && typeof profiles === 'object' ? profiles[provider] : undefined;
        if (profile && typeof profile === 'object' && typeof profile.baseURL === 'string') {
          baseURL = profile.baseURL;
          break;
        }
      }
    }
  }
  return typeof baseURL === 'string' && baseURL.trim() !== '' ? baseURL.trim() : null;
}

async function fetchProviderPrice(baseURL, provider, model, signal) {
  let endpoint;
  try {
    endpoint = new URL(baseURL);
  } catch {
    return null;
  }
  if (endpoint.protocol !== 'http:' && endpoint.protocol !== 'https:') return null;
  const host = endpoint.hostname.toLowerCase();
  if (host === 'model.wlaicloud.com' || host === 'wlaicloud.com' || host.endsWith('.wlaicloud.com')) {
    const catalog = await fetchPublicCatalogPrice(model, signal);
    if (catalog !== null) return catalog;
  }
  if (host === 'openrouter.ai' || host === 'www.openrouter.ai') {
    const openRouter = await fetchOpenRouterPrice(endpoint.origin, model, signal);
    if (openRouter !== null) return openRouter;
  }
  void provider;
  return fetchNewApiPrice(endpoint.origin, model, signal);
}

async function handlePriceRequest(ctx, request) {
  const url = new URL(request.url, 'http://localhost');
  const provider = (url.searchParams.get('provider') ?? '').trim();
  const model = (url.searchParams.get('model') ?? '').trim();
  if (provider === '' || model === '' || provider.length > 200 || model.length > 300) {
    return jsonResponse({ ok: false, reason: 'invalid-request' }, 400);
  }
  const baseURL = providerBaseURL(ctx, provider);
  if (baseURL === null) return jsonResponse({ ok: false, reason: 'provider-unavailable' });
  const controller = new AbortController();
  const timer = setTimeout(() => { controller.abort(); }, PRICE_TIMEOUT_MS);
  try {
    const quote = await fetchProviderPrice(baseURL, provider, model, controller.signal);
    return quote === null
      ? jsonResponse({ ok: false, reason: 'price-unavailable' })
      : jsonResponse({ ok: true, quote });
  } catch {
    return jsonResponse({ ok: false, reason: 'fetch-failed' });
  } finally {
    clearTimeout(timer);
  }
}

/** Register the projection and the Host-side public price lookup; disposal follows the plugin fiber. */
export async function apply(ctx) {
  await ctx.sessionProjections.register(tokenUsageByModelProjection);
  // 只硬依赖 connection；llm / settings 为可选，缺失时 providerBaseURL 优雅降级。
  ctx.inject(['connection'], (child) => {
    child.effect(() => child.connection.fetch.register({
      path: PRICE_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => handlePriceRequest(child, request),
    }), 'token-usage: public price lookup route');
  });
}
