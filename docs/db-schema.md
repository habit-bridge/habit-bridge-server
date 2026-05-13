# DB 스키마 (MVP 설계)

본 문서는 [requirements.md](./requirements.md)를 만족하기 위한 **논리 스키마**와 **Prisma(PostgreSQL) 기준 모델 설계**를 정의한다. 실제 구현 시 `prisma/schema.prisma`에 옮기면 된다.

## 1. ER 개요

```mermaid
erDiagram
  User ||--o{ Challenge : creates
  User ||--o{ Participation : joins
  Challenge ||--o{ Participation : has
  Participation ||--o| EscrowPrepare : optional_prepare_history
  Participation ||--o{ VerificationSlot : slots
  Participation ||--o{ VerificationSubmission : submissions
  Participation ||--o| Donation : settles_to
  Challenge ||--o{ Donation : records
  User ||--o{ Donation : attributed_user_optional
```

- 한 **Participation**은 한 챌린지에 대해 사용자당 **하나** (`@@unique([userId, challengeId])`).
- **Donation**은 정산 1회당 참여당 **최대 1건** (`participationId` unique)으로 멱등하게 둔다.

## 2. Enum 정의

### 2.1 `ChallengeStatus`

| 값 | 의미 |
|----|------|
| `SCHEDULED` | 시작 전 |
| `ACTIVE` | 진행 중 |
| `ENDED` | 종료 |

전이: 스케줄러 또는 조회 시점 계산으로 `startDate`·`endsAt` 기준 갱신 가능.

### 2.2 `ParticipationStatus`

요구사항 4.3과 동일.

| 값 | 의미 |
|----|------|
| `PENDING_DEPOSIT` | 에스크로 전 |
| `DEPOSIT_SUBMITTED` | 제출됨, ledger 대기 |
| `ACTIVE` | 에스크로 확인, 인증 진행 |
| `COMPLETED_SUCCESS` | 성공 |
| `COMPLETED_FAIL` | 실패 |
| `CANCELLED` | 취소/무효 |

### 2.3 `VerificationFrequencyType` (JSON 대체 가능)

| 값 | 비고 |
|----|------|
| `DAILY` | 매일 1슬롯 |
| `WEEKLY` | `timesPerWeek` 필요 |

MVP에서 확장 시 enum에 추가하거나 `Challenge.verificationFrequencyJson`만 사용.

### 2.4 `VerificationSlotStatus`

| 값 | 의미 |
|----|------|
| `PENDING` | 아직 제출 없음, 기한 전 |
| `SUBMITTED` | 제출됨 |
| `MISSED` | 기한 경과 미제출 |

### 2.5 `DonationAttribution`

| 값 | 의미 |
|----|------|
| `USER` | 사용자 이름(표시명 스냅샷)으로 기부 |
| `SERVICE` | 서비스 명으로 기부 |

### 2.6 `EscrowPrepareStatus`

| 값 | 의미 |
|----|------|
| `PENDING` | 유효 prepare |
| `SUPERSEDED` | 새 prepare로 대체 |
| `CONSUMED` | submit에 사용됨 |
| `EXPIRED` | 만료 |

## 3. 테이블(모델) 명세

### 3.1 `User`

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| email | VARCHAR | unique, not null | 로그인 |
| passwordHash | VARCHAR | not null | bcrypt 등 |
| displayName | VARCHAR | nullable | 기부 표기명 |
| xrplAddress | VARCHAR | unique, nullable | r-address |
| createdAt | timestamptz | not null | |
| updatedAt | timestamptz | not null | |

인덱스: `email`, `xrplAddress` (unique).

### 3.2 `Challenge`

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| creatorId | UUID | FK → User, not null | 생성자 |
| title | VARCHAR | not null | |
| description | TEXT | not null | 소개 |
| startDate | DATE | not null | 시작일 |
| durationWeeks | INT | not null | 기간(주) |
| verificationFrequencyType | enum | not null | `DAILY` / `WEEKLY` |
| timesPerWeek | INT | nullable | `WEEKLY`일 때 1~7 |
| verificationMethodDescription | TEXT | not null | 인증 방법 설명 |
| depositXrp | DECIMAL(18,6) | not null | 보증금 |
| endsAt | timestamptz | not null | 종료 시각 (생성 시 계산해 저장 권장) |
| status | ChallengeStatus | not null | |
| createdAt | timestamptz | not null | |
| updatedAt | timestamptz | not null | |

인덱스: `creatorId`, `status`, `endsAt`.

**참고**: `verificationFrequency`를 단일 JSON 컬럼으로 두고 싶다면 `verificationFrequencyJson Json` 하나로 대체해도 된다.

### 3.3 `Participation`

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| userId | UUID | FK → User, not null | |
| challengeId | UUID | FK → Challenge, not null | |
| status | ParticipationStatus | not null | |
| ledgerTxHash | VARCHAR | nullable | EscrowCreate 확인 후 |
| escrowPreparedAt | timestamptz | nullable | |
| escrowConfirmedAt | timestamptz | nullable | |
| createdAt | timestamptz | not null | |
| updatedAt | timestamptz | not null | |

