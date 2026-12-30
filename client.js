window.__ModuleLoader__.load({
  id: '@local/dsh-token-usage',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useLayoutEffect, useRef, useState } = React;

    const NS = 'tokenUsage';
    const PANEL_WIDTH = 360;
    const PANEL_GAP = 8;
    const VIEWPORT_MARGIN = 12;
    const PRICE_STORAGE_KEY = 'dsh-token-usage.prices.v1';
    const HIDDEN_STORAGE_KEY = 'dsh-token-usage.hidden-models.v1';
    const PRICE_ROUTE = 'api/token-usage/prices';
    const PRICE_FETCH_TIMEOUT_MS = 20000;
    const DEFAULT_CURRENCY = 'CNY';
    const CURRENCIES = [DEFAULT_CURRENCY, 'USD'];
    const RATE_FIELDS = ['input', 'cacheRead', 'cacheWrite', 'output'];
    const PRICE_FIELDS = [
      ['input', 'price.input'],
      ['cacheRead', 'price.cacheRead'],
      ['cacheWrite', 'price.cacheWrite'],
      ['output', 'price.output'],
    ];

    const zh = {
      title: 'Token 用量',
      uncachedInput: '未缓存输入',
      cacheRead: '缓存读取',
      cacheWrite: '缓存写入',
      output: '输出',
      cacheHit: '命中 {percent}%',
      context: '上下文',
      system: '系统提示词',
      tools: '工具定义',
      messages: '对话消息',
      models: '模型明细',
      currentModel: '当前选择',
      count: '{count} tok',
      thousand: '{value}K',
      million: '{value}M',
      approx: '~{count}',
      groupSeparator: ',',
      'trigger.locale': 'zh-CN',
      'trigger.aria': '本次会话的 Token 用量为 {total}。点击查看输入、输出、缓存和预估费用。',
      'trigger.close': '收起本次会话的 Token 用量明细',
      'context.aria': '上下文已用 {percent}%',
      'context.used': '{used} / {window}',
      note: '仅统计当前会话，输出含推理 Token。',
      'price.set': '设置价格',
      'price.edit': '编辑价格',
      'price.unset': '未定价',
      'price.total': '预估费用',
      'price.modelCost': '模型费用',
      'price.input': '输入',
      'price.cacheRead': '缓存读取（命中）',
      'price.cacheWrite': '缓存写入',
      'price.output': '输出',
      'price.currency': '计价币种',
      'price.perMillion': '{currency} / 百万 Token',
      'price.fetch': '获取第三方报价',
      'price.fetching': '正在获取…',
      'price.fetchConfirm': '确认覆盖并获取',
      'price.fetchConfirmNotice': '当前表单已有数值，再次点击将用第三方参考价覆盖。',
      'price.save': '保存',
      'price.cancel': '取消',
      'price.clear': '清除价格',
      'price.sourceFetched': '当前为第三方公开价目表参考价，修改后按手动价格保存。',
      'price.sourceFetchedShort': '第三方参考价',
      'price.sourceManual': '输入和输出必填，缓存单价留空按 0 计。',
      'price.fetchApplied': '已填入第三方参考价（{model}），未列出的缓存项按 0 计；确认后点击保存。',
      'price.fetchAppliedWindow': '已填入第三方参考价（{model}，{window} 时段），未列出的缓存项按 0 计；确认后点击保存。',
      'price.fetchMissing': '未能从当前提供方的公开价目表获取该模型报价，请手动填写。',
      'price.fetchFailed': '获取第三方报价失败，请检查网络后重试，或手动填写。',
      'price.invalid': '请填写输入和输出单价（大于等于 0 的数字）；缓存读取和缓存写入留空按 0 计。',
      'price.storageFailed': '无法保存价格设置，请检查浏览器本地存储是否可用。',
      'price.incomplete': '还有 {count} 个模型未设置价格，暂不合计。',
      'price.mixed': '不同模型使用了不同币种，暂不合并合计。',
      'price.hint': '可手动定价或获取第三方参考价。',
      'price.removeModel': '从明细中删除 {model}',
      'price.confirmDelete': '从本次会话明细中删除？单价、用量和费用均保留。',
      'price.confirmDeleteAction': '确认删除',
      'price.hiddenModels': '已移除 {count} 个模型，仍计入合计',
      'price.restoreHidden': '恢复',
      'price.deleteFailed': '无法保存列表更改，请检查本地存储是否可用。',
      'price.note': '费用以账单为准。',
      'price.rates': '单价明细',
      'price.currencyUSD': '美元 (USD)',
      'price.currencyCNY': '人民币 (CNY)',
    };

    const en = {
      title: 'Token usage',
      uncachedInput: 'Uncached input',
      cacheRead: 'Cached input',
      cacheWrite: 'Cache write',
      output: 'Output',
      cacheHit: '{percent}% hit',
      context: 'Context',
      system: 'System prompt',
      tools: 'Tool definitions',
      messages: 'Messages',
      models: 'By model',
      currentModel: 'Selected',
      count: '{count} tok',
      thousand: '{value}K',
      million: '{value}M',
      approx: '~{count}',
      groupSeparator: ',',
      'trigger.locale': 'en-US',
      'trigger.aria': 'Token usage for this session: {total}. View input, output, cache usage and estimated costs.',
      'trigger.close': 'Close token usage details for this session',
      'context.aria': 'Context used {percent}%',
      'context.used': '{used} / {window}',
      note: 'This session only. Output includes reasoning tokens.',
      'price.set': 'Set price',
      'price.edit': 'Edit price',
      'price.unset': 'No price',
      'price.total': 'Estimated total',
      'price.modelCost': 'Model cost',
      'price.input': 'Input',
      'price.cacheRead': 'Cached input (hit)',
      'price.cacheWrite': 'Cache write',
      'price.output': 'Output',
      'price.currency': 'Currency',
      'price.perMillion': '{currency} / 1M tokens',
      'price.fetch': 'Fetch third-party price',
      'price.fetching': 'Fetching…',
      'price.fetchConfirm': 'Overwrite with fetch',
      'price.fetchConfirmNotice': 'The form already has values. Click again to replace them with the third-party quote.',
      'price.save': 'Save',
      'price.cancel': 'Cancel',
      'price.clear': 'Clear price',
      'price.sourceFetched': 'Values come from a third-party public price list; edit before saving to store manual prices.',
      'price.sourceFetchedShort': 'Third-party quote',
      'price.sourceManual': 'Manual entry; input and output are required, and blank cache prices count as 0.',
      'price.fetchApplied': 'Filled in the third-party quote ({model}); unlisted cache prices are 0. Review and click Save.',
      'price.fetchAppliedWindow': 'Filled in the third-party quote ({model}, {window}); unlisted cache prices are 0. Review and click Save.',
      'price.fetchMissing': 'Could not get this model from the provider’s public price list. Enter the price manually.',
      'price.fetchFailed': 'Could not fetch the third-party quote. Check your network or enter prices manually.',
      'price.invalid': 'Enter non-negative input and output prices; blank cache read/write prices count as 0.',
      'price.storageFailed': 'Could not save prices. Check that browser local storage is available.',
      'price.incomplete': '{count} model(s) have no price, so no total is shown.',
      'price.mixed': 'Models use different currencies, so no combined total is shown.',
      'price.hint': 'Enter prices or fetch a third-party quote to estimate costs.',
      'price.removeModel': 'Remove {model} from the list',
      'price.confirmDelete': 'Remove this model from this session’s list? Saved prices, usage and cost totals stay unchanged.',
      'price.confirmDeleteAction': 'Remove',
      'price.hiddenModels': 'Removed models ({count}) still count toward totals',
      'price.restoreHidden': 'Restore',
      'price.deleteFailed': 'Could not save the list changes. Check browser local storage.',
      'price.note': 'Estimated costs are not a bill.',
      'price.rates': 'Unit prices',
      'price.currencyUSD': 'US dollar (USD)',
      'price.currencyCNY': 'Chinese yuan (CNY)',
    };

    const CSS = `
.dsh-tu-root { display: inline-flex; flex: none; }
.dsh-tu-trigger {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; flex: none;
  height: 28px; padding: 0 10px; border: 0; border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-secondary);
  font-family: inherit; font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  font-weight: 400; font-variant-numeric: tabular-nums; line-height: 20px; white-space: nowrap;
  cursor: pointer;
}
.dsh-tu-trigger:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-tu-trigger-value { font-weight: 500; color: var(--dsw-alias-label-primary); }
.dsh-tu-trigger .dsh-tu-chevron { margin: 0 2px 2px; transform: rotate(45deg); }
.dsh-tu-trigger[aria-expanded='true'] .dsh-tu-chevron { margin: 2px 2px 0; transform: rotate(225deg); }
.dsh-tu-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-active);
  color: var(--dsw-alias-label-primary);
}
@media (hover: hover) {
  .dsh-tu-trigger:hover {
    background: var(--dsw-alias-interactive-bg-active);
    color: var(--dsw-alias-label-primary);
  }
}
.dsh-tu-icon { display: block; width: 14px; height: 14px; flex: none; }
.dsh-tu-panel {
  position: fixed; z-index: 1100; box-sizing: border-box;
  width: min(360px, calc(100vw - 24px));
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain;
  padding: 16px; border: 0; font-variant-numeric: tabular-nums;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  box-shadow: var(--dsw-elevation-prominent, 0 0 0 1px var(--dsw-alias-border-l1));
  font-family: inherit; font-size: 12px; line-height: 18px;
  color: var(--dsw-alias-label-secondary); cursor: default;
}
.dsh-tu-head, .dsh-tu-section-head, .dsh-tu-model-head, .dsh-tu-model-meta, .dsh-tu-editor-actions {
  display: flex; align-items: center; justify-content: space-between; gap: 8px 12px;
}
.dsh-tu-head { flex-wrap: wrap; margin-bottom: 12px; }
.dsh-tu-head-cost { text-align: right; margin-left: auto; }
.dsh-tu-head-label { display: flex; align-items: center; gap: 4px; }
.dsh-tu-head-value {
  color: var(--dsw-alias-label-primary); margin-top: 2px; overflow-wrap: anywhere;
  font-size: var(--dsw-font-l-20-font-size, 20px); line-height: var(--dsw-font-l-20-line-height, 28px);
  font-weight: var(--dsw-font-l-20-font-weight, 500);
}
.dsh-tu-rows {
  display: grid; grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px 12px; margin: 0;
}
.dsh-tu-panel dt, .dsh-tu-panel dd { min-width: 0; margin: 0; }
.dsh-tu-panel dd { color: var(--dsw-alias-label-primary); }
.dsh-tu-rows dd { text-align: right; }
.dsh-tu-hit {
  display: inline-block; margin-left: 6px; padding: 0 6px;
  border-radius: var(--dsw-radius-xs, 4px); background: var(--dsw-alias-interactive-bg-hover);
  font-size: 11px; line-height: 16px; white-space: nowrap;
}
.dsh-tu-section, .dsh-tu-note {
  margin: 14px 0 0; padding-top: 12px; border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-tu-section-head, .dsh-tu-model-name {
  color: var(--dsw-alias-label-primary); font-size: var(--dsh-content-font-size-secondary, 13px);
  font-weight: 500;
}
.dsh-tu-section-head { flex-wrap: wrap; }
.dsh-tu-figures { margin-right: auto; font-size: 12px; font-weight: 400; color: var(--dsw-alias-label-secondary); }
.dsh-tu-bar {
  height: 6px; margin: 8px 0 0; border-radius: 999px;
  background: var(--dsw-alias-border-l2); overflow: hidden;
}
.dsh-tu-bar-fill { height: 100%; border-radius: inherit; background: var(--dsw-alias-brand-primary); }
.dsh-tu-breakdown {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 10px 0 0;
  text-align: center;
}
.dsh-tu-breakdown > :first-child { text-align: left; }
.dsh-tu-breakdown > :last-child { text-align: right; }
.dsh-tu-breakdown dt { font-size: 11px; line-height: 16px; }
.dsh-tu-models { list-style: none; margin: 0; padding: 0; }
.dsh-tu-model + .dsh-tu-model {
  margin-top: 10px; padding-top: 10px; border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.dsh-tu-model-title { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.dsh-tu-model-actions { display: inline-flex; align-items: center; flex: none; gap: 4px; }
.dsh-tu-confirm { margin-top: 8px; scroll-margin-block: 16px; }
.dsh-tu-confirm .dsh-tu-editor-actions { margin-top: 8px; }
.dsh-tu-hidden { font-size: 11px; }
.dsh-tu-models + .dsh-tu-hidden { margin-top: 12px; }
.dsh-tu-hidden summary { cursor: pointer; line-height: 24px; }
.dsh-tu-hidden summary:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); }
.dsh-tu-hidden-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; }
.dsh-tu-hidden-row span { min-width: 0; overflow-wrap: anywhere; }
.dsh-tu-model-name, .dsh-tu-model-meta { min-width: 0; overflow-wrap: anywhere; }
.dsh-tu-current {
  display: inline-flex; align-items: center; padding: 0 6px; border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-secondary);
  font-size: 10px; font-weight: 500; line-height: 16px; white-space: nowrap;
}
.dsh-tu-model-cost { color: var(--dsw-alias-label-primary); font-weight: 500; }
.dsh-tu-model-meta { margin-top: 4px; flex-wrap: wrap; }
.dsh-tu-model-meta > span + span { white-space: nowrap; margin-left: auto; }
.dsh-tu-rates .dsh-tu-model-meta { list-style: none; }
.dsh-tu-rates summary {
  box-sizing: border-box; min-height: 24px; cursor: pointer;
  margin: 4px -6px 0; padding: 2px 6px; border-radius: 6px;
}
.dsh-tu-rates summary::-webkit-details-marker { display: none; }
.dsh-tu-rates .dsh-tu-rows { margin-top: 6px; gap: 4px 8px; }
.dsh-tu-rate-unit { margin-top: 8px; font-size: 11px; }
.dsh-tu-models + .dsh-tu-message { margin-top: 8px; }
.dsh-tu-rates summary:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-tu-disclosure { display: inline-flex; align-items: center; gap: 5px; }
.dsh-tu-chevron {
  box-sizing: border-box; width: 6px; height: 6px; flex: none;
  border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor;
  transform: rotate(-45deg); transition: transform 120ms ease;
}
.dsh-tu-rates[open] .dsh-tu-chevron { transform: rotate(45deg); }
@media (prefers-reduced-motion: reduce) {
  .dsh-tu-chevron { transition: none; }
}
@media (hover: hover) {
  .dsh-tu-rates summary:hover { background: var(--dsw-alias-interactive-bg-hover); }
  .dsh-tu-rates summary:hover > span:last-child { color: var(--dsw-alias-label-primary); }
}
.dsh-tu-editor {
  display: flex; flex-direction: column; gap: 10px; margin-top: 10px; padding: 12px; scroll-margin-block: 16px;
  border: 0; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-tu-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dsh-tu-editor .dsh-tu-currency { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }
.dsh-tu-currency select { max-width: 60%; }
.dsh-tu-editor-actions { flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.dsh-tu-editor-actions .dsh-tu-clear {
  margin-right: auto; border-color: transparent; background: transparent;
  color: var(--dsw-alias-state-error-primary);
}
.dsh-tu-field {
  display: flex; flex-direction: column; gap: 4px; min-width: 0;
  color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 15px;
}
.dsh-tu-field input, .dsh-tu-field select {
  width: 100%; box-sizing: border-box; min-height: 30px; padding: 5px 8px;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12px; line-height: 18px;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.dsh-tu-field input[type='number'] { appearance: textfield; -moz-appearance: textfield; }
.dsh-tu-field input[type='number']::-webkit-outer-spin-button,
.dsh-tu-field input[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none; margin: 0;
}
.dsh-tu-field input:focus-visible, .dsh-tu-field select:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px;
}
.dsh-tu-field input:disabled, .dsh-tu-field select:disabled { opacity: 0.6; cursor: default; }
.dsh-tu-editor-note { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 15px; }
.dsh-tu-button {
  box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  min-height: 28px; padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12px; line-height: 16px; cursor: pointer; flex: none;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.dsh-tu-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-tu-button:disabled { opacity: 0.5; cursor: default; }
@media (hover: hover) {
  .dsh-tu-button:not(.dsh-tu-button-primary):hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .dsh-tu-button-primary:hover:not(:disabled) { opacity: 0.85; }
  .dsh-tu-edit:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .dsh-tu-editor > .dsh-tu-button:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
  }
  .dsh-tu-editor-actions .dsh-tu-clear:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-state-error-primary);
  }
}
.dsh-tu-button-primary {
  border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-inverted);
}
.dsh-tu-edit {
  min-height: 24px; padding: 2px 8px; border-radius: 8px;
  border-color: var(--dsw-alias-border-l2); background: transparent;
  color: var(--dsw-alias-label-primary); font-size: 11px; line-height: 16px;
}
.dsh-tu-button.dsh-tu-delete {
  width: 24px; min-height: 24px; padding: 0; border-color: transparent;
  background: transparent; color: var(--dsw-alias-label-secondary);
}
.dsh-tu-button.dsh-tu-delete:is(:hover, :focus-visible, [aria-expanded='true']), .dsh-tu-button.dsh-tu-remove {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-tu-editor > .dsh-tu-button {
  width: 100%; border-color: var(--dsw-alias-border-l1);
  background: transparent; color: var(--dsw-alias-label-secondary);
}
.dsh-tu-message { margin: 0; font-size: 11px; line-height: 15px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dsh-tu-message-success { color: var(--dsw-alias-state-success-primary); }
.dsh-tu-message-warn { color: var(--dsw-alias-state-warn-primary); }
.dsh-tu-message-error { color: var(--dsw-alias-state-error-primary); }
.dsh-tu-note {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 16px;
}
@media (max-width: 767px) {
  .dsh-tu-trigger-value { display: none; }
  .dsh-tu-trigger { padding: 0 8px; gap: 4px; }
}
`;

    function TokenIcon() {
      return h('svg', {
        className: 'dsh-tu-icon',
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        'aria-hidden': true,
        focusable: 'false',
      },
      h('rect', { x: 2.5, y: 10, width: 11, height: 2.2, rx: 1.1, fill: 'currentColor' }),
      h('rect', { x: 2.5, y: 6.9, width: 8, height: 2.2, rx: 1.1, fill: 'currentColor', opacity: 0.78 }),
      h('rect', { x: 2.5, y: 3.8, width: 5, height: 2.2, rx: 1.1, fill: 'currentColor', opacity: 0.55 }));
    }

    function TrashIcon() {
      return h('svg', {
        className: 'dsh-tu-icon',
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        'aria-hidden': true,
        focusable: 'false',
      },
      h('path', {
        d: 'M3 4.5h10M6.1 4.5V3.2h3.8v1.3M4.5 4.5l.6 8.2h5.8l.6-8.2M6.6 6.7v4M9.4 6.7v4',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }));
    }

    // 标题栏按界面语言缩写数字，明细面板保留原有的 K/M 单位。
    const triggerFormats = {
      'zh-CN': new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumSignificantDigits: 4 }),
      'en-US': new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 4 }),
    };

    function formatCompact(value, t) {
      const scaled = (candidate) => candidate >= 100
        ? String(Math.round(candidate))
        : String(Math.round(candidate * 10) / 10);
      if (value < 1000) return String(value);
      if (value < 1000000) return t('thousand', { value: scaled(value / 1000) });
      return t('million', { value: scaled(value / 1000000) });
    }

    function formatExact(value, t) {
      const digits = String(Math.max(0, Math.round(value)));
      const groups = [];
      for (let end = digits.length; end > 0; end -= 3) {
        groups.unshift(digits.slice(Math.max(0, end - 3), end));
      }
      return groups.join(t('groupSeparator'));
    }

    function cacheHitPercent(cacheReadTokens, billedInputTokens) {
      if (!(billedInputTokens > 0)) return null;
      if (cacheReadTokens <= 0) return '0';
      if (cacheReadTokens >= billedInputTokens) return '100';
      const percent = cacheReadTokens / billedInputTokens * 100;
      const rounded = Math.round(percent);
      if (rounded < 100) return String(rounded);
      // A partial hit must never read as a full hit.
      return (Math.floor(percent * 10) / 10).toFixed(1).replace(/\.0$/, '');
    }

    function keyOf(provider, model) {
      return `${provider}\u0000${model}`;
    }

    function currencySymbol(currency) {
      return currency === 'CNY' ? '¥' : '$';
    }

    function formatCost(value, currency) {
      const symbol = currencySymbol(currency);
      if (!Number.isFinite(value)) return symbol + '—';
      if (value === 0) return symbol + '0.00';
      const abs = Math.abs(value);
      const digits = abs < 0.01 ? 6 : abs < 1 ? 4 : 2;
      let text = value.toFixed(digits);
      text = text.replace(/0+$/, '').replace(/\.$/, '');
      if (!text.includes('.')) text += '.00';
      else if (text.split('.')[1].length === 1) text += '0';
      return symbol + text;
    }

    function formatRate(value) {
      if (!Number.isFinite(value) || value === 0) return '0';
      const abs = Math.abs(value);
      const digits = abs >= 1 ? 2 : abs >= 0.1 ? 3 : abs >= 0.01 ? 4 : 6;
      return String(Number(value.toFixed(digits)));
    }

    function formatRateInput(value) {
      if (!Number.isFinite(value) || value === 0) return '0';
      const text = value.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
      return text === '' ? '0' : text;
    }

    function sanitizePriceEntry(entry) {
      if (entry === null || typeof entry !== 'object') return null;
      if (!CURRENCIES.includes(entry.currency)) return null;
      const result = {
        currency: entry.currency,
        source: entry.source === 'manual' ? 'manual' : 'fetched',
      };
      for (const field of RATE_FIELDS) {
        const value = entry[field];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
        result[field] = value;
      }
      return result;
    }

    function loadPriceEntries() {
      try {
        const raw = window.localStorage.getItem(PRICE_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || parsed.version !== 1
          || parsed.entries === null || typeof parsed.entries !== 'object') return {};
        const entries = {};
        for (const [key, value] of Object.entries(parsed.entries)) {
          const entry = sanitizePriceEntry(value);
          if (entry !== null) entries[key] = entry;
        }
        return entries;
      } catch {
        return {};
      }
    }

    function persistPriceEntries(entries) {
      try {
        window.localStorage.setItem(PRICE_STORAGE_KEY, JSON.stringify({ version: 1, entries }));
        return true;
      } catch {
        return false;
      }
    }

    function loadHiddenModels(storageKey) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || parsed.version !== 1
          || !Array.isArray(parsed.keys)) return [];
        return [...new Set(parsed.keys.filter(key => typeof key === 'string' && key !== ''))];
      } catch {
        return [];
      }
    }

    function persistHiddenModels(storageKey, keys) {
      try {
        if (keys.length) window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, keys }));
        else window.localStorage.removeItem(storageKey);
        return true;
      } catch {
        return false;
      }
    }

    async function fetchProviderQuote(provider, model) {
      // 与官方插件一致：同源根路径，避免在桌面端解析到 dsh-app:// 自定义协议。
      const url = new URL(`/${PRICE_ROUTE}`, document.baseURI);
      url.searchParams.set('provider', provider);
      url.searchParams.set('model', model);
      const controller = new AbortController();
      const timer = window.setTimeout(() => { controller.abort(); }, PRICE_FETCH_TIMEOUT_MS);
      try {
        const response = await window.fetch(url.toString(), {
          signal: controller.signal,
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        if (!payload || payload.ok !== true || !payload.quote) return null;
        return payload.quote;
      } finally {
        window.clearTimeout(timer);
      }
    }

    function costForModel(item, entry) {
      return (item.uncachedInputTokens * entry.input
        + item.cacheReadTokens * entry.cacheRead
        + item.cacheWriteTokens * entry.cacheWrite
        + item.outputTokens * entry.output) / 1000000;
    }

    function hasManualDraftValues(draft) {
      if (draft.currency !== DEFAULT_CURRENCY) return true;
      const text = field => String(draft[field] ?? '').trim();
      if (text('input') !== '' || text('cacheRead') !== '' || text('output') !== '') return true;
      const cacheWrite = Number(text('cacheWrite'));
      return Number.isFinite(cacheWrite) && cacheWrite !== 0;
    }

    function noticeClass(kind) {
      if (kind === 'error') return 'dsh-tu-message-error';
      if (kind === 'success') return 'dsh-tu-message-success';
      return 'dsh-tu-message-warn';
    }

    function row(key, label, value) {
      return h(React.Fragment, { key },
        h('dt', null, label),
        h('dd', null, value));
    }

    function TokenUsageAction(props) {
      // 切换会话时同步重建本地明细状态，防止上个会话的移除记录被写入新会话。
      return h(SessionUsage, { ...props, key: props.sessionId });
    }

    function SessionUsage(props) {
      const { useProjection, useDocumentPortal, t, sessionId } = props;
      const usage = useProjection('tokenUsage');
      const modelUsage = useProjection('tokenUsageByModel');
      const pressure = useProjection('contextPressure');
      const breakdown = useProjection('contextBreakdown');
      const selection = useProjection('modelSelection');
      const selectedProvider = selection && selection.next && typeof selection.next.provider === 'string'
        ? selection.next.provider : null;
      const selectedModel = selection && selection.next && typeof selection.next.model === 'string'
        ? selection.next.model : null;
      const selectedKey = selectedProvider !== null && selectedModel !== null
        ? keyOf(selectedProvider, selectedModel) : null;
      const [open, setOpen] = useState(false);
      const [position, setPosition] = useState(null);
      const [entries, setEntries] = useState(loadPriceEntries);
      const [editingKey, setEditingKey] = useState(null);
      const [draft, setDraft] = useState(null);
      const [priceNotice, setPriceNotice] = useState(null);
      const [fetching, setFetching] = useState(false);
      const [confirmFetch, setConfirmFetch] = useState(false);
      const [storageWarning, setStorageWarning] = useState(false);
      const hiddenStorageKey = `${HIDDEN_STORAGE_KEY}:${sessionId}`;
      const [hiddenKeys, setHiddenKeys] = useState(() => loadHiddenModels(hiddenStorageKey));
      const [pendingDeleteKey, setPendingDeleteKey] = useState(null);
      const [hiddenNotice, setHiddenNotice] = useState(null);
      const rootRef = useRef(null);
      const triggerRef = useRef(null);
      const panelRef = useRef(null);
      const editorRef = useRef(null);
      const deleteRef = useRef(null);
      const hiddenRef = useRef(null);
      const fetchRequestRef = useRef(0);
      const editButtonRefs = useRef(new Map());
      const Portal = useDocumentPortal();

      const billedInput = usage
        ? usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
        : 0;
      const total = usage ? billedInput + usage.outputTokens : 0;
      // 无用量时仍以零值渲染，避免入口在新建窗口/新会话中消失。
      const zeroUsage = {
        uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0,
      };
      const usageSafe = usage ?? zeroUsage;
      const usedContext = pressure ? (pressure.projectedTokens ?? pressure.pressureTokens) : undefined;
      const contextWindow = pressure ? pressure.contextWindow : undefined;
      const hasContext = typeof usedContext === 'number'
        && typeof contextWindow === 'number'
        && contextWindow > 0;

      const closeEditor = useCallback((restoreFocus = false) => {
        const key = editingKey;
        fetchRequestRef.current += 1;
        setEditingKey(null);
        setDraft(null);
        setPriceNotice(null);
        setFetching(false);
        setConfirmFetch(false);
        if (restoreFocus && key !== null) {
          window.requestAnimationFrame(() => {
            const button = editButtonRefs.current.get(key);
            if (button && typeof button.focus === 'function') button.focus();
          });
        }
      }, [editingKey]);

      useEffect(() => {
        // 仅在投影缺失（无会话数据源）时收起；0 用量不关闭，保留入口可打开。
        if (usage === undefined && open) setOpen(false);
      }, [usage, open]);

      useEffect(() => {
        if (open) return;
        closeEditor();
        setPendingDeleteKey(null);
        setHiddenNotice(null);
      }, [open, closeEditor]);

      useEffect(() => {
        if (selectedKey === null) return;
        if (!hiddenKeys.includes(selectedKey)) return;
        const nextKeys = hiddenKeys.filter(key => key !== selectedKey);
        if (persistHiddenModels(hiddenStorageKey, nextKeys)) {
          setHiddenKeys(nextKeys);
          setHiddenNotice(null);
        }
      }, [selectedKey, hiddenKeys, hiddenStorageKey]);

      useEffect(() => {
        setPendingDeleteKey(null);
      }, [selectedKey]);

      useEffect(() => {
        if (editingKey === null) return;
        const items = modelUsage && Array.isArray(modelUsage.models) ? modelUsage.models : [];
        if (editingKey !== selectedKey && !items.some(item => keyOf(item.provider, item.model) === editingKey)) {
          closeEditor();
        }
      }, [modelUsage, editingKey, closeEditor, selectedKey]);

      useLayoutEffect(() => {
        if (editingKey !== null) editorRef.current?.scrollIntoView({ block: 'nearest' });
      }, [editingKey, priceNotice, storageWarning]);

      const updatePosition = useCallback(() => {
        const trigger = triggerRef.current;
        if (!trigger) return;
        const rect = trigger.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const overlayTop = Number.parseFloat(
          window.getComputedStyle(trigger).getPropertyValue('--dsh-frame-overlay-top'),
        );
        const topMargin = Number.isFinite(overlayTop) ? Math.max(VIEWPORT_MARGIN, overlayTop) : VIEWPORT_MARGIN;
        const width = Math.min(PANEL_WIDTH, viewportWidth - VIEWPORT_MARGIN * 2);
        const measured = panelRef.current ? panelRef.current.getBoundingClientRect().height : 240;
        const height = Math.min(measured, viewportHeight - topMargin - VIEWPORT_MARGIN);
        let left = rect.right - width;
        left = Math.max(VIEWPORT_MARGIN, Math.min(left, viewportWidth - width - VIEWPORT_MARGIN));
        let top = rect.bottom + PANEL_GAP;
        if (top + height > viewportHeight - VIEWPORT_MARGIN) {
          top = rect.top - PANEL_GAP - height;
        }
        top = Math.max(topMargin, Math.min(top, viewportHeight - height - VIEWPORT_MARGIN));
        setPosition(previous => previous && previous.top === top && previous.left === left
          ? previous
          : { top, left });
      }, []);

      useLayoutEffect(() => {
        if (!open) {
          setPosition(null);
          return undefined;
        }
        updatePosition();
        const onViewportChange = () => { updatePosition(); };
        window.addEventListener('resize', onViewportChange);
        window.addEventListener('scroll', onViewportChange, true);
        const panel = panelRef.current;
        const observer = typeof ResizeObserver === 'function' && panel ? new ResizeObserver(onViewportChange) : null;
        if (observer && panel) observer.observe(panel);
        return () => {
          window.removeEventListener('resize', onViewportChange);
          window.removeEventListener('scroll', onViewportChange, true);
          if (observer) observer.disconnect();
        };
      }, [open, updatePosition]);

      useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
          const target = event.target;
          if (rootRef.current && rootRef.current.contains(target)) return;
          if (panelRef.current && panelRef.current.contains(target)) return;
          setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => { document.removeEventListener('pointerdown', onPointerDown, true); };
      }, [open]);

      const closeOnEscape = useCallback((event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        if (pendingDeleteKey !== null) {
          setPendingDeleteKey(null);
          setHiddenNotice(null);
          deleteRef.current?.focus();
          return;
        }
        if (editingKey !== null) {
          closeEditor(true);
          return;
        }
        setOpen(false);
        if (triggerRef.current) triggerRef.current.focus();
      }, [editingKey, closeEditor, pendingDeleteKey]);

      // 入口始终显示：新建窗口/新会话还没有用量时也要能打开面板（显示 0 tok）。
      const hiddenSet = new Set(hiddenKeys);
      const allUsageModels = (modelUsage && Array.isArray(modelUsage.models) ? modelUsage.models : [])
        .filter(item => item.uncachedInputTokens + item.cacheReadTokens + item.cacheWriteTokens + item.outputTokens > 0);
      // 先按完整用量计费，再过滤列表，移除明细不会改变费用或币种判断。
      const costUsageModels = allUsageModels.map((item) => {
        const key = keyOf(item.provider, item.model);
        const entry = entries[key] ?? null;
        const tokens = item.uncachedInputTokens + item.cacheReadTokens + item.cacheWriteTokens + item.outputTokens;
        return {
          ...item,
          key,
          entry,
          tokens,
          cost: entry === null ? null : costForModel(item, entry),
          active: key === selectedKey,
        };
      });
      const hiddenUsageModels = costUsageModels.filter(item => !item.active && hiddenSet.has(item.key));
      const models = costUsageModels.filter(item => item.active || !hiddenSet.has(item.key));
      if (selectedKey !== null && !models.some(item => item.key === selectedKey)) {
        const entry = entries[selectedKey] ?? null;
        models.unshift({
          provider: selectedProvider,
          model: selectedModel,
          uncachedInputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          key: selectedKey,
          entry,
          tokens: 0,
          cost: entry === null ? null : 0,
          active: true,
        });
      }
      models.sort((left, right) => Number(right.active) - Number(left.active));
      const unpricedCount = costUsageModels.filter(item => item.entry === null).length;
      const pricedCount = costUsageModels.length - unpricedCount;
      const anyPriced = models.some(item => item.entry !== null)
        || costUsageModels.some(item => item.entry !== null);
      const currencies = new Set(costUsageModels.filter(item => item.entry !== null).map(item => item.entry.currency));
      const totalCurrency = currencies.size === 1 ? Array.from(currencies)[0] : null;
      const totalCost = costUsageModels.length > 0 && unpricedCount === 0 && totalCurrency !== null
        ? costUsageModels.reduce((sum, item) => sum + item.cost, 0)
        : null;

      const commitEntries = (next) => {
        if (!persistPriceEntries(next)) {
          setStorageWarning(true);
          return false;
        }
        setStorageWarning(false);
        setEntries(next);
        return true;
      };

      const startEdit = (item) => {
        fetchRequestRef.current += 1;
        const existing = entries[item.key];
        setPendingDeleteKey(null);
        setEditingKey(item.key);
        setDraft(existing ? {
          currency: existing.currency,
          input: formatRateInput(existing.input),
          cacheRead: formatRateInput(existing.cacheRead),
          cacheWrite: formatRateInput(existing.cacheWrite),
          output: formatRateInput(existing.output),
          source: existing.source,
        } : {
          currency: DEFAULT_CURRENCY,
          input: '',
          cacheRead: '',
          cacheWrite: '0',
          output: '',
          source: 'manual',
        });
        setPriceNotice(null);
        setFetching(false);
        setConfirmFetch(false);
        setStorageWarning(false);
      };

      const changeDraft = (field, value) => {
        setConfirmFetch(false);
        setDraft(current => current === null
          ? current
          : { ...current, [field]: value, source: 'manual' });
      };

      const saveDraft = () => {
        if (draft === null || editingKey === null) return;
        const rates = {};
        for (const field of RATE_FIELDS) {
          const text = String(draft[field] ?? '').trim();
          if (text === '' && (field === 'input' || field === 'output')) {
            setPriceNotice({ kind: 'error', text: t('price.invalid') });
            return;
          }
          const value = text === '' ? 0 : Number(text);
          if (!Number.isFinite(value) || value < 0) {
            setPriceNotice({ kind: 'error', text: t('price.invalid') });
            return;
          }
          rates[field] = value;
        }
        const next = {
          ...entries,
          [editingKey]: { currency: draft.currency, ...rates, source: draft.source },
        };
        if (commitEntries(next)) closeEditor(true);
      };

      const clearPrice = () => {
        if (editingKey === null) return;
        const next = { ...entries };
        delete next[editingKey];
        if (commitEntries(next)) closeEditor(true);
      };

      const updateHiddenModels = (nextKeys, focusTarget) => {
        if (!persistHiddenModels(hiddenStorageKey, nextKeys)) {
          setHiddenNotice(t('price.deleteFailed'));
          return;
        }
        setHiddenKeys(nextKeys);
        setPendingDeleteKey(null);
        setHiddenNotice(null);
        window.requestAnimationFrame(focusTarget);
      };

      const removeModel = (item) => {
        if (item.active || hiddenSet.has(item.key)) return;
        updateHiddenModels([...hiddenKeys, item.key], () => hiddenRef.current?.focus({ preventScroll: true }));
      };

      const restoreHidden = (key) => {
        const nextKeys = hiddenKeys.filter(hiddenKey => hiddenKey !== key);
        updateHiddenModels(nextKeys, () => editButtonRefs.current.get(key)?.focus());
      };

      const fetchPrice = async (item) => {
        const requestId = fetchRequestRef.current + 1;
        fetchRequestRef.current = requestId;
        setFetching(true);
        setConfirmFetch(false);
        setPriceNotice(null);
        try {
          const quote = await fetchProviderQuote(item.provider, item.model);
          if (fetchRequestRef.current !== requestId) return;
          if (quote === null) {
            setPriceNotice({ kind: 'warn', text: t('price.fetchMissing') });
            return;
          }
          setDraft(current => current === null ? current : {
            ...current,
            currency: quote.currency,
            input: formatRateInput(quote.input),
            cacheRead: formatRateInput(quote.cacheRead),
            cacheWrite: formatRateInput(quote.cacheWrite),
            output: formatRateInput(quote.output),
            source: 'fetched',
          });
          setPriceNotice({
            kind: 'success',
            text: t(typeof quote.window === 'string' && quote.window !== ''
              ? 'price.fetchAppliedWindow' : 'price.fetchApplied', {
              model: quote.model,
              window: quote.window ?? '',
            }),
          });
        } catch {
          if (fetchRequestRef.current !== requestId) return;
          setPriceNotice({ kind: 'error', text: t('price.fetchFailed') });
        } finally {
          if (fetchRequestRef.current === requestId) setFetching(false);
        }
      };

      const cacheHit = cacheHitPercent(usageSafe.cacheReadTokens, billedInput);
      const compactTotal = (triggerFormats[t('trigger.locale')] ?? triggerFormats['en-US']).format(total);
      const fullTotal = formatExact(total, t);
      const triggerLabel = open ? t('trigger.close') : t('trigger.aria', { total: fullTotal });

      const cacheLabel = h(React.Fragment, null, t('cacheRead'),
        cacheHit !== null && h('span', { className: 'dsh-tu-hit' }, t('cacheHit', { percent: cacheHit })));
      const rows = [
        row('uncachedInput', t('uncachedInput'), formatExact(usageSafe.uncachedInputTokens, t)),
        row('cacheRead', cacheLabel, formatExact(usageSafe.cacheReadTokens, t)),
      ];
      if (usageSafe.cacheWriteTokens !== 0) {
        rows.push(row('cacheWrite', t('cacheWrite'), formatExact(usageSafe.cacheWriteTokens, t)));
      }
      rows.push(row('output', t('output'), formatExact(usageSafe.outputTokens, t)));

      const renderEditor = (item) => {
        if (draft === null) return null;
        const requestFetch = () => {
          const fetched = draft.source !== 'manual';
          if (!fetched && hasManualDraftValues(draft) && !confirmFetch) {
            setConfirmFetch(true);
            setPriceNotice({ kind: 'warn', text: t('price.fetchConfirmNotice') });
            return;
          }
          setConfirmFetch(false);
          void fetchPrice(item);
        };
        return h('div', { ref: editorRef, className: 'dsh-tu-editor' },
          h('label', { className: 'dsh-tu-field dsh-tu-currency' },
            h('span', null, t('price.currency')),
            h('select', {
              value: draft.currency,
              disabled: fetching,
              onChange: (event) => { changeDraft('currency', event.target.value); },
            }, CURRENCIES.map(currency => h('option', { key: currency, value: currency },
              t(currency === 'CNY' ? 'price.currencyCNY' : 'price.currencyUSD'))))),
          h('div', { className: 'dsh-tu-editor-note' }, t('price.perMillion', { currency: draft.currency })),
          h('div', { className: 'dsh-tu-fields' },
            PRICE_FIELDS.map(([field, labelKey], index) => h('label', { key: field, className: 'dsh-tu-field' },
              h('span', null, t(labelKey)),
              h('input', {
                type: 'number',
                min: '0',
                step: 'any',
                inputMode: 'decimal',
                value: draft[field],
                placeholder: '0',
                autoFocus: index === 0,
                disabled: fetching,
                onChange: (event) => { changeDraft(field, event.target.value); },
              })))),
          h('div', { className: 'dsh-tu-editor-note' },
            t(draft.source === 'manual' ? 'price.sourceManual' : 'price.sourceFetched')),
          h('button', {
            type: 'button',
            className: 'dsh-tu-button',
            disabled: fetching,
            onClick: requestFetch,
          }, fetching ? t('price.fetching') : confirmFetch ? t('price.fetchConfirm') : t('price.fetch')),
          priceNotice !== null
            ? h('div', { className: `dsh-tu-message ${noticeClass(priceNotice.kind)}`, role: 'status' }, priceNotice.text)
            : null,
          storageWarning
            ? h('div', { className: 'dsh-tu-message dsh-tu-message-error', role: 'alert' }, t('price.storageFailed'))
            : null,
          h('div', { className: 'dsh-tu-editor-actions' },
            item.entry !== null && h('button', {
              type: 'button',
              className: 'dsh-tu-button dsh-tu-clear',
              onClick: clearPrice,
            }, t('price.clear')),
            h('button', {
              type: 'button',
              className: 'dsh-tu-button',
              onClick: () => { closeEditor(true); },
            }, t('price.cancel')),
            h('button', {
              type: 'button',
              className: 'dsh-tu-button dsh-tu-button-primary',
              disabled: fetching,
              onClick: saveDraft,
            }, t('price.save'))));
      };

      const renderModel = (item) => {
        const isEditing = editingKey === item.key;
        const confirming = pendingDeleteKey === item.key;
        const removeLabel = t('price.removeModel', { model: `${item.provider} / ${item.model}` });
        const entry = item.entry;
        const meta = h('span', null, item.provider, ' · ',
          t('count', { count: formatCompact(item.tokens, t) }));
        // 任何已定价且有实际用量的模型都要显示自身花费，单模型同样需要。
        const showCost = entry !== null && item.tokens > 0;
        return h('li', { key: item.key, className: 'dsh-tu-model' },
          h('div', { className: 'dsh-tu-model-head' },
            h('span', { className: 'dsh-tu-model-title' },
              h('span', { className: 'dsh-tu-model-name' }, item.model),
              item.active && h('span', { className: 'dsh-tu-current' }, t('currentModel'))),
            !isEditing && h('div', { className: 'dsh-tu-model-actions' },
              h('button', {
                type: 'button',
                className: 'dsh-tu-button dsh-tu-edit',
                ref: (node) => {
                  if (node) editButtonRefs.current.set(item.key, node);
                  else editButtonRefs.current.delete(item.key);
                },
                onClick: () => { startEdit(item); },
              }, entry === null ? t('price.set') : t('price.edit')),
              !item.active && h('button', {
                type: 'button',
                className: 'dsh-tu-button dsh-tu-delete',
                title: removeLabel,
                'aria-label': removeLabel,
                'aria-expanded': confirming,
                ref: confirming ? deleteRef : null,
                disabled: editingKey !== null,
                onClick: () => {
                  setHiddenNotice(null);
                  setPendingDeleteKey(confirming ? null : item.key);
                },
              }, h(TrashIcon)))),
          entry === null || isEditing
            ? h('div', { className: 'dsh-tu-model-meta' }, meta,
              entry === null ? h('span', null, t('price.unset')) : null)
            : h('details', { className: 'dsh-tu-rates' },
              h('summary', { className: 'dsh-tu-model-meta' },
                meta,
                h('span', { className: 'dsh-tu-disclosure' },
                  h('span', { className: 'dsh-tu-chevron', 'aria-hidden': true }),
                  t(entry.source === 'manual' ? 'price.rates' : 'price.sourceFetchedShort'))),
              h('div', { className: 'dsh-tu-rate-unit' }, t('price.perMillion', { currency: entry.currency })),
              h('dl', { className: 'dsh-tu-rows' }, PRICE_FIELDS.map(([field, labelKey]) =>
                row(field, t(labelKey), currencySymbol(entry.currency) + formatRate(entry[field]))))),
          showCost && h('div', { className: 'dsh-tu-model-meta dsh-tu-model-cost' },
            h('span', null, t('price.modelCost')),
            h('span', null, formatCost(item.cost, entry.currency))),
          confirming && h('div', { className: 'dsh-tu-confirm', role: 'group', 'aria-label': removeLabel },
            h('div', { className: 'dsh-tu-message' }, t('price.confirmDelete')),
            hiddenNotice && h('div', { role: 'alert', className: 'dsh-tu-message dsh-tu-message-error' }, hiddenNotice),
            h('div', { className: 'dsh-tu-editor-actions' },
              h('button', {
                type: 'button', autoFocus: true, className: 'dsh-tu-button dsh-tu-edit',
                onClick: () => {
                  setPendingDeleteKey(null);
                  setHiddenNotice(null);
                  deleteRef.current?.focus();
                },
              }, t('price.cancel')),
              h('button', {
                type: 'button', className: 'dsh-tu-button dsh-tu-edit dsh-tu-remove',
                onClick: () => { removeModel(item); },
              }, t('price.confirmDeleteAction')))),
          isEditing ? renderEditor(item) : null);
      };

      let footerMessage = null;
      if (totalCost === null && editingKey === null && models.length > 0) {
        if (costUsageModels.length === 0) {
          footerMessage = anyPriced ? null : t('price.hint');
        } else if (unpricedCount > 0) {
          footerMessage = pricedCount === 0 && !anyPriced
            ? t('price.hint')
            : t('price.incomplete', { count: unpricedCount });
        } else {
          footerMessage = t('price.mixed');
        }
      }

      const modelSection = models.length === 0 && hiddenUsageModels.length === 0 ? null
        : h('section', { className: 'dsh-tu-section', 'aria-label': t('models') },
          models.length > 0 && h('ul', { className: 'dsh-tu-models' }, models.map(renderModel)),
          hiddenUsageModels.length > 0 && h('details', { className: 'dsh-tu-hidden' },
            h('summary', { ref: hiddenRef }, t('price.hiddenModels', { count: hiddenUsageModels.length })),
            hiddenUsageModels.map(item => {
              const key = item.key;
              const name = `${item.provider} / ${item.model}`;
              return h('div', { key, className: 'dsh-tu-hidden-row' },
                h('span', null, name),
                h('button', {
                  type: 'button', className: 'dsh-tu-button dsh-tu-edit',
                  'aria-label': t('price.restoreHidden') + ' ' + name,
                  onClick: () => { restoreHidden(key); },
                }, t('price.restoreHidden')));
            })),
          pendingDeleteKey === null && hiddenNotice &&
            h('div', { role: 'alert', className: 'dsh-tu-message dsh-tu-message-error' }, hiddenNotice),
          footerMessage === null ? null : h('div', { className: 'dsh-tu-message' }, footerMessage));

      let context = null;
      if (hasContext) {
        const percent = Math.min(100, Math.round(usedContext / contextWindow * 100));
        const contextRows = [];
        if (breakdown !== undefined) {
          const breakdownTotal = breakdown.systemTokens + breakdown.toolsTokens + breakdown.messageTokens;
          if (breakdownTotal > 0) {
            for (const [key, tokens] of [
              ['system', breakdown.systemTokens], ['tools', breakdown.toolsTokens], ['messages', breakdown.messageTokens],
            ]) {
              contextRows.push(h('div', { key },
                h('dt', null, t(key)),
                h('dd', null, t('approx', { count: formatCompact(tokens, t) }))));
            }
          }
        }
        context = h('section', { className: 'dsh-tu-section' },
          h('div', { className: 'dsh-tu-section-head' },
            h('span', null, t('context')),
            h('div', { className: 'dsh-tu-figures' },
              t('context.used', {
                used: t('approx', { count: formatCompact(usedContext, t) }),
                window: formatCompact(contextWindow, t),
              })),
            h('span', null, percent + '%')),
          h('div', {
            className: 'dsh-tu-bar',
            role: 'progressbar',
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': percent,
            'aria-label': t('context.aria', { percent }),
          }, h('div', { className: 'dsh-tu-bar-fill', style: { width: percent + '%' } })),
          contextRows.length > 0 ? h('dl', { className: 'dsh-tu-breakdown' }, contextRows) : null);
      }

      const panel = h('div', {
        ref: panelRef,
        className: 'dsh-tu-panel',
        role: 'dialog',
        'aria-label': t('title'),
        style: position
          ? { top: position.top + 'px', left: position.left + 'px' }
          : { top: '0px', left: '0px', visibility: 'hidden' },
      },
      h('div', { className: 'dsh-tu-head' },
        h('div', null,
          h('div', { className: 'dsh-tu-head-label' }, h(TokenIcon), t('title')),
          h('div', { className: 'dsh-tu-head-value' }, fullTotal)),
        totalCost !== null && h('div', { className: 'dsh-tu-head-cost' },
          h('div', null, t('price.total')),
          h('div', { className: 'dsh-tu-head-value' }, formatCost(totalCost, totalCurrency)))),
      h('dl', { className: 'dsh-tu-rows' }, rows),
      context,
      modelSection,
      h('p', { className: 'dsh-tu-note' }, t('note'), pricedCount > 0 && ' ' + t('price.note')));

      return h(React.Fragment, null,
        h('style', { key: 'token-usage-style' }, CSS),
        h('span', { ref: rootRef, className: 'dsh-tu-root' },
          h('button', {
            ref: triggerRef,
            type: 'button',
            className: 'dsh-tu-trigger',
            'aria-label': triggerLabel,
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
            title: triggerLabel,
            onKeyDown: open ? closeOnEscape : undefined,
            onClick: () => { setOpen(current => !current); },
          },
          t('title'),
          h('span', { className: 'dsh-tu-trigger-value' }, compactTotal),
          h('span', { className: 'dsh-tu-chevron', 'aria-hidden': true })),
          open ? h(Portal, { onKeyDown: closeOnEscape }, panel) : null));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'token-usage: dictionaries');
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'token-usage',
          order: 0,
          locale: NS,
        }, TokenUsageAction));
      },
    };
  },
});
