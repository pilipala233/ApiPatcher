// ApiPatcher 的注入脚本
(function () {
    // 存储规则列表
    let rules = [];

    // 监听来自 content script 的消息以更新规则
    window.addEventListener('message', (event) => {
        if (event.data.type === 'APIPATCHER_CONFIG_UPDATE') {
            // 兼容旧的 config 格式，如果收到的是 config，我们应该忽略或者处理它
            // 但现在我们主要期望收到 rules
            if (event.data.rules) {
                rules = event.data.rules;
                console.log('[ApiPatcher] Rules updated:', rules);
            } else if (event.data.config) {
                // 简单的向后兼容：将单个 config 转换为规则数组
                rules = [{
                    enabled: event.data.config.enabled,
                    targetUrl: event.data.config.targetUrl,
                    body: event.data.config.body,
                    responseBody: event.data.config.responseBody
                }];
                console.log('[ApiPatcher] Config updated (legacy):', rules);
            }
        }
    });

    // 辅助函数：查找匹配的规则
    function findMatchingRule(url) {
        return rules.find(rule => rule.enabled && url.includes(rule.targetUrl));
    }

    // --- Monkey Patch fetch ---
    const originalFetch = window.fetch;
    window.fetch = async function (input, init) {
        let url = input;
        if (input instanceof Request) {
            url = input.url;
        }

        const matchedRule = findMatchingRule(url);

        if (matchedRule) {
            console.log('[ApiPatcher] Intercepting fetch:', url, 'Rule:', matchedRule);

            if (matchedRule.body) {
                // 修改 Body
                if (init) {
                    init.body = matchedRule.body;
                } else {
                    init = { body: matchedRule.body };
                }
                // 如果 input 是 Request 对象，我们需要用新的 body 克隆它
                if (input instanceof Request) {
                    input = new Request(input, { body: matchedRule.body });
                }
            }
        }

        const response = await originalFetch.apply(this, [input, init]);

        if (matchedRule && matchedRule.responseBody) {
            console.log('[ApiPatcher] 拦截 fetch 响应:', url);
            // 创建一个带有模拟 body 的新 Response
            return new Response(matchedRule.responseBody, {
                status: 200,
                statusText: 'OK',
                headers: new Headers({ 'Content-Type': 'application/json' }) // Default to JSON
            });
        }

        return response;
    };

    // --- Monkey Patch (猴子补丁) XMLHttpRequest ---
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url, ...args) {
        this._url = url;
        return originalOpen.apply(this, [method, url, ...args]);
    };

    XMLHttpRequest.prototype.send = function (body) {
        const matchedRule = this._url ? findMatchingRule(this._url) : null;

        if (matchedRule) {
            console.log('[ApiPatcher] Intercepting XHR:', this._url);
            if (matchedRule.body) {
                body = matchedRule.body;
            }

            if (matchedRule.responseBody) {
                console.log('[ApiPatcher] 拦截 XHR 响应:', this._url);
                // 覆盖响应属性
                Object.defineProperty(this, 'responseText', {
                    get: () => matchedRule.responseBody
                });
                Object.defineProperty(this, 'response', {
                    get: () => matchedRule.responseBody
                });
            }
        }
        return originalSend.apply(this, [body]);
    };
})();
