# 가계부 MVP (0.1.0)

Windows 개인용 가계부의 새 프로젝트 뼈대입니다. 이전 React 프로젝트의 월별 수입·지출, 거래 입력·수정 기능을 참고했으며 소스는 새로 작성했습니다. 계정, 서버 없이 PC 내부 SQLite 파일에 저장합니다.

## 1. Windows 개발 환경

- Node.js 22.13 이상 (LTS 권장)
- pnpm 11.25.0: PowerShell에서 `npm install -g pnpm@11.25.0`
- Rust stable MSVC: [rustup](https://rustup.rs/) 설치 후 `rustup default stable-msvc`
- Visual Studio Build Tools: **C++를 사용한 데스크톱 개발** 워크로드 설치
- Microsoft Edge WebView2 Runtime

공식 안내: https://v2.tauri.app/start/prerequisites/

## 2. 실행 (PowerShell)

ZIP 압축을 푼 후 `gagebu-mvp` 폴더를 VS Code로 열고 터미널에서 실행하세요.

```powershell
pnpm install
pnpm tauri dev
```

최초 실행 시 Rust 의존성과 SQLite 빌드로 시간이 걸릴 수 있습니다.
Vite 개발 서버는 127.0.0.1:1420에서 열립니다. 포트가 이미 사용 중이면 종료하거나 설정의 devUrl과 vite.config.ts를 함께 변경하세요.

UI만 빠르게 볼 때:

```powershell
pnpm dev
```

웹 브라우저에서 http://127.0.0.1:1420 에 접속합니다. **브라우저는 미리보기용 메모리 저장 모드입니다. 새로고침 시 입력 내역이 사라집니다.** 실제 거래 기록은 반드시 Tauri 앱을 사용하세요.

## 3. MVP 기능

- 월 단위 거래 조회 및 전월/다음 달/이번 달 이동
- 월 수입, 지출, 순수입(수입−지출) 집계
- 수입/지출 등록, 수정, 삭제 (삭제 확인)
- 날짜, 정수 금액(KRW), 기본 분류, 메모 입력
- 수입·지출 필터
- 최초 실행 시 데이터베이스 및 기본 카테고리 자동 생성
- 프론트엔드와 백엔드 입력 검증, SQL 매개변수 바인딩

단일 가계부, 고정 기본 분류를 가정합니다. 계좌 잔액과 순자산은 아직 구현하지 않았습니다.

## 4. 구조

```text
gagebu-mvp/
├─ src/
│  ├─ components/
│  │  └─ TransactionForm.tsx
│  ├─ features/transactions/
│  │  ├─ types.ts       # 타입
│  │  └─ model.ts       # 날짜·집계·검증
│  ├─ lib/ledger.ts      # Tauri invoke, 브라우저 개발용 구현
│  ├─ App.tsx            # 월간 가계부 화면
│  ├─ main.tsx
│  └─ styles.css
├─ src-tauri/
│  ├─ migrations/
│  │  └─ 001_init.sql    # 기본 스키마 및 분류
│  ├─ src/
│  │  ├─ main.rs
│  │  ├─ lib.rs          # 앱 시작/DB 초기화
│  │  ├─ commands.rs     # IPC 명령
│  │  ├─ db.rs           # SQL 데이터 접근 및 검증
│  │  └─ models.rs       # Rust/serde 타입
│  ├─ Cargo.toml
│  ├─ capabilities/
│  └─ tauri.conf.json
└─ tests/
   └─ model.test.ts
```

데이터 흐름: React 화면 → ledger.ts → Tauri invoke → commands.rs → db.rs → SQLite.
React와 CSS만 사용해 초기 구조를 단순하게 유지했습니다. 라우터, Zustand, Tailwind, 차트 라이브러리는 여러 페이지나 복잡한 상태가 생길 때 추가합니다.

## 5. 데이터베이스

기본 경로는 Windows의 `%LOCALAPPDATA%\com.local.gagebu\ledger.sqlite`입니다.
Tauri의 app_local_data_dir를 사용하며 실제 경로는 OS 설정에 따라 달라질 수 있습니다. 앱 식별자(com.local.gagebu)를 변경하면 저장 폴더가 달라집니다.

- categories: 거래 종류별 분류, 최초 마이그레이션에서 초기화
- transactions: 날짜, 종류, 분류 ID, 정수 금액, 메모, 생성/수정 시각
- DB 버전: PRAGMA user_version
- SQLite FK로 분류와 거래 종류가 일치하는지 제한
- 앱 기본 로컬 DB는 암호화되지 않습니다. 개인 PC 접근 권한을 관리하세요.

백업: 앱을 완전히 종료한 다음 ledger.sqlite 파일을 별도 폴더로 복사하세요. 복원할 때도 앱을 완전히 종료하고 기존 파일을 별도로 백업한 후 교체하세요. 백업/복원 버튼은 아직 미구현입니다.

## 6. 테스트 및 빌드

```powershell
pnpm test
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml
pnpm tauri build
```

설치 파일은 정상 빌드 후 `src-tauri/target/release/bundle/nsis/`에서 확인합니다.

제작 시 확인한 항목: 프론트엔드 단위 테스트 4개, TypeScript/Vite 빌드, Tauri JSON 설정 스키마, SQLite 마이그레이션 및 CRUD/재열기, 빌드된 화면의 DOM 기반 CRUD·집계·필터·월 이동 테스트. 실제 브라우저 렌더링 및 Rust/Windows 네이티브 컴파일·실행과 설치 파일 빌드는 이 환경에서 확인하지 못했으므로 Windows 개발 환경에서 추가 확인이 필요합니다. Cargo.lock은 첫 Rust 빌드에서 생성되며 팀/장기 프로젝트에서는 버전 관리에 포함시키세요.

## 7. 다음 단계

1. 일별/달력 보기 추가
2. 카테고리 사용자 편집
3. 계좌(현금·은행·카드)와 이체 모델
4. 기간별 통계 및 그래프
5. 백업/복원 UI, 검색, 설정

기존 데이터는 자동으로 가져오지 않으며 앱 최초 실행 시 비어 있는 상태로 시작합니다.
