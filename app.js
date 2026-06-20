/* ==========================================================================
   🏫 스마트 학급 자리배치 & 자리뽑기 - app.js
   ========================================================================== */

// 1. 애플리케이션 상태 관리 (State)
const state = {
  students: [],      // 파싱된 전체 학생 리스트 { name, gender }
  seats: [],         // 전체 좌석 리스트 { id, row, col, isActive, student, isLocked }
  cols: 5,           // 가로 열 개수
  rows: 5,           // 세로 행 개수
  isDrawing: false,  // 현재 룰렛 뽑기 애니메이션 실행 중 여부
  theme: 'dark',     // 테마 ('dark' | 'light')
  editingSeatId: null // 현재 모달에서 편집 중인 좌석 ID
};

// 2. 동물 리스트 (요청하신 필수 동물 포함)
const ANIMALS = [
  { emoji: '🐂', name: '한우' },
  { emoji: '🐄', name: '젖소' },
  { emoji: '🐖', name: '돼지' },
  { emoji: '🐓', name: '닭' },
  { emoji: '🦌', name: '사슴' },
  { emoji: '🐩', name: '푸들' },
  { emoji: '🐕', name: '골든리트리버' }
];

// Web Audio API를 이용한 음향 효과 신시사이저
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// 룰렛 회전 시 짧은 클릭음
function playClickSound() {
  try {
    initAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (e) {
    console.log("오디오 재생 실패:", e);
  }
}

// 배정 완료 시 경쾌한 종소리 (Chime)
function playSuccessSound() {
  try {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    
    // 두 개의 오실레이터를 사용해 화음 생성
    const frequencies = [523.25, 659.25]; // C5, E5 (도, 미)
    frequencies.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + (idx * 0.08));
      
      gain.gain.setValueAtTime(0.12, now + (idx * 0.08));
      gain.gain.exponentialRampToValueAtTime(0.01, now + (idx * 0.08) + 0.3);
      
      osc.start(now + (idx * 0.08));
      osc.stop(now + (idx * 0.08) + 0.3);
    });
  } catch (e) {
    console.log("오디오 재생 실패:", e);
  }
}

// 3. 앱 로드 및 초기화
window.onload = function() {
  // 로컬 스토리지에서 저장된 명렬 불러오기
  const savedRoster = localStorage.getItem('class_roster');
  if (savedRoster) {
    document.getElementById('studentInput').value = savedRoster;
  } else {
    // 기본 샘플 데이터 설정
    document.getElementById('studentInput').value = 
      "강감찬(남)\n이순신(남)\n신사임당(여)\n유관순(여)\n홍길동(남)\n김유신(남)\n장보고(남)\n허난설헌(여)\n임꺽정(남)\n논개(여)\n안중근(남)\n유재석(남)\n이효리(여)\n송강호(남)\n김태희(여)\n손흥민(남)\n봉준호(남)\n조수미(여)\n김연아(여)\n박세리(여)\n아이유(여)";
  }
  
  // 저장된 테마 불러오기
  const savedTheme = localStorage.getItem('class_theme');
  if (savedTheme) {
    state.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeUI();
  }

  parseRoster();
  
  // 좌석 레이아웃 불러오기
  const savedLayout = localStorage.getItem('class_layout_preset');
  if (savedLayout) {
    document.getElementById('layoutPreset').value = savedLayout;
  }
  
  applyLayoutPreset(true); // 초기 렌더링 시 기존 배치 정보(고정석) 복구용
  
  // 입력창 이벤트 리스너 추가
  document.getElementById('studentInput').addEventListener('input', parseRoster);
};

// 4. 테마 토글 함수
function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  localStorage.setItem('class_theme', state.theme);
  updateThemeUI();
}

function updateThemeUI() {
  const icon = document.getElementById('themeToggleIcon');
  const text = document.getElementById('themeToggleText');
  if (state.theme === 'light') {
    icon.innerText = '☀️';
    text.innerText = '라이트 모드';
  } else {
    icon.innerText = '🌙';
    text.innerText = '다크 모드';
  }
}

