# ⚔️ Supreme Duelist Stickman — 완전판

광고 없이, 빌드 없이, 그냥 열면 바로 즐기는 **2D 래그돌 스틱맨 대전**.
66개의 무기와 21개의 아레나, 1P vs CPU · 2P 로컬 · 서바이벌 모드를 담았습니다.

> 정적 파일만으로 동작합니다. GitHub Pages에 폴더째 올리면 끝.

---

## 바로 시작하기

```bash
# 아무 정적 서버나 사용
python3 -m http.server 8080
# → http://localhost:8080/stick-man-fight/
```

`index.html`을 브라우저로 직접 열어도 동작합니다(외부 요청 0).

### GitHub Pages 배포

1. 이 폴더(`stick-man-fight/`)를 저장소에 푸시
2. **Settings → Pages → Branch: main / root** 선택
3. `https://<계정>.github.io/<저장소>/stick-man-fight/` 접속

---

## 조작법

### 📱 터치 (모바일 / 태블릿)

| 동작 | 설명 |
| --- | --- |
| 조이스틱 드래그 | 이동 + 무기 조준(휘두르기) |
| **아래로 홀드** | **에너지 실드** — 피해 84% 감소, 넉백 대부분 상쇄 |
| 위로 밀기 | 점프 · 공중 활공(연료 소모) |
| 조이스틱 놓기 | 충전된 **무기 스킬** 발동 |
| ⚡ 버튼 | 스킬 즉시 발동 (충전 링 표시) |

2P 모드에서는 화면이 좌/우로 갈라져 각자 조이스틱과 스킬 버튼을 사용합니다.

### ⌨️ PC 키보드

| | 이동 / 조준 | 실드 | 스킬 |
| --- | --- | --- | --- |
| **P1** | `W` `A` `S` `D` | `S` 홀드 | `F` 또는 `Space` |
| **P2** | 방향키 | `↓` 홀드 | `Enter` 또는 `/` |

`ESC` 일시정지 · `R` 재시작

---

## 게임 내용

### 66 무기 + 시그니처 스킬
나무위키 무기 목록의 4.1 Sword부터 4.66 Kunai까지 전부 구현했습니다.
무기마다 고유한 외형·리치·공격 속도·스킬을 가지며, 스킬은 색으로 구분됩니다.

- 🔴 공격 / 넉백 · 🟢 방어·보조 · 🟣 특수·이동 · 🔵 소환·에너지 · 🟠 기타
- 다중 스킬 무기(요술 지팡이, 건틀렛, 카드, 랜턴, 하프 등)는 **충전될 때마다 무작위**로 하나가 선택됩니다.
- 스킬 게이지는 시간에 따라 차오르고, 타격할 때 더 빨리 찹니다.

**무기 필터**에서 66개를 개별 ON/OFF 할 수 있습니다.
전체 선택 / 전체 해제 / 랜덤 20개, 그리고 **모두 끄면 맨손 대전**이 됩니다.

### 21 아레나
Rebirth · Werewolf · Dojo · Highway · Inferno · Valhalla · Cold Storage · Relic ·
Desolation · Jurassic Spin · Kraken · Colossus · Lockout · Fossil Rift · Legacy ·
Seaport · Equilibrium · Forge · Ghost Town · Guardian · Castle Rock

맵마다 고유 배경과 다음 기믹이 있습니다.

- **회전** — Dojo, Kraken, Jurassic Spin, Equilibrium, Forge
- **이동** — Inferno, Cold Storage, Guardian, Lockout, Castle Rock
- **흔들리는 그네** — Ghost Town, Valhalla
- **사라지는 발판** — Legacy
- **움직이는 트럭** — Highway
- **용암 / 낙사** — Inferno, Colossus, Forge, Guardian, Jurassic, Kraken …

