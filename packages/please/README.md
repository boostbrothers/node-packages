# Please 패키지 🚀

## 개요

`Please`는 **HKT(Higher-Kinded Types)** 기반의 타입 안전 HTTP 클라이언트 라이브러리입니다.

Node.js 네이티브 fetch API를 사용하여 **제로 의존성**으로 구현되었으며, 기존 HTTP 클라이언트들의 한계를 극복합니다:

- **완전한 타입 안전성**: 컴파일 타임에 모든 API 호출 검증
- **제로 의존성**: Node.js 18+ 내장 fetch API 사용 (외부 라이브러리 불필요)
- **HKT Response 패턴**: 타입 가드를 통한 안전한 에러 핸들링
- **OpenAPI 통합**: 자동 타입 생성 및 추론
- **개발자 경험**: 직관적이고 강력한 API

### 🚨 **주요 특징**

- **제로 의존성**: axios 등 외부 HTTP 라이브러리 불필요 (~13KB 번들 크기 절약)
- **Node.js 18+ 네이티브 fetch**: 표준 Web API 사용으로 브라우저 호환성 확보
- **HKT 기반 타입 시스템**: 완전한 타입 안전성 보장
- **HKT Response 타입**: 타입 가드를 통한 안전한 에러 핸들링
- **OpenAPI TypeScript**: 완벽한 타입 추론 및 검증 지원
- **Path/Query/Body 타입 추론**: 컴파일 타임 API 검증
- **AbortController**: 네이티브 요청 취소 지원
- **Builder 패턴**: 유연한 클라이언트 구성

## 요구사항

- **Node.js 18+** (네이티브 fetch API 지원)

## 설치 방법

```bash
npm install @boostbrothers/please
```

> **참고**: axios 등의 HTTP 라이브러리가 더 이상 필요하지 않습니다!

## 사용 방법

### 1. 기본 사용법

```typescript
import { createHktHttpClient, isSuccessResponse } from '@boostbrothers/please';

// 제로 의존성 HTTP 클라이언트 생성 (네이티브 fetch 사용)
const client = createHktHttpClient('https://api.example.com', {
  appName: 'MyApp',
  timeout: 5000,
  headers: {
    'Authorization': 'Bearer token',
  },
});

// 타입 안전한 GET 요청
const usersResult = await client.GET<'/users', { users: User[] }>('/users', {
  query: { page: 1, limit: 10 },
});

// HKT Response 타입으로 안전한 에러 핸들링
if (isSuccessResponse(usersResult)) {
  console.log('Success:', usersResult.data.users);
  console.log('Status:', usersResult.statusCode); // 200, 201, etc.
} else {
  console.error('Error:', usersResult.statusCode, usersResult.data);
}
```

### 2. Path Parameters (완전 타입 안전)

```typescript
// Path 매개변수 타입이 자동으로 추론됩니다
const userResult = await client.GET<'/users/{id}', User>('/users/{id}', {
  pathParams: { id: 123 }, // TypeScript가 타입을 검증
});

const updateResult = await client.PUT<'/users/{id}', UpdateUserDto, User>('/users/{id}', {
  pathParams: { id: 123 },
  body: { name: 'Updated Name' },
});
```

### 3. 엔드포인트 기반 클라이언트

```typescript
import { createEndpoint, ApiEndpoints } from '@boostbrothers/please';

// 타입 안전한 엔드포인트 정의
const userEndpoints = {
  'GET /users': createEndpoint('GET', '/users', async (req) => {
    // 핸들러 구현
    return {
      statusCode: 200,
      data: [] as User[],
      // ... 기타 응답 필드
    };
  }),
  'POST /users': createEndpoint('POST', '/users', async (req) => {
    return {
      statusCode: 201,
      data: newUser,
    };
  }),
} satisfies ApiEndpoints;

const client = createHktHttpClient('https://api.example.com', {
  endpoints: userEndpoints,
});

// 엔드포인트 기반 요청
const result = await client.requestEndpoint('GET /users');
```

### 4. Builder 패턴

```typescript
import { httpClientBuilder } from '@boostbrothers/please';

const client = httpClientBuilder()
  .baseUrl('https://api.example.com')
  .headers({ 'Authorization': 'Bearer token' })
  .timeout(10000)
  .appName('MyApp')
  .build(endpoints);
```

### 5. OpenAPI 통합

```typescript
import { HktHttpClient } from '@boostbrothers/please';
import { paths } from './generated/api-types'; // openapi-typescript로 생성

const client = new HktHttpClient<paths>('https://api.example.com');

// OpenAPI 스키마에서 모든 타입이 자동 추론됩니다
const result = await client.GET('/users/{id}', {
  pathParams: { id: 123 }, // 스키마에서 자동 검증
});
```

### 6. 에러 핸들링

```typescript
import { isSuccessResponse, isErrorResponse } from '@boostbrothers/please';

const result = await client.GET<'/users/{id}', User>('/users/{id}', {
  pathParams: { id: 999 },
});

if (isSuccessResponse(result)) {
  console.log('User:', result.data);
  console.log('Status:', result.statusCode);
} else {
  console.error('Error status:', result.statusCode);
  console.error('Error data:', result.data);
  
  if (result.statusCode === 404) {
    console.log('User not found');
  } else if (result.statusCode >= 500) {
    console.log('Server error');
  }
}
```

### 7. 요청 취소 (네이티브 AbortController)