// 5. 학생 명렬 파서 (Roster Parser)
function parseRoster() {
  const text = document.getElementById('studentInput').value;
  
  // 줄바꿈, 쉼표, 탭, 세미콜론, 슬래시 및 다양한 공백(단일 공백 포함) 패턴으로 분할하여 파싱
  const lines = text.split(/[\n\r,\t\/;]+|\s+/).map(name => name.trim()).filter(name => name !== "");
  
  state.students = lines.map(item => {
    let name = item;
    let gender = 'unknown';
    
    // 성별 검출 (예: 홍길동(남), 김영희(여))
    const genderMatch = item.match(/\((남|여)\)$/);
    if (genderMatch) {
      gender = genderMatch[1] === '남' ? 'male' : 'female';
      name = item.replace(/\((남|여)\)$/, '').trim();
    }
    
    return { name, gender, raw: item };
  });

  // 통계 업데이트
  const total = state.students.length;
  const male = state.students.filter(s => s.gender === 'male').length;
  const female = state.students.filter(s => s.gender === 'female').length;

  document.getElementById('statTotal').innerText = total;
  document.getElementById('statMale').innerText = male;
  document.getElementById('statFemale').innerText = female;
  
  // 명렬에서 삭제된 학생은 현재 좌석 배치도에서도 실시간으로 제거 (UX 개선)
  let seatsChanged = false;
  state.seats.forEach(seat => {
    if (seat.student) {
      const stillExists = state.students.some(s => s.name === seat.student.name);
      if (!stillExists) {
        seat.student = null;
        seat.isLocked = false;
        seatsChanged = true;
      }
    }
  });

  if (seatsChanged) {
    saveSeatsState();
    renderSeatingChart();
    updateLockedCount();
  }
  
  // Roster 저장 시점
  localStorage.setItem('class_roster', text);
}

// 명렬 저장 경고 및 재파싱
function saveStudents() {
  parseRoster();
  alert('학생 명렬이 로컬 스토리지에 저장되었습니다.');
}

// 명렬 초기화
function resetRoster() {
  if (confirm('정말로 명렬을 초기화하시겠습니까?')) {
    document.getElementById('studentInput').value = '';
    parseRoster();
  }
}

// 6. 좌석 그리드 초기화 및 프리셋 적용
function applyLayoutPreset(restoreSaved = false) {
  const preset = document.getElementById('layoutPreset').value;
  const customColsGroup = document.getElementById('customColsGroup');
  
  if (preset === 'custom') {
    customColsGroup.style.display = 'flex';
    state.cols = parseInt(document.getElementById('customCols').value);
  } else {
    customColsGroup.style.display = 'none';
    state.cols = 5;
  }
  
  state.rows = 5; // 고정된 5행 기준
  const totalSlots = state.cols * state.rows;
  
  // 기존 배치 데이터 임시 백업 (고정석 백업)
  const lockBackup = {};
  const activeBackup = {};
  
  if (restoreSaved) {
    const savedSeats = localStorage.getItem('class_seats_state');
    if (savedSeats) {
      try {
        const parsed = JSON.parse(savedSeats);
        parsed.forEach(s => {
          lockBackup[s.id] = { isLocked: s.isLocked, student: s.student };
          activeBackup[s.id] = s.isActive;
        });
      } catch (e) {
        console.error("좌석 상태 파싱 실패:", e);
      }
    }
  } else {
    // 현재 메모리에 있는 좌석들의 고정석 백업
    state.seats.forEach(s => {
      lockBackup[s.id] = { isLocked: s.isLocked, student: s.student };
      activeBackup[s.id] = s.isActive;
    });
  }

  // 좌석 배열 생성
  state.seats = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const id = r * state.cols + c;
      let isActive = true;
      
      // 프리셋에 따른 비활성화(통로) 좌석 정의
      if (preset === '4-4-4-4-5') {
        // 5열 기준: 1~4분단은 4명, 5분단은 5명
        // 즉, Row 4 (마지막 행)의 Col 0, 1, 2, 3 (인덱스 20, 21, 22, 23) 비활성화
        if (r === 4 && c < 4) isActive = false;
      } else if (preset === '4-4-4-5-5') {
        // Col 0, 1, 2는 Row 4 비활성화 (인덱스 20, 21, 22)
        if (r === 4 && c < 3) isActive = false;
      } else if (preset === '5-5-5-5-2') {
        // Col 4(마지막 열)는 2명만 배치 (Row 2, 3, 4 비활성화: 인덱스 14, 19, 24)
        if (c === 4 && r >= 2) isActive = false;
      }

      // 백업이 존재하고 레이아웃 변경이 아닌 경우 활성 상태 복구
      if (restoreSaved && activeBackup[id] !== undefined) {
        isActive = activeBackup[id];
      }

      const seatObj = {
        id: id,
        row: r,
        col: c,
        isActive: isActive,
        student: null,
        isLocked: false
      };

      // 백업 데이터 복구 (학생 및 고정상태)
      if (lockBackup[id] && lockBackup[id].isLocked && isActive) {
        seatObj.isLocked = true;
        seatObj.student = lockBackup[id].student;
      }

      state.seats.push(seatObj);
    }
  }

  saveSeatsState();
  renderSeatingChart();
  updateLockedCount();
}