제약: `@@unique([userId, challengeId])`.

인덱스: `challengeId`, `userId`, `status`.

### 3.4 `EscrowPrepare` (Prepare 멱등·감사용, 선택이지만 권장)

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | API의 `prepareId` |
| participationId | UUID | FK → Participation, not null | |
| status | EscrowPrepareStatus | not null | |
| walletProvider | VARCHAR | nullable | `XUMM`, `BLOB` |
| xummPayloadUuid | VARCHAR | nullable | |
| unsignedTxJson | JSON | nullable | 템플릿 보관 |
| expiresAt | timestamptz | nullable | |
| createdAt | timestamptz | not null | |

인덱스: `participationId`, `status`.  
submit 시 `CONSUMED`로 바꿔 재사용 방지.

### 3.5 `VerificationSlot`

참여가 `ACTIVE`가 될 때 **슬롯을 materialize**(행 생성)하거나, 조회 시 계산한다. MVP에서는 **materialize**가 진행률·MISSED 판정에 유리하다.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| participationId | UUID | FK → Participation, not null | |
| slotIndex | INT | not null | 0부터 |
| windowStart | timestamptz | not null | |
| windowEnd | timestamptz | not null | |
| status | VerificationSlotStatus | not null | |
| createdAt | timestamptz | not null | |
| updatedAt | timestamptz | not null | |

제약: `@@unique([participationId, slotIndex])`.

인덱스: `participationId`, `windowEnd`.

### 3.6 `VerificationSubmission`

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| participationId | UUID | FK → Participation, not null | |
| slotId | UUID | FK → VerificationSlot, not null | |
| storageKey | VARCHAR | not null | S3 key 등 |
| mimeType | VARCHAR | not null | |
| submittedAt | timestamptz | not null | |
| createdAt | timestamptz | not null | |

제약: `@@unique([slotId])` — 슬롯당 1제출 (재업로드는 update 정책으로 대체 가능).

인덱스: `participationId`.

### 3.7 `Donation`

정산 **멱등**: `participationId` unique.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| participationId | UUID | FK → Participation, unique, not null | |
| challengeId | UUID | FK → Challenge, not null | 집계 편의 |
| userId | UUID | FK → User, nullable | `SERVICE`일 때 null |
| attribution | DonationAttribution | not null | |
| attributedDisplayName | VARCHAR | not null | 스냅샷(랭킹·감사) |
| amountXrp | DECIMAL(18,6) | not null | 보통 챌린지 보증금과 동일 |
| createdAt | timestamptz | not null | |

인덱스: `userId`, `challengeId`, `attribution`, `(userId, createdAt)`.

**랭킹**

- 기부 TOP 10: `attribution = USER` AND `userId IS NOT NULL` 인 행을 `userId`별 `SUM(amountXrp)`.
- 성공 TOP 10: `Participation.status = COMPLETED_SUCCESS` 를 `userId`별 `COUNT`.

또는 성공 횟수를 `User.successCount` 캐시 컬럼으로 유지할 수 있으나, MVP는 집계 쿼리로 충분.

### 3.8 `SettlementRun` (선택, 감사)

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | UUID | PK | |
| challengeId | UUID | FK, not null | |
| status | VARCHAR | not null | `STARTED` / `COMPLETED` / `FAILED` |
| startedAt | timestamptz | not null | |
| finishedAt | timestamptz | nullable | |
| errorMessage | TEXT | nullable | |

`challengeId` + `status=COMPLETED` unique로 이중 정산 방지 가능.

## 4. Prisma 스키마 초안 (`schema.prisma`)

아래는 문서화 목적의 **초안**이다. 프로젝트에 맞게 필드명 변경 가능.

