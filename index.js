/**
 * ========================================================
 * 한-러 모던 번역기 JavaScript 비동기 제어 및 편의기능 스크립트
 * ========================================================
 */

// DOM 요소 취득
const sourceText = document.getElementById('sourceText');
const charCounter = document.getElementById('charCounter');
const btnClear = document.getElementById('btnClear');
const btnTranslate = document.getElementById('btnTranslate');
const btnCopy = document.getElementById('btnCopy');
const placeholderText = document.getElementById('placeholderText');
const resultText = document.getElementById('resultText');
const loader = document.getElementById('loader');
const historyList = document.getElementById('historyList');
const btnClearHistory = document.getElementById('btnClearHistory');
const emptyHistory = document.getElementById('emptyHistory');

// 번역 히스토리를 저장할 배열 (최대 10개 유지)
let translationHistory = [];

/**
 * 앱 초기화 함수
 */
function init() {
    // 로컬 스토리지에서 번역 기록 불러오기
    loadHistoryFromStorage();
    
    // 이벤트 리스너 등록
    sourceText.addEventListener('input', handleTextInput);
    btnClear.addEventListener('click', clearInput);
    btnTranslate.addEventListener('click', handleTranslation);
    btnCopy.addEventListener('click', copyTranslationResult);
    btnClearHistory.addEventListener('click', clearHistory);
}

/**
 * 텍스트 입력 시 글자수 카운트 및 제한
 */
function handleTextInput() {
    const textLength = sourceText.value.length;
    charCounter.textContent = `${textLength} / 1000자`;
    
    // 입력 글자 수가 넘칠 경우 강제 슬라이싱 (안전을 위한 이중 잠금)
    if (textLength > 1000) {
        sourceText.value = sourceText.value.substring(0, 1000);
        charCounter.textContent = `1000 / 1000자`;
    }
}

/**
 * 입력창 초기화
 */
function clearInput() {
    sourceText.value = '';
    charCounter.textContent = '0 / 1000자';
    sourceText.focus();
}

/**
 * 한국어를 러시아어로 번역하는 핵심 비동기 함수
 */
