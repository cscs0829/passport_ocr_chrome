// Background (service worker)
// Handles OCR calls to OpenAI and provides simple message-based API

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

const DEFAULT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const SYSTEM_PROMPT = 'Follow the user instruction strictly and output only JSON.';

const USER_PROMPT = `You are an Optical Character Recognition machine.
You will extract all the characters from the imageprovided by the user, and you will only privide the extracted text in your response.
As an OCR machine, You can only respond with the extracted text according to the following intruction.

#Instruction#
1. Answer in list of lists JSON format consists of "여권번호, 성(Surname), 이름(Given Names), 한글성명, 국적, 생년월일, 주민등록번호, 성별, 기간만료일"
2. Answer "생년월일, 기간만료일" in "yyyy-mm-dd" date format
3. Generate responses without using any code block formatting like \`\`\`plaintext or \`\`\`json
4. Please answer Json data only without header.#Example#
[["M12345678", "KIM", "JIHOON", "김지훈", "REPUBLIC OF KOREA", "1981-01-01", "1234567", "M", "2022-07-19"]]`;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'GET_DEFAULTS') {
    chrome.storage.local.get(['endpoint', 'defaultModel', 'models'], (data) => {
      sendResponse({
        endpoint: data.endpoint || DEFAULT_ENDPOINT,
        defaultModel: data.defaultModel || 'gpt-4o-mini',
        models: data.models || DEFAULT_MODELS
      });
    });
    return true;
  }

  if (msg?.type === 'RUN_OCR') {
    (async () => {
      try {
        const { imageBase64, imageMimeType, model, endpoint } = msg.payload;
        const cfg = await getConfig();
        const models = getModels(cfg);
        const selectedModelId = model || cfg.defaultModel || models[0]?.id;
        const selectedModel = models.find((m) => m.id === selectedModelId) || models[0];
        if (!selectedModel) {
          throw new Error('사용할 모델 구성을 찾을 수 없습니다. 옵션 페이지에서 모델을 설정하세요.');
        }

        const requestType = selectedModel.requestType || 'openai-chat';
        const apiKey = resolveApiKey(selectedModel, cfg);
        const requiresAuth = !(
          selectedModel.skipDefaultAuth ||
          selectedModel.authHeader === null ||
          selectedModel.authHeader === false ||
          requestType === 'unauthenticated'
        );
        if (requiresAuth && !apiKey) {
          throw new Error('선택한 모델에 필요한 API Key가 설정되지 않았습니다. 옵션 페이지에서 입력하세요.');
        }

        const finalEndpoint = selectedModel.endpoint || endpoint || cfg.endpoint || DEFAULT_ENDPOINT;
        const modelName = selectedModel.model || selectedModel.id;
        const mimeType = imageMimeType || 'image/png';

        let content = '';
        if (requestType === 'openai-chat') {
          content = await runOpenAICompatible({
            endpoint: finalEndpoint,
            apiKey,
            modelName,
            modelConfig: selectedModel,
            imageBase64,
            imageMimeType: mimeType
          });
        } else if (requestType === 'gemini-generate') {
          content = await runGemini({
            endpoint: finalEndpoint,
            apiKey,
            modelName,
            modelConfig: selectedModel,
            imageBase64,
            imageMimeType: mimeType
          });
        } else {
          throw new Error(`지원하지 않는 requestType: ${requestType}`);
        }

        const sanitized = sanitizeContent(content);
        sendResponse({ ok: true, resultText: sanitized });
      } catch (e) {
        sendResponse({ ok: false, error: e.message || String(e) });
      }
    })();
    return true; // async
  }
});

function getConfig() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['apiKey', 'apiKeys', 'endpoint', 'defaultModel', 'models'], (data) => {
      resolve(data || {});
    });
  });
}

function getModels(cfg) {
  if (cfg?.models && Array.isArray(cfg.models) && cfg.models.length) {
    return cfg.models;
  }
  return DEFAULT_MODELS;
}

function resolveApiKey(modelConfig, cfg) {
  if (modelConfig?.skipDefaultAuth) return null;
  if (modelConfig?.apiKey) return modelConfig.apiKey;

  if (modelConfig?.provider && cfg?.apiKeys && cfg.apiKeys[modelConfig.provider]) {
    return cfg.apiKeys[modelConfig.provider];
  }

  if (cfg?.apiKey && (!modelConfig?.provider || modelConfig.provider === 'openai')) {
    return cfg.apiKey;
  }

  return null;
}

function sanitizeContent(raw) {
  if (raw == null) return '';
  const text = Array.isArray(raw) ? raw.join('') : String(raw);
  return text.replace(/^```[a-zA-Z]*\n?|```$/g, '').trim();
}

async function runOpenAICompatible({ endpoint, apiKey, modelName, modelConfig, imageBase64, imageMimeType }) {
  const headers = {
    'Content-Type': 'application/json',
    ...(modelConfig?.headers || {})
  };

  if (apiKey && modelConfig?.authHeader !== null && modelConfig?.authHeader !== false) {
    const headerName = modelConfig?.authHeader || 'Authorization';
    const prefix = modelConfig?.authPrefix ?? 'Bearer ';
    headers[headerName] = `${prefix || ''}${apiKey}`;
  }

  const body = {
    model: modelName,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: USER_PROMPT },
          { type: 'image_url', image_url: { url: `data:${imageMimeType};base64,${imageBase64}` } }
        ]
      }
    ],
    temperature: modelConfig?.temperature ?? 0
  };

  if (modelConfig?.response_format) {
    body.response_format = modelConfig.response_format;
  }

  if (modelConfig?.extraBody && typeof modelConfig.extraBody === 'object') {
    Object.assign(body, modelConfig.extraBody);
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`모델 응답 오류 (${response.status}): ${errText}`);
  }

  const json = await response.json();
  if (modelConfig?.responsePath) {
    return extractByPath(json, modelConfig.responsePath) || '';
  }

  const message = json?.choices?.[0]?.message?.content;
  if (Array.isArray(message)) {
    return message.map((part) => part?.text ?? '').join('');
  }
  return message?.trim?.() || '';
}

async function runGemini({ endpoint, apiKey, modelName, modelConfig, imageBase64, imageMimeType }) {
  const base = endpoint?.replace(/\/$/, '') || 'https://generativelanguage.googleapis.com/v1beta';
  const url = `${base}/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const promptText = `${SYSTEM_PROMPT}\n\n${USER_PROMPT}`;
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: promptText },
          { inline_data: { mime_type: imageMimeType, data: imageBase64 } }
        ]
      }
    ]
  };

  if (modelConfig?.generationConfig && typeof modelConfig.generationConfig === 'object') {
    body.generationConfig = modelConfig.generationConfig;
  }

  if (modelConfig?.safetySettings) {
    body.safetySettings = modelConfig.safetySettings;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(modelConfig?.headers || {})
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API 오류 (${response.status}): ${errText}`);
  }

  const json = await response.json();
  if (modelConfig?.responsePath) {
    return extractByPath(json, modelConfig.responsePath) || '';
  }

  const parts = json?.candidates?.[0]?.content?.parts;
  if (!parts || !Array.isArray(parts)) return '';
  return parts.map((p) => p?.text ?? '').join('').trim();
}

function extractByPath(obj, path) {
  if (!obj || !path) return undefined;
  const segments = Array.isArray(path) ? path : String(path).split('.');
  return segments.reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}
