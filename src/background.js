// ApiPatcher 的后台脚本

// 监听来自 popup 或 content script 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'UPDATE_RULES') {
    updateRules(request.rules);
    sendResponse({ status: 'success' });
  }
});

/**
 * 根据配置更新 declarativeNetRequest 动态规则
 * @param {Array} rulesConfig - Array of rule objects
 */
async function updateRules(rulesConfig) {
  const rules = [];

  if (rulesConfig && Array.isArray(rulesConfig)) {
    rulesConfig.forEach((config, index) => {
      if (config.enabled && config.targetUrl) {
        // Generate a unique ID for each rule based on index + 1
        // Note: In a real app, we might want stable IDs, but for now this works
        // as long as we always replace all rules.
        const ruleId = index + 1;

        const requestHeaders = (config.headers || []).map(h => ({
          header: h.key,
          operation: 'set',
          value: h.value
        }));

        const responseHeaders = (config.responseHeaders || []).map(h => ({
          header: h.key,
          operation: 'set',
          value: h.value
        }));

        if (requestHeaders.length > 0 || responseHeaders.length > 0) {
          rules.push({
            id: ruleId,
            priority: 1,
            action: {
              type: 'modifyHeaders',
              requestHeaders: requestHeaders.length > 0 ? requestHeaders : undefined,
              responseHeaders: responseHeaders.length > 0 ? responseHeaders : undefined
            },
            condition: {
              urlFilter: config.targetUrl,
              resourceTypes: ['xmlhttprequest', 'sub_frame', 'main_frame', 'script', 'image', 'stylesheet', 'object', 'ping', 'csp_report', 'media', 'websocket', 'other']
            }
          });
        }
      }
    });
  }

  // 获取现有规则以将其删除
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map(rule => rule.id);

  // 更新规则
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingRuleIds,
    addRules: rules
  });

  console.log('Rules updated:', rules);
}