function changeCustomCols() {
  applyLayoutPreset();
}

// 로컬 스토리지에 좌석 정보 영구 저장
function saveSeatsState() {
  localStorage.setItem('class_seats_state', JSON.stringify(state.seats));
  localStorage.setItem('class_layout_preset', document.getElementById('layoutPreset').value);
}

// 7. 좌석 배치도 렌더링 함수
function renderSeatingChart() {
  const chart = document.getElementById('seatingChart');
  chart.innerHTML = '';
  chart.style.setProperty('--cols', state.cols);
  
  let activeSeatCounter = 1;

  state.seats.forEach(seat => {
    const seatEl = document.createElement('div');
    seatEl.className = 'seat';
    seatEl.dataset.id = seat.id;
    
    // 1. 비활성(통로) 좌석 렌더링
    if (!seat.isActive) {
      seatEl.classList.add('inactive');
      seatEl.innerHTML = `
        <span class="seat-name">통로</span>
      `;
      // 비활성 상태면 클릭 시 활성화/비활성화 전환 모달 열기 가능
      seatEl.addEventListener('click', () => openModal(seat.id));
      chart.appendChild(seatEl);
      return;
    }

    // 2. 활성 좌석 렌더링
    seatEl.innerHTML = `
      <span class="seat-number">${activeSeatCounter++}</span>
      <span class="seat-lock-badge">🔒</span>
      <div class="seat-animal"></div>
      <span class="seat-name">빈자리</span>
    `;

    // 학생이 배정된 경우
    if (seat.student) {
      seatEl.classList.add('occupied');
      const nameEl = seatEl.querySelector('.seat-name');
      const animalEl = seatEl.querySelector('.seat-animal');
      
      // 이름 뒤 성별 색상 클래스 추가
      if (seat.student.gender === 'male') {
        nameEl.style.color = '#3b82f6';
      } else if (seat.student.gender === 'female') {
        nameEl.style.color = '#ec4899';
      }
      
      nameEl.innerText = seat.student.name;
      animalEl.innerText = seat.student.animalEmoji || '🐂';
      animalEl.style.display = 'block';

      // 드래그 앤 드롭 설정 (배치된 학생 대상)
      if (!state.isDrawing) {
        seatEl.setAttribute('draggable', 'true');
        addDragAndDropEvents(seatEl);
      }
    }

    // 고정석 표시
    if (seat.isLocked) {
      seatEl.classList.add('locked');
    }

    // 클릭 시 모달 열기
    seatEl.addEventListener('click', () => {
      if (!state.isDrawing) {
        openModal(seat.id);
      }
    });

    chart.appendChild(seatEl);
  });
}

// 8. 드래그 앤 드롭 바인딩 함수 (학생 직접 스왑)
function addDragAndDropEvents(el) {
  el.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', el.dataset.id);
    el.style.opacity = '0.5';
  });

  el.addEventListener('dragend', () => {
    el.style.opacity = '1';
    // 드래그 오버 클래스 전체 초기화
    document.querySelectorAll('.seat').forEach(s => s.classList.remove('drag-over'));
  });

  el.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!el.classList.contains('inactive')) {
      el.classList.add('drag-over');
    }
  });

  el.addEventListener('dragleave', () => {
    el.classList.remove('drag-over');
  });

  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drag-over');
    
    const srcId = parseInt(e.dataTransfer.getData('text/plain'));
    const destId = parseInt(el.dataset.id);
    
    if (isNaN(srcId) || srcId === destId) return;

    const srcSeat = state.seats.find(s => s.id === srcId);
    const destSeat = state.seats.find(s => s.id === destId);

    if (srcSeat && destSeat && srcSeat.isActive && destSeat.isActive) {
      // 두 좌석의 학생 데이터 및 고정 여부 스왑
      const tempStudent = srcSeat.student;
      const tempLocked = srcSeat.isLocked;

      srcSeat.student = destSeat.student;
      srcSeat.isLocked = destSeat.isLocked;

      destSeat.student = tempStudent;
      destSeat.isLocked = tempLocked;

      playClickSound();
      saveSeatsState();
      renderSeatingChart();
      updateLockedCount();
    }
  });
}