### 모드
- **1P vs CPU** — 쉬움 / 보통 / 어려움 (조준 오차·반응속도·실드 사용·스킬 타이밍이 다릅니다)
- **2P 로컬** — 한 화면에서 듀얼 조이스틱
- **서바이벌** — 끝없이 몰려오는 좀비 웨이브. 작은 좀비와 **네모머리 대형 좀비**가 등장하며 점수·킬·웨이브가 기록됩니다.

### 꾸미기
- 스킨 색상 12 프리셋 + 컬러 피커
- 장신구 10종: 왕관, 닌자 밴드, 마법사 모자, 바이킹 투구, 천사 링, 악마 뿔, 선글라스, 사무라이 투구, 고양이 귀
- P1 / P2 각각 설정, 이름 지정

### 배틀 설정
즉시 K.O. · 에너지 실드 · 중력(켜기/끄기/랜덤) · 데미지 배율(1.0~2.0x) ·
거대 무기 · 더블 트러블(무기 2개) · 슈퍼 점프 · 라운드 수(1/3/5) · 사운드/볼륨

---

## 기술 포인트

- **High-DPI Canvas 2D**: `devicePixelRatio` 반영, 벡터 아트 + 글로우/그라디언트
- **물리**: 캡슐 vs OBB 충돌, 회전·이동 발판 캐리, 관통 방지 서피싱 보정
- **래그돌 느낌**: 2-bone IK 스켈레톤 + 피격 시 텀블/스핀, 무기 스윙 트레일
- **이펙트 엔진**: 투사체·폭발·확장 링·빔·존·소환·포탈·감옥·운석·궤도 등 12종
- **오디오**: Web Audio API로 전부 합성(외부 음원 0). 무기 스킬·타격·폭발·KO 사운드
- **의존성 0**: CDN, 폰트, 이미지, 라이브러리 없음. 빌드 단계 없음.

---

## 파일 구조

```
stick-man-fight/
├─ index.html          화면/메뉴/HUD 마크업
├─ style.css           아케이드 UI 스타일
├─ js/
│  ├─ utils.js         수학·색상·드로잉 헬퍼
│  ├─ audio.js         Web Audio 합성 SFX
│  ├─ accessories.js   장신구 10종 벡터 드로잉
│  ├─ physics.js       캡슐 충돌·발판 모션·레이캐스트
│  ├─ fx.js            스킬 이펙트 엔진 + 파티클
│  ├─ weapons.js       66 무기 데이터·아트
│  ├─ skills.js        133개 스킬 구현
│  ├─ maps.js          21 아레나·배경·발판
│  ├─ fighter.js       스틱맨 스켈레톤·전투·버프·AI
│  ├─ game.js          루프·입력·라운드·서바이벌·렌더
│  └─ ui.js            메뉴·무기 필터·설정·HUD
└─ README.md
```

---

## 검증

`node --check` 전 파일 통과 + jsdom 자동 테스트 132개 체크 통과:

- 66 무기 인스턴스화 · 렌더 · 스킬 실행 (NaN/예외 0)
- 133 스킬 함수 개별 실행
- 무기 필터가 랜덤 선택을 제한, 빈 풀 → 맨손
- 아래 홀드 실드 → 피해/넉백 감소, 해제 시 해제
- 스킨 색상·장신구 10종 렌더
- 21 맵 × 3 모드 220틱, 대기 스폰 안전성, CPU 실전 교전
- KO·라운드·매치 전환, 서바이벌 좀비 스폰
- 모든 화면 상태 렌더, 무기 아이콘 66개·맵 프리뷰 21개 드로잉
- 설정 조합 6종 × 맵 3종, UI 클릭 전환(모드/맵/무기/꾸미기/설정/일시정지/결과)

테스트 스크립트는 게임 폴더 밖(`/tmp/test_stickman.js`, 사본 `verification/stickman/test_stickman.js`)에서
실행하며 `stick-man-fight/` 안에는 테스트 잔여물이 없습니다.
