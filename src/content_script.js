// ApiPatcher 的内容脚本

// 注入脚本
const s = document.createElement('script');
s.src = chrome.runtime.getURL('src/injected.js');
s.onload = function () {
    this.remove();
};
(document.head || document.documentElement).appendChild(s);

// 监听来自注入脚本的消息
window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data.type || !event.data.type.startsWith('API_PATCHER_')) {
        return;
    }

    // 如果需要，将相关消息转发给后台
    // 目前，我们只记录日志或处理配置请求
    if (event.data.type === 'API_PATCHER_GET_CONFIG') {
        chrome.storage.local.get(['config'], (result) => {
            window.postMessage({
                type: 'API_PATCHER_CONFIG',
                config: result.config
            }, '*');
        });
    }
});

// 监听存储更改以更新注入脚本
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.config) {
        window.postMessage({
            type: 'API_PATCHER_CONFIG',
            config: changes.config.newValue
        }, '*');
    }
});
