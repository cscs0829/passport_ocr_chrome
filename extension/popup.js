const fileInput = document.getElementById('fileInput');
const preview = document.getElementById('preview');
const modelSelect = document.getElementById('model');
const btnRun = document.getElementById('btnRun');
const btnExport = document.getElementById('btnExport');
const btnClear = document.getElementById('btnClear');
const resultJson = document.getElementById('resultJson');
const sheetNameInput = document.getElementById('sheetName');
const fileNameInput = document.getElementById('fileName');
const multiSheetCheckbox = document.getElementById('multiSheet');

let currentImageBase64 = null;
let currentImageMime = null;
let parsedRows = [];
let defaults = null;

init();

async function init() {
  defaults = await sendMessage({ type: 'GET_DEFAULTS' });
  const models = defaults.models || [];
  modelSelect.innerHTML = '';
  for (const m of models) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label || m.id;
    if (m.id === (defaults.defaultModel || 'gpt-4o-mini')) opt.selected = true;
    modelSelect.appendChild(opt);
  }

  fileInput.addEventListener('change', onFileChange);
  btnRun.addEventListener('click', onRun);
  btnExport.addEventListener('click', onExport);
  btnClear.addEventListener('click', onClear);
}

function onClear() {
  currentImageBase64 = null;
  currentImageMime = null;
  parsedRows = [];
  preview.innerHTML = '';
  resultJson.textContent = '';
  btnExport.disabled = true;
  btnClear.disabled = true;
}

function onFileChange(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const base64 = reader.result.split(',')[1];
    currentImageBase64 = base64;
    currentImageMime = file.type || 'image/png';
    const img = new Image();
    img.src = `data:${file.type};base64,${base64}`;
    img.onload = () => {
      preview.innerHTML = '';
      preview.appendChild(img);
    };
  };
  reader.readAsDataURL(file);
}

async function onRun() {
  if (!currentImageBase64) {
    alert('이미지를 먼저 선택하세요.');
    return;
  }
  btnRun.disabled = true;
  resultJson.textContent = '처리 중...';

  const model = modelSelect.value || defaults.defaultModel || 'gpt-4o-mini';
  const resp = await sendMessage({
    type: 'RUN_OCR',
    payload: {
      imageBase64: currentImageBase64,
      imageMimeType: currentImageMime,
      model,
      endpoint: defaults.endpoint
    }
  });

  btnRun.disabled = false;
  if (!resp.ok) {
    resultJson.textContent = `에러: ${resp.error}`;
    return;
  }

  let text = resp.resultText;
  try {
    // Expecting list-of-lists JSON
    const json = JSON.parse(text);
    if (!Array.isArray(json)) throw new Error('JSON 배열이 아닙니다');
    parsedRows = json;
    resultJson.textContent = JSON.stringify(json, null, 2);
    btnExport.disabled = false;
    btnClear.disabled = false;
  } catch (e) {
    resultJson.textContent = `JSON 파싱 실패. 원문\n\n${text}`;
  }
}

async function onExport() {
  if (!parsedRows?.length) return;
  const header = [
    '여권번호','성(Surname)','이름(Given Names)','한글성명','국적','생년월일','주민등록번호','성별','기간만료일'
  ];
  const rows = parsedRows;
  const workbook = XLSX.utils.book_new();

  const autoFit = (ws, data) => {
    const colWidths = data[0].map((_, colIdx) => {
      let max = 10;
      for (let i = 0; i < data.length; i++) {
        const cell = data[i][colIdx] == null ? '' : String(data[i][colIdx]);
        max = Math.max(max, cell.length + 2);
      }
      return { wch: Math.min(max, 40) };
    });
    ws['!cols'] = colWidths;
  };

  const baseSheetName = (sheetNameInput?.value?.trim()) || 'OCR';
  const useMulti = !!multiSheetCheckbox?.checked;

  if (useMulti && rows.length > 1) {
    rows.forEach((r, idx) => {
      const data = [header, r];
      const ws = XLSX.utils.aoa_to_sheet(data);
      autoFit(ws, data);
      XLSX.utils.book_append_sheet(workbook, ws, `${baseSheetName}_${idx + 1}`);
    });
  } else {
    const data = [header, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(data);
    autoFit(ws, data);
    XLSX.utils.book_append_sheet(workbook, ws, baseSheetName);
  }
  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const suggested = (fileNameInput?.value?.trim()) || `passport_ocr_${new Date().toISOString().slice(0,10)}.xlsx`;
  const safe = suggested.toLowerCase().endsWith('.xlsx') ? suggested : `${suggested}.xlsx`;
  a.download = safe;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// CSV 내보내기는 사용하지 않으므로 보조 함수 제거

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (resp) => resolve(resp));
  });
}