async function handleTranslation() {
    const textToTranslate = sourceText.value.trim();
    
    // 입력값 유효성 검사
    if (!textToTranslate) {
        alert('번역할 한국어 내용을 입력해 주세요.');
        sourceText.focus();
        return;
    }
    
    // 로딩 상태 UI 셋업
    setLoadingState(true);
    
    try {
        // MyMemory API 호출 경로설정 (한국어 ko -> 러시아어 ru)
        const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(textToTranslate)}&langpair=ko|ru`;
        
        const response = await fetch(apiUrl);
        if (!response.ok) {
            throw new Error('네트워크 응답이 원활하지 않습니다.');
        }
        
        const data = await response.json();
        
        // 결과 파싱
        if (data.responseData && data.responseData.translatedText) {
            const translatedResult = data.responseData.translatedText;
            
            // 번역 결과 화면 표시
            displayResult(translatedResult);
            
            // 번역 내역을 로컬 저장소 및 히스토리에 추가
            addHistoryRecord(textToTranslate, translatedResult);
        } else {
            throw new Error('번역 데이터를 읽어오지 못했습니다.');
        }
    } catch (error) {
        console.error('Translation Error:', error);
        displayError('번역 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
        // 로딩 종료 UI 복구
        setLoadingState(false);
    }
}

/**
 * 로딩 상태에 따른 UI 제어 함수
 * @param {boolean} isLoading - 로딩 여부
 */
function setLoadingState(isLoading) {
    if (isLoading) {
        // 로딩 중일 때: 로더 띄우고, 기존 글씨 숨기며 버튼 비활성화
        loader.style.display = 'flex';
        resultText.style.display = 'none';
        placeholderText.style.display = 'none';
        btnTranslate.disabled = true;
        btnTranslate.style.opacity = '0.7';
    } else {
        // 로딩 완료 후: 로더 내리고 버튼 정상화
        loader.style.display = 'none';
        btnTranslate.disabled = false;
        btnTranslate.style.opacity = '1';
    }
}

/**
 * 번역 성공 결과 렌더링
 * @param {string} text - 러시아어 결과 텍스트
 */
function displayResult(text) {
    placeholderText.style.display = 'none';
    resultText.textContent = text;
    resultText.style.display = 'block';
}

/**
 * 번역 에러 발생 시 UI 처리
 * @param {string} message - 에러 메시지
 */
function displayError(message) {
    placeholderText.style.display = 'none';
    resultText.innerHTML = `<span style="color: var(--danger-color); font-weight: 500;">⚠️ ${message}</span>`;
    resultText.style.display = 'block';
}

/**
 * 번역 결과 클립보드 복사
 */
async function copyTranslationResult() {
    const textToCopy = resultText.textContent;
    const isPlaceholderActive = placeholderText.style.display !== 'none';
    
    if (isPlaceholderActive || !textToCopy || textToCopy.startsWith('⚠️')) {
        alert('복사할 번역 결과가 없습니다.');
        return;
    }
    
    try {
        await navigator.clipboard.writeText(textToCopy);
        
        // 사용자 복사 피드백 모션
        const originalText = btnCopy.textContent;
        btnCopy.textContent = '복사 완료!';
        btnCopy.style.background = 'var(--success-color)';
        btnCopy.style.color = '#ffffff';
        
        // 1.5초 후 복사 버튼 원상 복구
        setTimeout(() => {
            btnCopy.textContent = originalText;
            btnCopy.style.background = 'rgba(255, 255, 255, 0.05)';
            btnCopy.style.color = 'var(--text-secondary)';
        }, 1500);
    } catch (err) {
        console.error('Copy Failed:', err);
        alert('클립보드 복사에 실패했습니다.');
    }
}

/**
 * 로컬 스토리지에서 기록 불러오기
 */
function loadHistoryFromStorage() {
    const rawHistory = localStorage.getItem('ko_ru_translation_history');
    if (rawHistory) {
        try {
            translationHistory = JSON.parse(rawHistory);
            renderHistoryUI();
        } catch (e) {
            console.error('Storage parse error:', e);
            translationHistory = [];
        }
    }
}

/**
 * 새로운 번역 내역 추가
 * @param {string} source - 원문(한국어)
 * @param {string} result - 번역문(러시아어)
 */
function addHistoryRecord(source, result) {
    // 중복 기록 방지 (동일한 원문이 있으면 기존의 것 삭제하고 최신화)
    translationHistory = translationHistory.filter(item => item.source !== source);
    
    // 가장 앞에 새로운 데이터 삽입
    translationHistory.unshift({ source, result });
    
    // 히스토리는 최대 10개만 유지하도록 제한
    if (translationHistory.length > 10) {
        translationHistory.pop();
    }
    
    // 로컬 스토리지에 데이터 저장 및 UI 갱신
    localStorage.setItem('ko_ru_translation_history', JSON.stringify(translationHistory));
    renderHistoryUI();
}

/**
 * 번역 히스토리 목록 화면 렌더링
 */
function renderHistoryUI() {
    // 비어있는 상태 처리
    if (translationHistory.length === 0) {
        emptyHistory.style.display = 'block';
        
        // 기존 리스트 아이템 제거 (empty 안내 메시지 제외)
        const items = historyList.querySelectorAll('.history-item');
        items.forEach(item => item.remove());
        return;
    }
    
    emptyHistory.style.display = 'none';
    
    // 기존 동적 아이템들 전부 초기화 후 다시 그리기
    const existingItems = historyList.querySelectorAll('.history-item');
    existingItems.forEach(item => item.remove());
    
    translationHistory.forEach(item => {
        const li = document.createElement('li');
        li.className = 'history-item';
        
        // 원문 레이아웃 구성
        const sourceDiv = document.createElement('div');
        sourceDiv.className = 'history-query';
        sourceDiv.textContent = item.source;
        
        // 번역결과 레이아웃 구성
        const resultDiv = document.createElement('div');
        resultDiv.className = 'history-result';
        resultDiv.textContent = item.result;
        
        li.appendChild(sourceDiv);
        li.appendChild(resultDiv);
        
        // 클릭 시 번역창에 다시 로드해주는 미세 편의 기능 탑재
        li.addEventListener('click', () => {
            sourceText.value = item.source;
            handleTextInput();
            displayResult(item.result);
        });
        
        historyList.appendChild(li);
    });
}

/**
 * 번역 히스토리 전체 지우기
 */
function clearHistory() {
    if (translationHistory.length === 0) return;
    
    if (confirm('모든 번역 최근 기록을 삭제하시겠습니까?')) {
        translationHistory = [];
        localStorage.removeItem('ko_ru_translation_history');
        renderHistoryUI();
    }
}

// 스크립트 로드 시 초기화 트리거 실행
document.addEventListener('DOMContentLoaded', init);