// 9. 고정(Lock) 수 조절 및 카운터 업데이트
function updateLockedCount() {
  const count = state.seats.filter(s => s.isActive && s.isLocked).length;
  document.getElementById('lockedCountLabel').innerText = `🔒 고정 좌석: ${count}개`;
}

// 10. 모달창을 통한 정밀 제어 (고정석 배정, 통로 전환)
function openModal(seatId) {
  state.editingSeatId = seatId;
  const seat = state.seats.find(s => s.id === seatId);
  if (!seat) return;

  const modalOverlay = document.getElementById('modalOverlay');
  const modalTitle = document.getElementById('modalTitle');
  const toggleActiveBtn = document.getElementById('btnToggleActive');
  
  // 모달 활성화 및 제목 지정
  modalTitle.innerText = `${seatId + 1}번 좌석 세부 설정`;
  modalOverlay.classList.add('active');

  // 통로 버튼 및 고정 해제 버튼 문구 업데이트
  if (seat.isActive) {
    toggleActiveBtn.innerText = '🚧 통로 설정 (비활성)';
    toggleActiveBtn.className = 'btn btn-danger';
  } else {
    toggleActiveBtn.innerText = '✅ 좌석 복구 (활성화)';
    toggleActiveBtn.className = 'btn btn-success';
  }

  // 학생 선택 그리드 빌드
  const grid = document.getElementById('modalStudentGrid');
  grid.innerHTML = '';

  if (!seat.isActive) {
    grid.innerHTML = '<div style="grid-column: span 3; text-align: center; color: var(--text-muted); font-size: 0.9rem; padding: 20px;">비활성화된 좌석입니다. 학생을 배정할 수 없습니다.</div>';
    return;
  }

  // 1. "선택 없음 / 고정 없음" 버튼
  const noneBtn = document.createElement('button');
  noneBtn.className = `student-select-btn ${!seat.student ? 'selected' : ''}`;
  noneBtn.innerText = '❌ 배정 안함';
  noneBtn.onclick = () => selectStudentForSeat(null);
  grid.appendChild(noneBtn);

  // 2. 전체 명렬 학생 버튼 추가
  state.students.forEach(student => {
    // 다른 좌석에 이미 고정되어 있는지 확인
    const isLockedElsewhere = state.seats.some(s => s.id !== seatId && s.isActive && s.isLocked && s.student && s.student.name === student.name);
    
    const btn = document.createElement('button');
    btn.className = 'student-select-btn';
    if (seat.student && seat.student.name === student.name) {
      btn.classList.add('selected');
    }
    
    btn.innerText = student.name;
    
    if (isLockedElsewhere) {
      btn.disabled = true;
      btn.style.opacity = '0.3';
      btn.title = '다른 자리에 고정되어 있음';
    } else {
      btn.onclick = () => selectStudentForSeat(student);
    }
    
    grid.appendChild(btn);
  });
}

function closeModal(e) {
  document.getElementById('modalOverlay').classList.remove('active');
  state.editingSeatId = null;
}

// 모달에서 학생 고정 적용
function selectStudentForSeat(student) {
  if (state.editingSeatId === null) return;
  const seat = state.seats.find(s => s.id === state.editingSeatId);
  if (!seat) return;

  if (student === null) {
    seat.student = null;
    seat.isLocked = false;
  } else {
    // 학생 지정 및 고정(Lock) 처리
    // 무작위로 동물을 지정 (동물 데이터가 없었던 경우에만 신규 할당)
    const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
    
    seat.student = {
      name: student.name,
      gender: student.gender,
      animalEmoji: animal.emoji,
      animalName: animal.name
    };
    seat.isLocked = true;
  }

  saveSeatsState();
  renderSeatingChart();
  updateLockedCount();
  closeModal();
}

