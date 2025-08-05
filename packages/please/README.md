# Please 패키지 🚀

## 개요

`Please`는 **HKT(Higher-Kinded Types)** 기반의 타입 안전 HTTP 클라이언트 라이브러리입니다.

기존 HTTP 클라이언트들의 한계를 극복하고 다음을 목표로 합니다:

- **완전한 타입 안전성**: 컴파일 타임에 모든 API 호출 검증
- **ROP Pattern**: `@bbros/result`를 통한 안전한 에러 핸들링  
- **OpenAPI 통합**: 자동 타입 생성 및 추론
- **개발자 경험**: 직관적이고 강력한 API

### 🚨 **주요 특징**

- HKT 기반 타입 시스템으로 완전한 타입 안전성 보장
- 타입 가드를 통한 안전한 에러 핸들링 (Result 패턴 대신)
- OpenAPI TypeScript 완벽 지원
- Path parameters, Query parameters, Request body 타입 추론
- Response 타입 자동 추론 및 검증
- 취소 가능한 요청 (AbortSignal)
- Builder 패턴 지원

## 설치 방법

```bash
npm install @boostbrothers/please
```

## 사용 방법

### 1. 기본 사용법

```typescript
import { createHktHttpClient } from '@boostbrothers/please';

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
  console.log('Users:', usersResult.data);
} else {
  console.error('Error:', usersResult.data);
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

### 7. 요청 취소

```typescript
const controller = new AbortController();

setTimeout(() => controller.abort(), 5000);

const result = await client.GET<'/slow-endpoint', any>('/slow-endpoint', {
  signal: controller.signal,
});
```

## API 레퍼런스

### HktHttpClient 메서드

- `GET<Path, ResponseData>(path, options?)`: GET 요청
- `POST<Path, Body, ResponseData>(path, options?)`: POST 요청
- `PUT<Path, Body, ResponseData>(path, options?)`: PUT 요청
- `PATCH<Path, Body, ResponseData>(path, options?)`: PATCH 요청
- `DELETE<Path, ResponseData>(path, options?)`: DELETE 요청
- `setHeaders(headers)`: 헤더 설정
- `setTimeout(ms)`: 타임아웃 설정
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

## 마이그레이션 가이드

### 기존 HttpClient에서 HktHttpClient로

```typescript
// 기존 코드
import { HttpClient } from '@boostbrothers/please';
const client = new HttpClient('https://api.example.com');

// 새로운 코드
import { createHktHttpClient } from '@boostbrothers/please';
const client = createHktHttpClient('https://api.example.com');
```

기존 API는 하위 호환성을 위해 유지됩니다.

## 라이센스

ISC
