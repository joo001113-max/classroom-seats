# 🏫 학급 자리배치 및 자리뽑기 웹 프로그램 기획·개발 가이드

본 문서는 **antigravity**가 제작할 수 있도록 작성된 **학급 자리배치 및 자리뽑기 웹 애플리케이션**의 세부 요구사항 및 구현 가이드입니다. 

---

## 1. 프로젝트 개요
* **목적**: 교사가 학생 명렬을 등록하고, 공정하고 재미있는 방식(랜덤, 룰렛)으로 1인용 학급 자리를 배치하는 웹 애플리케이션.
* **대상 인원**: 총 21명 ~ 22명
* **좌석 형태**: 짝 없이 **혼자 앉는 형태 (1인 1좌석)**
* **현재 좌석 구조 (21명 기준)**: 교탁을 중심으로 뒤로 갈수록 인원이 배치되는 구조 또는 열 기준 배치. 
    * 사용자 제시 구조: `4 4 4 4 5` 형태로 교탁 앞에 배치 (총 21명)
    * 22명일 경우 유연하게 `4 4 4 5 5` 또는 `4 4 4 4 6` 등으로 확장 가능한 그리드 시스템 적용.

---

## 2. 핵심 기능 요구사항 (Functional Requirements)

### ① 학생 명렬 관리 (CRUD & 저장)
* **텍스트 입력**: 줄바꿈이나 쉼표(,)로 구분하여 학생 이름을 한 번에 붙여넣기 등록.
* **명렬 저장**: 브라우저를 닫아도 유지되도록 `localStorage`를 활용해 자동 저장.
* **인원수 체크**: 현재 등록된 인원수가 실시간으로 표시되며, 21~22명 범위를 시각적으로 확인 가능.

### ② 자리 배치 방식 (뽑기 애니메이션)
* **순각 랜덤 배치 (Instant Random)**: 버튼 클릭 시 즉시 21~22명의 자리가 무작위로 뒤섞여 배치됨.
* **룰렛/드럼 뽑기 (Roulette / Sequence Animation)**: 
    * 한 명씩 자리가 지정되는 연출 효과.
    * 교탁 앞 첫 번째 자리부터 순서대로 학생 이름이 가상 룰렛처럼 빙글빙글 돌다가 멈추며 배치되는 시각 효과 제공.