// 좌석 활성/비활성 토글
function toggleSeatActive() {
  if (state.editingSeatId === null) return;
  const seat = state.seats.find(s => s.id === state.editingSeatId);
  if (!seat) return;

  seat.isActive = !seat.isActive;
  // 비활성화되면 담겨있던 학생 정보 초기화
  if (!seat.isActive) {
    seat.student = null;
    seat.isLocked = false;
  }

  saveSeatsState();
  renderSeatingChart();
  updateLockedCount();
  closeModal();
}

// 개별 고정 해제
function clearSeatLock() {
  if (state.editingSeatId === null) return;
  const seat = state.seats.find(s => s.id === state.editingSeatId);
  if (!seat) return;

  seat.isLocked = false;
  saveSeatsState();
  renderSeatingChart();
  updateLockedCount();
  closeModal();
}

// 11. 자리 배치 핵심 알고리즘 (Fisher-Yates 셔플 기반)

// 셔플 Helper
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 배치 사전 검증
function validateArrangement() {
  if (state.students.length === 0) {
    alert('등록된 학생 명렬이 없습니다. 왼쪽에서 명렬을 입력해 주세요.');
    return false;
  }

  // 1. 활성 좌석 수 구하기
  const activeSeats = state.seats.filter(s => s.isActive);
  if (activeSeats.length < state.students.length) {
    alert(`좌석 수(${activeSeats.length}개)가 학생 수(${state.students.length}명)보다 적습니다. 레이아웃을 확장하거나 통로를 좌석으로 복구하세요.`);
    return false;
  }

  return true;
}

// 즉시 무작위 배치 (Instant Arrange)
function arrangeInstantly() {
  if (!validateArrangement()) return;

  // 1. 고정되어 있지 않은 학생들 추출
  const lockedStudentNames = state.seats
    .filter(s => s.isActive && s.isLocked && s.student)
    .map(s => s.student.name);
  
  const freeStudents = state.students
    .filter(student => !lockedStudentNames.includes(student.name));

  // 2. 자유 학생 리스트 무작위 셔플
  const shuffledStudents = shuffleArray(freeStudents);

  // 3. 고정석이 아닌 활성 좌석들을 랜덤하게 섞어 차례로 채우기
  let studentIdx = 0;
  state.seats.forEach(seat => {
    if (!seat.isActive) return;
    
    // 고정석은 유지
    if (seat.isLocked) return;

    if (studentIdx < shuffledStudents.length) {
      const student = shuffledStudents[studentIdx++];
      const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
      
      seat.student = {
        name: student.name,
        gender: student.gender,
        animalEmoji: animal.emoji,
        animalName: animal.name
      };
    } else {
      seat.student = null; // 남는 좌석은 빈자리 처리
    }
  });

  playSuccessSound();
  saveSeatsState();
  renderSeatingChart();
}

