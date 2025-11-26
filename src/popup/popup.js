document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const listView = document.getElementById('listView');
    const editView = document.getElementById('editView');
    const rulesList = document.getElementById('rulesList');
    const addRuleBtn = document.getElementById('addRuleBtn');

    // Edit View Elements
    const backBtn = document.getElementById('backBtn');
    // const editTitle = document.getElementById('editTitle'); // Removed
    // const ruleEnabledInput = document.getElementById('ruleEnabled'); // Removed
    const targetUrlInput = document.getElementById('targetUrl');
    const requestBodyInput = document.getElementById('requestBody');
    const responseBodyInput = document.getElementById('responseBody');
    const headersList = document.getElementById('headersList');
    const addHeaderBtn = document.getElementById('addHeader');
    const responseHeadersList = document.getElementById('responseHeadersList');
    const addResponseHeaderBtn = document.getElementById('addResponseHeader');
    const saveRuleBtn = document.getElementById('saveRule');
    const deleteRuleBtn = document.getElementById('deleteRule');

    let rules = [];
    let currentRuleId = null;

    // Initialize
    loadRules();

    // --- Event Listeners ---

    addRuleBtn.addEventListener('click', () => {
        openEditView(null);
    });

    backBtn.addEventListener('click', () => {
        showListView();
    });

    addHeaderBtn.addEventListener('click', () => {
        addHeaderRow('', '', headersList);
    });

    addResponseHeaderBtn.addEventListener('click', () => {
        addHeaderRow('', '', responseHeadersList);
    });

    saveRuleBtn.addEventListener('click', saveCurrentRule);

    deleteRuleBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to delete this rule?')) {
            deleteRule(currentRuleId);
        }
    });

    // --- Functions ---

    function loadRules() {
        chrome.storage.local.get(['rules', 'config'], (result) => {
            // Migration logic: if old config exists but no rules, convert it
            if (!result.rules && result.config) {
                const oldConfig = result.config;
                rules = [{
                    id: Date.now(),
                    enabled: oldConfig.enabled,
                    targetUrl: oldConfig.targetUrl,
                    headers: oldConfig.headers || [],
                    responseHeaders: oldConfig.responseHeaders || [],
                    body: oldConfig.body,
                    responseBody: oldConfig.responseBody
                }];
                chrome.storage.local.set({ rules: rules }); // Save migrated rules
            } else {
                rules = result.rules || [];
            }
            renderRulesList();
        });
    }

    function renderRulesList() {
        rulesList.innerHTML = '';
        if (rules.length === 0) {
            rulesList.innerHTML = '<div style="text-align:center; padding: 20px; color: #666;">No rules yet. Click "+ New Rule" to create one.</div>';
            return;
        }

        rules.forEach(rule => {
            const item = document.createElement('div');
            item.className = 'rule-item';
            item.style.padding = '10px';
            item.style.borderBottom = '1px solid #eee';
            item.style.display = 'flex';
            item.style.justifyContent = 'space-between';
            item.style.alignItems = 'center';
            item.style.cursor = 'pointer';

            const info = document.createElement('div');
            info.style.flex = '1';
            info.innerHTML = `<strong>${rule.targetUrl || 'Untitled Rule'}</strong>`;

            const controls = document.createElement('div');
            controls.style.display = 'flex';
            controls.style.alignItems = 'center';
            controls.style.gap = '10px';

            // Toggle Switch
            const toggleLabel = document.createElement('label');
            toggleLabel.className = 'switch';
            toggleLabel.style.transform = 'scale(0.8)';
            toggleLabel.onclick = (e) => e.stopPropagation(); // Prevent clicking row

            const toggleInput = document.createElement('input');
            toggleInput.type = 'checkbox';
            toggleInput.checked = rule.enabled;
            toggleInput.onchange = (e) => {
                rule.enabled = e.target.checked;
                saveRulesToStorage();
            };

            const toggleSlider = document.createElement('span');
            toggleSlider.className = 'slider round';

            toggleLabel.appendChild(toggleInput);
            toggleLabel.appendChild(toggleSlider);

            const editBtn = document.createElement('button');
            editBtn.textContent = 'Edit';
            editBtn.className = 'btn-small';

            controls.appendChild(toggleLabel);
            controls.appendChild(editBtn);

            item.appendChild(info);
            item.appendChild(controls);

            item.addEventListener('click', () => openEditView(rule.id));
            rulesList.appendChild(item);
        });
    }

    function openEditView(ruleId) {
        currentRuleId = ruleId;
        listView.style.display = 'none';
        addRuleBtn.style.display = 'none';
        editView.style.display = 'block';

        // Clear inputs
        headersList.innerHTML = '';
        responseHeadersList.innerHTML = '';

        if (ruleId) {
            const rule = rules.find(r => r.id === ruleId);
            // editTitle.textContent = 'Edit Rule'; // Removed
            deleteRuleBtn.style.display = 'inline-block';

            // ruleEnabledInput.checked = rule.enabled; // Removed
            targetUrlInput.value = rule.targetUrl || '';
            requestBodyInput.value = rule.body || '';
            responseBodyInput.value = rule.responseBody || '';

            if (rule.headers) {
                rule.headers.forEach(h => addHeaderRow(h.key, h.value, headersList));
            }
            if (rule.responseHeaders) {
                rule.responseHeaders.forEach(h => addHeaderRow(h.key, h.value, responseHeadersList));
            }
        } else {
            // editTitle.textContent = 'New Rule'; // Removed
            deleteRuleBtn.style.display = 'none';

            // ruleEnabledInput.checked = true; // Removed
            targetUrlInput.value = '';
            requestBodyInput.value = '';
            responseBodyInput.value = '';
        }
    }

    function showListView() {
        editView.style.display = 'none';
        listView.style.display = 'block';
        addRuleBtn.style.display = 'block';
        currentRuleId = null;
        renderRulesList();
    }

    function saveCurrentRule() {
        const headers = [];
        document.querySelectorAll('#headersList .header-row').forEach(row => {
            const inputs = row.querySelectorAll('input');
            if (inputs[0].value && inputs[1].value) {
                headers.push({ key: inputs[0].value, value: inputs[1].value });
            }
        });

        const responseHeaders = [];
        document.querySelectorAll('#responseHeadersList .header-row').forEach(row => {
            const inputs = row.querySelectorAll('input');
            if (inputs[0].value && inputs[1].value) {
                responseHeaders.push({ key: inputs[0].value, value: inputs[1].value });
            }
        });

        const newRuleData = {
            id: currentRuleId || Date.now(),
            enabled: currentRuleId ? rules.find(r => r.id === currentRuleId).enabled : true, // Preserve enabled state or default true
            targetUrl: targetUrlInput.value,
            headers: headers,
            responseHeaders: responseHeaders,
            body: requestBodyInput.value,
            responseBody: responseBodyInput.value
        };

        if (currentRuleId) {
            const index = rules.findIndex(r => r.id === currentRuleId);
            if (index !== -1) {
                rules[index] = newRuleData;
            }
        } else {
            rules.push(newRuleData);
        }

        saveRulesToStorage();
        showListView();
    }

    function deleteRule(ruleId) {
        rules = rules.filter(r => r.id !== ruleId);
        saveRulesToStorage();
        showListView();
    }

    function saveRulesToStorage() {
        chrome.storage.local.set({ rules: rules }, () => {
            // Notify background script
            chrome.runtime.sendMessage({ type: 'UPDATE_RULES', rules: rules });
        });
    }

    function addHeaderRow(key = '', value = '', container) {
        const row = document.createElement('div');
        row.className = 'header-row';

        const keyInput = document.createElement('input');
        keyInput.type = 'text';
        keyInput.placeholder = 'Key';
        keyInput.value = key;

        const valueInput = document.createElement('input');
        valueInput.type = 'text';
        valueInput.placeholder = 'Value';
        valueInput.value = value;

        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn-remove';
        removeBtn.textContent = 'Remove';
        removeBtn.onclick = () => row.remove();

        row.appendChild(keyInput);
        row.appendChild(valueInput);
        row.appendChild(removeBtn);

        container.appendChild(row);
    }
});
