const apiKeyInput = document.getElementById('apiKey');
const apiKeysInput = document.getElementById('apiKeys');
const endpointInput = document.getElementById('endpoint');
const modelsInput = document.getElementById('models');
const defaultModelSelect = document.getElementById('defaultModel');
const saveBtn = document.getElementById('save');

const DEFAULT_MODELS = [
  // OpenAI Models
  {
    id: 'gpt-4o-mini',
    label: 'gpt-4o-mini (OpenAI, default)',
    provider: 'openai',
    requestType: 'openai-chat',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini'
  },
  {
    id: 'gpt-4o',
    label: 'gpt-4o (OpenAI)',
    provider: 'openai',
    requestType: 'openai-chat',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o'
  },
  {
    id: 'gpt-4o-2024-08-06',
    label: 'gpt-4o-2024-08-06 (OpenAI)',
    provider: 'openai',
    requestType: 'openai-chat',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-2024-08-06'
  },
  {
    id: 'o1-mini',
    label: 'o1-mini (OpenAI)',
    provider: 'openai',
    requestType: 'openai-chat',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'o1-mini'
  },
  {
    id: 'o1-preview',
    label: 'o1-preview (OpenAI)',
    provider: 'openai',
    requestType: 'openai-chat',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'o1-preview'
  },
  
  // Gemini Models
  {
    id: 'gemini-2.0-flash',
    label: 'gemini-2.0-flash (Google)',
    provider: 'gemini',
    requestType: 'gemini-generate',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
    model: 'gemini-2.0-flash'
  },
  {
    id: 'gemini-2.0-flash-001',
    label: 'gemini-2.0-flash-001 (Google)',
    provider: 'gemini',
    requestType: 'gemini-generate',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-001:generateContent',
    model: 'gemini-2.0-flash-001'
  },
  {
    id: 'gemini-1.5-flash',
    label: 'gemini-1.5-flash (Google)',
    provider: 'gemini',
    requestType: 'gemini-generate',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
    model: 'gemini-1.5-flash'
  },
  {
    id: 'gemini-1.5-pro',
    label: 'gemini-1.5-pro (Google)',
    provider: 'gemini',
    requestType: 'gemini-generate',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent',
    model: 'gemini-1.5-pro'
  },
  {
    id: 'gemini-2.5-flash',
    label: 'gemini-2.5-flash (Google)',
    provider: 'gemini',
    requestType: 'gemini-generate',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    model: 'gemini-2.5-flash'
  },
  {
    id: 'gemini-2.5-pro',
    label: 'gemini-2.5-pro (Google)',
    provider: 'gemini',
    requestType: 'gemini-generate',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent',
    model: 'gemini-2.5-pro'
  }
];

init();

function init() {
  // 모델 선택 옵션 초기화
  defaultModelSelect.innerHTML = '';
  for (const m of DEFAULT_MODELS) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label;
    defaultModelSelect.appendChild(opt);
  }

  // 저장된 설정 불러오기
  chrome.storage.local.get(['apiKey', 'apiKeys', 'endpoint', 'defaultModel', 'models'], (data) => {
    if (data.apiKey) apiKeyInput.value = data.apiKey;
    if (data.apiKeys) apiKeysInput.value = JSON.stringify(data.apiKeys, null, 2);
    endpointInput.value = data.endpoint || 'https://api.openai.com/v1/chat/completions';
    if (data.models) modelsInput.value = JSON.stringify(data.models, null, 2);
    else modelsInput.value = JSON.stringify(DEFAULT_MODELS, null, 2);
    defaultModelSelect.value = data.defaultModel || 'gpt-4o-mini';
  });

  saveBtn.addEventListener('click', () => {
    try {
      const apiKey = apiKeyInput.value.trim();
      const apiKeysText = apiKeysInput.value.trim();
      const endpoint = endpointInput.value.trim();
      const modelsText = modelsInput.value.trim();
      const defaultModel = defaultModelSelect.value;

      let apiKeys = {};
      if (apiKeysText) {
        apiKeys = JSON.parse(apiKeysText);
      }

      let models = DEFAULT_MODELS;
      if (modelsText) {
        models = JSON.parse(modelsText);
      }

      chrome.storage.local.set({ 
        apiKey, 
        apiKeys, 
        endpoint, 
        defaultModel, 
        models 
      }, () => {
        saveBtn.textContent = '저장됨';
        setTimeout(() => (saveBtn.textContent = '저장'), 1200);
      });
    } catch (e) {
      alert('JSON 형식이 올바르지 않습니다: ' + e.message);
    }
  });
}