// 🎰 룰렛 순차 뽑기 (Roulette Sequence Arrange)
function arrangeWithRoulette() {
  if (!validateArrangement()) return;
  if (state.isDrawing) return;

  // UI 제어 장치들 비활성화
  state.isDrawing = true;
  toggleControlAvailability(false);

  // 1. 고정되어 있지 않은 학생 추출 및 셔플
  const lockedStudentNames = state.seats
    .filter(s => s.isActive && s.isLocked && s.student)
    .map(s => s.student.name);
  
  const freeStudents = state.students
    .filter(student => !lockedStudentNames.includes(student.name));
  
  let shuffledStudents = shuffleArray(freeStudents);

  // 2. 룰렛 대상 좌석 추출 (활성이며 고정이 아닌 좌석)
  const targetSeats = state.seats.filter(s => s.isActive && !s.isLocked);
  
  // 우선 기존의 고정이 아닌 좌석 정보 초기화하여 화면 갱신
  targetSeats.forEach(s => {
    s.student = null;
  });
  renderSeatingChart();

  // 3. 룰렛 속도 설정값 파싱
  const speedVal = document.getElementById('rouletteSpeed').value;
  let steps = 12; // 한 자리당 롤링 프레임 횟수
  let intervalMs = 45; // 프레임간 간격
  let delayBetweenSeats = 180; // 자리 간 전환 지연
  
  if (speedVal === 'slow') {
    steps = 15;
    intervalMs = 70;
    delayBetweenSeats = 300;
  } else if (speedVal === 'fast') {
    steps = 8;
    intervalMs = 30;
    delayBetweenSeats = 100;
  }

  let seatIndex = 0;

  // 재귀적 순차 뽑기 구동 함수
  function drawNextSeat() {
    // 모든 좌석 배치가 끝나면 완료 처리
    if (seatIndex >= targetSeats.length || seatIndex >= shuffledStudents.length) {
      state.isDrawing = false;
      toggleControlAvailability(true);
      playSuccessSound();
      saveSeatsState();
      renderSeatingChart();
      return;
    }

    const currentSeat = targetSeats[seatIndex];
    const seatDOM = document.querySelector(`.seat[data-id="${currentSeat.id}"]`);
    
    if (!seatDOM) return;
    
    // 그리는 중임을 알리는 스타일 부여
    seatDOM.classList.add('drawing');
    
    let currentStep = 0;
    
    const rouletteTimer = setInterval(() => {
      // 롤링되는 동안에는 전체 자유 학생 수 및 전체 동물 리스트 중 아무나 무작위 매칭 표시
      const tempStudent = shuffledStudents[Math.floor(Math.random() * shuffledStudents.length)];
      const tempAnimal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
      
      const nameEl = seatDOM.querySelector('.seat-name');
      const animalEl = seatDOM.querySelector('.seat-animal');
      
      nameEl.innerText = tempStudent.name;
      animalEl.innerText = tempAnimal.emoji;
      animalEl.style.display = 'block';
      
      // 글자 색상 무작위 전환
      nameEl.style.color = 'var(--accent)';
      
      playClickSound();
      currentStep++;

      // 룰렛 종료 시점
      if (currentStep >= steps) {
        clearInterval(rouletteTimer);
        
        // 최종 결정된 학생 배정
        const finalStudent = shuffledStudents[seatIndex];
        const finalAnimal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
        
        currentSeat.student = {
          name: finalStudent.name,
          gender: finalStudent.gender,
          animalEmoji: finalAnimal.emoji,
          animalName: finalAnimal.name
        };

        // DOM 상태 반영 및 클래스 교체
        seatDOM.classList.remove('drawing');
        seatDOM.classList.add('occupied');
        
        const finalNameEl = seatDOM.querySelector('.seat-name');
        const finalAnimalEl = seatDOM.querySelector('.seat-animal');
        
        finalNameEl.innerText = finalStudent.name;
        finalAnimalEl.innerText = finalAnimal.emoji;
        
        if (finalStudent.gender === 'male') {
          finalNameEl.style.color = '#3b82f6';
        } else if (finalStudent.gender === 'female') {
          finalNameEl.style.color = '#ec4899';
        } else {
          finalNameEl.style.color = 'var(--text-main)';
        }

        // 통통 튀는 애니메이션 트리거를 위해 클래스 재조정
        seatDOM.style.animation = 'none';
        seatDOM.offsetHeight; // Reflow 트리거
        seatDOM.style.animation = 'popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)';

        // 다음 자리 진행
        seatIndex++;
        setTimeout(drawNextSeat, delayBetweenSeats);
      }
    }, intervalMs);
  }

  // 첫 번째 자리 드로우 작동 시작
  drawNextSeat();
}

// 룰렛 진행 중 UI 상태 제어
function toggleControlAvailability(enable) {
  const elements = [
    document.getElementById('studentInput'),
    document.getElementById('layoutPreset'),
    document.getElementById('customCols'),
    document.getElementById('rouletteSpeed'),
    document.getElementById('btnInstant'),
    document.getElementById('btnRoulette'),
    document.querySelector('.btn-primary'),
    document.querySelector('.btn-secondary')
  ];

  elements.forEach(el => {
    if (el) el.disabled = !enable;
  });
}

// 배치 청소 (초기화)
function clearArrangement() {
  if (confirm('고정 좌석을 제외한 배치 결과를 지우시겠습니까?')) {
    state.seats.forEach(seat => {
      if (!seat.isLocked) {
        seat.student = null;
      }
    });
    saveSeatsState();
    renderSeatingChart();
  }
}

// 12. 브라우저 인쇄 모드 호출
function printChart() {
  window.print();
}