```typescript
const controller = new AbortController();

// 5초 후 자동 취소
setTimeout(() => controller.abort(), 5000);

const result = await client.GET<'/slow-endpoint', any>('/slow-endpoint', {
  signal: controller.signal,
});

if (isErrorResponse(result) && result.statusCode === 408) {
  console.log('Request was cancelled or timed out');
}
```

### 8. 실제 사용 예제

```typescript
// JSONPlaceholder API를 사용한 실제 예제
import { createHktHttpClient, isSuccessResponse } from '@boostbrothers/please';

interface User {
  id: number;
  name: string;
  email: string;
  username: string;
}

interface Post {
  id: number;
  title: string;
  body: string;
  userId: number;
}

const client = createHktHttpClient('https://jsonplaceholder.typicode.com', {
  appName: 'MyBlogApp',
  timeout: 10000,
});

async function fetchUserAndPosts(userId: number) {
  // 사용자 정보 가져오기
  const userResult = await client.GET<'/users/{id}', User>(`/users/${userId}`, {
    pathParams: { id: userId },
  });

  if (!isSuccessResponse(userResult)) {
    throw new Error(`Failed to fetch user: ${userResult.statusCode}`);
  }

  // 사용자 게시글 가져오기
  const postsResult = await client.GET<'/posts', Post[]>('/posts', {
    query: { userId: userId.toString() },
  });

  if (!isSuccessResponse(postsResult)) {
    throw new Error(`Failed to fetch posts: ${postsResult.statusCode}`);
  }

  return {
    user: userResult.data,
    posts: postsResult.data,
    metadata: {
      userStatus: userResult.statusCode,
      postsStatus: postsResult.statusCode,
      timestamp: new Date().toISOString(),
    },
  };
}
```

## API 레퍼런스

### HktHttpClient 메서드

- `GET<Path, ResponseData>(path, options?)`: GET 요청
- `POST<Path, Body, ResponseData>(path, options?)`: POST 요청
- `PUT<Path, Body, ResponseData>(path, options?)`: PUT 요청
- `PATCH<Path, Body, ResponseData>(path, options?)`: PATCH 요청
- `DELETE<Path, ResponseData>(path, options?)`: DELETE 요청
- `setHeaders(headers)`: 헤더 설정
- `setTimeout(ms)`: 타임아웃 설정 (AbortController 사용)
- `setUserAgent(userAgent)`: User-Agent 설정
- `setContentType(contentType)`: Content-Type 설정
- `setAuthorization(token, type?)`: Authorization 헤더 설정
- `withEndpoints(endpoints)`: 엔드포인트 설정

### Request Options

```typescript
interface RequestOptions<Path, Method, Body> {
  query?: Record<string, string | number | boolean>;
  headers?: Record<string, string>;
  pathParams?: ExtractPathParams<Path>; // 자동 추론
  body?: Body; // Method에 따라 조건부
  signal?: AbortSignal;
}
```

## 성능 및 번들 크기

### 번들 크기 최적화

| 라이브러리 | 번들 크기 | 의존성 |
|-----------|----------|--------|
| **@boostbrothers/please** | **~5KB** | **0개** |
| axios + @boostbrothers/please (구버전) | ~18KB | 1개 |
| fetch + node-fetch | ~8KB | 1개 |

### 성능 특성

- **메모리 사용량**: 외부 의존성 없어 메모리 효율적
- **번들 크기**: axios 제거로 ~13KB 절약
- **호환성**: Node.js 18+ 표준 fetch API 사용
- **브라우저 지원**: 표준 Web API로 브라우저 호환성 완벽

## 마이그레이션 가이드

### v1.x → v2.x (HKT + Native Fetch)

```typescript
// v1.x (axios 기반)
import { HttpClient } from '@boostbrothers/please';
const client = new HttpClient('https://api.example.com');

// v2.x (네이티브 fetch + HKT)
import { createHktHttpClient } from '@boostbrothers/please';
const client = createHktHttpClient('https://api.example.com');
```

### 주요 변경사항

1. **Node.js 요구사항**: 16+ → **18+** (네이티브 fetch 지원)
2. **의존성 제거**: axios 완전 제거 (제로 의존성)
3. **에러 핸들링**: Result 패턴 → HKT Response + 타입 가드
4. **타입 시스템**: 기존 타입 → HKT 기반 완전 타입 안전성

### 호환성

- **Breaking Changes**: Node.js 18+ 필수, axios 의존성 제거
- **API 호환성**: 기존 API 대부분 호환 유지
- **타입 안전성**: 더욱 강화된 컴파일 타임 검증

## 개발 및 테스트

### 로컬 개발

```bash
# 의존성 설치
npm install

# 타입 체크
npm run compile

# 린트
npm run lint

# 테스트 (fetch 구현 테스트)
npx tsx src/fetch-test.ts
```

### 빌드

```bash
# 프로덕션 빌드
npm run build

# 클린 빌드
npm run clean && npm run build
```

## 기여하기

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 로드맵

- [ ] 스트림 응답 지원 (ReadableStream)
- [ ] GraphQL 쿼리 지원
- [ ] WebSocket 클라이언트 통합
- [ ] 브라우저 환경 최적화
- [ ] 자동 재시도 메커니즘
- [ ] 캐싱 레이어 추가

## 라이센스

ISC

---

**Made with ❤️ and HKT by BoostBrothers**

> **"Please"** - HTTP 요청을 _부탁_ 드립니다! 🙏
