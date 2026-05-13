# Habit Bridge Demo Server

XRPL Escrow를 이용한 습관형성·기부 챌린지 데모용 **NestJS** API 서버입니다. 비즈니스 규칙, HTTP 계약, 데이터 모델은 모두 `docs` 아래 문서를 기준으로 두었습니다.

## 문서 (`docs`)

| 문서 | 설명 |
|------|------|
| [요구사항 (MVP)](docs/requirements.md) | 제품 범위, 시나리오, 정책, 외부 연동 |
| [API 스펙](docs/api-spec.md) | Base URL, 인증, 엔드포인트·요청·응답 계약 |
| [DB 스키마](docs/db-schema.md) | ER 개요, Prisma/PostgreSQL 기준 논리 설계 |

API 스펙은 [요구사항](docs/requirements.md)을 구현하기 위한 계약이며, DB 스키마 문서도 동일 요구사항을 만족하도록 정리되어 있습니다.

## 로컬에서 API 살펴보기

서버를 띄운 뒤 브라우저에서 Swagger UI: **`http://localhost:3000/docs`** (JWT는 로그인 후 Authorize에 Bearer 토큰으로 입력)

자세한 실행 방법(환경 변수, DB, 스크립트)은 저장소 설정과 `docs`를 함께 참고하면 됩니다.