```prisma
model User {
  id            String    @id @default(uuid()) @db.Uuid
  email         String    @unique
  passwordHash  String
  displayName   String?
  xrplAddress   String?   @unique
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  challengesCreated Challenge[]   @relation("ChallengeCreator")
  participations    Participation[]
  donations         Donation[]
}

model Challenge {
  id                            String          @id @default(uuid()) @db.Uuid
  creatorId                     String          @db.Uuid
  creator                       User            @relation("ChallengeCreator", fields: [creatorId], references: [id])
  title                         String
  description                   String          @db.Text
  startDate                     DateTime        @db.Date
  durationWeeks                 Int
  verificationFrequencyType     VerificationFrequencyType
  timesPerWeek                  Int?
  verificationMethodDescription String          @db.Text
  depositXrp                    Decimal         @db.Decimal(18, 6)
  endsAt                        DateTime
  status                        ChallengeStatus
  createdAt                     DateTime        @default(now())
  updatedAt                     DateTime        @updatedAt

  participations Participation[]
  donations      Donation[]

  @@index([creatorId])
  @@index([status, endsAt])
}

model Participation {
  id                  String                @id @default(uuid()) @db.Uuid
  userId              String                @db.Uuid
  user                User                  @relation(fields: [userId], references: [id])
  challengeId         String                @db.Uuid
  challenge           Challenge             @relation(fields: [challengeId], references: [id])
  status              ParticipationStatus
  ledgerTxHash        String?
  escrowPreparedAt    DateTime?
  escrowConfirmedAt   DateTime?
  createdAt           DateTime              @default(now())
  updatedAt           DateTime              @updatedAt

  escrowPrepares      EscrowPrepare[]
  verificationSlots   VerificationSlot[]
  verificationSubmissions VerificationSubmission[]
  donation            Donation?

  @@unique([userId, challengeId])
  @@index([challengeId])
  @@index([userId, status])
}

model EscrowPrepare {
  id                String              @id @default(uuid()) @db.Uuid
  participationId   String              @db.Uuid
  participation     Participation       @relation(fields: [participationId], references: [id], onDelete: Cascade)
  status            EscrowPrepareStatus
  walletProvider    String?
  xummPayloadUuid   String?
  unsignedTxJson    Json?
  expiresAt         DateTime?
  createdAt         DateTime            @default(now())

  @@index([participationId, status])
}

model VerificationSlot {
  id              String                @id @default(uuid()) @db.Uuid
  participationId String                @db.Uuid
  participation   Participation         @relation(fields: [participationId], references: [id], onDelete: Cascade)
  slotIndex       Int
  windowStart     DateTime
  windowEnd       DateTime
  status          VerificationSlotStatus
  createdAt       DateTime              @default(now())
  updatedAt       DateTime              @updatedAt

  submission      VerificationSubmission?

  @@unique([participationId, slotIndex])
  @@index([participationId])
}

model VerificationSubmission {
  id              String           @id @default(uuid()) @db.Uuid
  participationId String           @db.Uuid
  participation   Participation    @relation(fields: [participationId], references: [id], onDelete: Cascade)
  slotId          String           @unique @db.Uuid
  slot            VerificationSlot @relation(fields: [slotId], references: [id], onDelete: Cascade)
  storageKey      String
  mimeType        String
  submittedAt     DateTime         @default(now())
  createdAt       DateTime         @default(now())

  @@index([participationId])
}

model Donation {
  id                      String             @id @default(uuid()) @db.Uuid
  participationId         String             @unique @db.Uuid
  participation           Participation      @relation(fields: [participationId], references: [id], onDelete: Cascade)
  challengeId             String             @db.Uuid
  challenge               Challenge          @relation(fields: [challengeId], references: [id])
  userId                  String?            @db.Uuid
  user                    User?              @relation(fields: [userId], references: [id])
  attribution             DonationAttribution
  attributedDisplayName   String
  amountXrp               Decimal            @db.Decimal(18, 6)
  createdAt               DateTime           @default(now())

  @@index([userId])
  @@index([challengeId])
  @@index([attribution])
}

enum ChallengeStatus {
  SCHEDULED
  ACTIVE
  ENDED
}

enum ParticipationStatus {
  PENDING_DEPOSIT
  DEPOSIT_SUBMITTED
  ACTIVE
  COMPLETED_SUCCESS
  COMPLETED_FAIL
  CANCELLED
}

enum VerificationFrequencyType {
  DAILY
  WEEKLY
}

enum VerificationSlotStatus {
  PENDING
  SUBMITTED
  MISSED
}

enum DonationAttribution {
  USER
  SERVICE
}

enum EscrowPrepareStatus {
  PENDING
  SUPERSEDED
  CONSUMED
  EXPIRED
}
```

## 5. 마이그레이션 시 유의사항

- `Decimal` / `BigInt` — XRP **drops**를 DB에 넣는 경우 별도 컬럼(`depositDrops`)을 둘 수 있으나, MVP는 `DECIMAL` XRP 단위로 통일해도 됨 (XRPL 변환은 앱 레이어).
- **타임존**: `endsAt`, 슬롯 `window*` 는 UTC 저장, 비즈니스 “하루” 경계는 요구사항에 따라 KST 등으로 정의해 문서에 추가.
- **파일 스토리지**: DB에는 `storageKey`만 저장하고 URL은 애플리케이션에서 서명 생성.

## 6. 요구사항 매핑

| 요구사항 | 테이블 |
|----------|--------|
| 회원·프로필·표시 이름 | `User` |
| 챌린지 필드 | `Challenge` |
| 참여·상태 | `Participation` |
| Escrow Prepare/Submit 추적 | `EscrowPrepare` + `Participation`의 해시 |
| 인증 슬롯·사진 | `VerificationSlot`, `VerificationSubmission` |
| 성공/실패 후 기부·멱등 | `Donation` |