### ③ 좌석 배치도 시각화 (UI Layout)
* 교탁(Teacher's Desk)의 위치가 상단에 명확히 표시됨.
* **21명 배치 구조 (`4 4 4 4 5`) 구현 방법**:
    * **행(Row) 중심 배치**: 1분단~4분단은 4명씩, 마지막 5분단은 5명이 앉는 형태 또는 가로/세로 그리드를 교사가 인지하기 쉽게 배치.
    * 웹 UI에서는 CSS Grid를 활용하여 `교탁` 아래에 배치 테이블을 동적으로 생성.

---

## 3. 화면 설계 (Wireframe & UI UX)

### Layout 컴포넌트 구조
1.  **Header**: 타이틀 ("🎯 antigravity의 스마트 학급 자리뽑기") 및 설정 버튼.
2.  **Sidebar (좌측 또는 팝업)**: 학생 명렬 입력창 (Textarea), 저장/초기화 버튼, 인원수 카운터.
3.  **Main Dashboard (우측)**: 
    * **상단**: `[교탁]` 인디케이터 및 제어 버튼 (`전체 랜덤 배치`, `룰렛 순차 뽑기`, `배치 초기화`).
    * **중앙**: 좌석 배치 그리드 (21~22개 공간). 뽑히기 전에는 '빈 자리' 혹은 번호로 표시되며, 뽑히면 학생 이름이 애니메이션과 함께 등장.

---

## 4. 기술 스택 제안 (Tech Stack)
antigravity의 신속한 개발 및 배포를 위해 **Serverless 단일 HTML 파일** 또는 **Vite + React / Vue**를 추천합니다. 여기서는 별도의 서버 없이 브라우저에서 바로 실행 가능한 **HTML5 + CSS3 + Vanilla JavaScript (ES6+)** 기반의 구조를 제시합니다.

---

## 5. 핵심 소스코드 아키텍처 (프로토타입 가이드)

antigravity 가 즉시 커스텀하여 개발할 수 있는 단일 파일 프로토타입 코드 구조입니다.

```html
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>스마트 학급 자리뽑기</title>
    <style>
        :root {
            --primary-color: #4a90e2;
            --accent-color: #ff6b6b;
            --bg-color: #f8f9fa;
            --seat-bg: #ffffff;
        }
        body {
            font-family: 'Malgun Gothic', sans-serif;
            background-color: var(--bg-color);
            margin: 0;
            padding: 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
        }
        .container {
            max-width: 1000px;
            width: 100%;
            display: grid;
            grid-template-columns: 300px 1fr;
            gap: 20px;
        }
        /* 입력창 및 설정 스타일 */
        .settings-panel {
            background: white;
            padding: 20px;
            border-radius: 12px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        }
        textarea {
            width: 100%;
            height: 200px;
            resize: none;
            margin-bottom: 10px;
            padding: 10px;
            box-sizing: border-box;
            border: 1px solid #ddd;
            border-radius: 6px;
        }
        button {
            width: 100%;
            padding: 12px;
            background-color: var(--primary-color);
            color: white;
            border: none;
            border-radius: 6px;
            font-weight: bold;
            cursor: pointer;
            margin-bottom: 8px;
        }
        button:hover { opacity: 0.9; }
        
        /* 자리 배치도 스타일 */
        .classroom-panel {
            background: white;
            padding: 20px;
            border-radius: 12px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            text-align: center;
        }
        .teacher-desk {
            width: 150px;
            background: #6c757d;
            color: white;
            padding: 10px;
            margin: 0 auto 30px auto;
            border-radius: 4px;
            font-weight: bold;
        }
        
        /* 4 4 4 4 5 구조를 위한 그리드 설정 */
        /* 총 5개의 분단(열) 구조로 배치 예시 */
        .seating-chart {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 15px;
            justify-items: center;
        }
        .seat {
            width: 80px;
            height: 80px;
            background: var(--seat-bg);
            border: 2px solid #e9ecef;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            font-size: 14px;
            transition: all 0.3s ease;
            box-shadow: inset 0 0 5px rgba(0,0,0,0.05);
        }
        .seat.occupied {
            background: #e3faf2;
            border-color: #20c997;
            color: #0ca678;
            animation: popIn 0.4s ease-out;
        }
        @keyframes popIn {
            0% { transform: scale(0.8); opacity: 0; }
            100% { transform: scale(1); opacity: 1; }
        }
    </style>
</head>
<body>

    <h1>🏫 스마트 학급 자리뽑기 WebApp</h1>
    
    <div class="container">
        <!-- 왼쪽: 학생 관리 -->
        <div class="settings-panel">
            <h3>👥 학생 명렬 등록</h3>
            <textarea id="studentInput" placeholder="이름을 줄바꿈이나 쉼표로 구분하여 입력하세요...&#10;예시:&#10;강감찬&#10;이순신&#10;홍길동"></textarea>
            <div id="studentCount">등록된 인원: 0명</div>
            <button onclick="saveStudents()">명렬 저장</button>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 15px 0;">
            <button onclick="arrangeInstantly()" style="background-color: #20c997;">⚡ 즉시 랜덤 배치</button>
            <button onclick="arrangeWithRoulette()" style="background-color: var(--accent-color);">🎰 룰렛 순차 뽑기</button>
        </div>

        <!-- 오른쪽: 교실 자리 배치도 -->
        <div class="classroom-panel">
            <div class="teacher-desk">교 탁</div>
            <div class="seating-chart" id="seatingChart">
                <!-- 자리가 자바스크립트로 동적 생성됩니다 -->
            </div>
        </div>
    </div>

    <script>
        const TOTAL_SEATS = 22; 

        window.onload = function() {
            const saved = localStorage.getItem('student_list');
            if(saved) {
                document.getElementById('studentInput').value = saved;
            }
            updateCount();
            renderEmptySeats();
        };

        function getStudents() {
            const text = document.getElementById('studentInput').value;
            return text.split(/[\n,]+/).map(name => name.trim()).filter(name => name !== "");
        }

        function updateCount() {
            const students = getStudents();
            document.getElementById('studentCount').innerText = `등록된 인원: ${students.length}명`;
        }

        document.getElementById('studentInput').addEventListener('input', updateCount);

        function saveStudents() {
            const text = document.getElementById('studentInput').value;
            localStorage.setItem('student_list', text);
            alert('명렬이 브라우저에 저장되었습니다!');
        }

        function renderEmptySeats() {
            const chart = document.getElementById('seatingChart');
            chart.innerHTML = '';
            
            for(let i = 1; i <= TOTAL_SEATS; i++) {
                const seat = document.createElement('div');
                seat.className = 'seat';
                seat.id = `seat-${i}`;
                seat.innerText = `${i}`;
                chart.appendChild(seat);
            }
        }

        function shuffle(array) {
            for (let i = array.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [array[i], array[array[j]]] = [array[j], array[i]];
            }
            return array;
        }

        function arrangeInstantly() {
            let students = getStudents();
            if(students.length === 0) return alert('학생 명렬을 입력해주세요.');
            
            renderEmptySeats();
            students = shuffle(students);

            students.forEach((student, index) => {
                const seat = document.getElementById(`seat-${index + 1}`);
                if(seat) {
                    seat.innerText = student;
                    seat.classList.add('occupied');
                }
            });
        }

        function arrangeWithRoulette() {
            let students = getStudents();
            if(students.length === 0) return alert('학생 명렬을 입력해주세요.');
            
            renderEmptySeats();
            students = shuffle(students);
            
            let currentSeatIndex = 0;

            function drawNextSeat() {
                if (currentSeatIndex >= students.length) return;

                const seat = document.getElementById(`seat-${currentSeatIndex + 1}`);
                let rouletteCount = 0;
                
                const interval = setInterval(() => {
                    seat.innerText = students[Math.floor(Math.random() * students.length)];
                    seat.style.color = '#999';
                    rouletteCount++;

                    if (rouletteCount > 10) {
                        clearInterval(interval);
                        seat.innerText = students[currentSeatIndex];
                        seat.style.color = '#0ca678';
                        seat.classList.add('occupied');
                        
                        currentSeatIndex++;
                        setTimeout(drawNextSeat, 200);
                    }
                }, 50);
            }

            drawNextSeat();
        }
    </script>
</body>
</html>
```

---

## 6. antigravity를 위한 추가 확장 아이디어 (Level Up)
1.  **특정 자리 고정 기능 (Fix Seat)**: 앞자리에 반드시 앉아야 하는 시력 저하 학생이나 배려 대상자를 위해 특정 자리를 미리 선점(Lock)해두고 나머지 자리만 랜덤으로 돌리는 기능 추가.
2.  **남/여 분리 혹은 섞기**: 명렬 뒤에 성별을 표시(예: 홍길동(남))하여 남녀가 골고루 섞이거나 번갈아 앉도록 알고리즘 고도화.
3.  **엑셀 파일 다운로드/업로드**: `xlsx.js` 라이브러리를 추가하여 학년 초에 받은 엑셀 명렬표를 그대로 업로드하고, 최종 완성된 자리 배치도를 엑셀 파일 형태로 내려받는 기능.
4.  **21인/22인 구조 가변 그리드**: 인원수가 21명일 때는 `4 4 4 4 5` 배열 구조의 CSS Grid template을 적용하고, 22명일 때는 `4 4 4 5 5` 등으로 미세 조정할 수 있는 레이아웃 토글 스위치 제공.
