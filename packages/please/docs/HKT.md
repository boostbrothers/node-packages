# HKT 기반 타입 안전 HTTP Client 설계 계획 🚀

## 전체적인 설계 철학

**HKT(Higher-Kinded Types)**를 활용하여 **path, method, content-type**에 따른 request 타입과 **content-type, status code**에 따른 response 타입을 완전히 타입 안전하게 만드는 HTTP Client를 구축합니다[1][2].

### 핵심 목표
- **컴파일타임 타입 안전성**: 잘못된 API 호출을 컴파일 단계에서 차단
- **자동 타입 추론**: OpenAPI 스키마 기반 자동 타입 생성[3][2]
- **실무 통합성**: Express.js, Mongoose, Turborepo 환경과의 원활한 연동
- **확장 가능성**: 새로운 엔드포인트 추가 시 최소한의 보일러플레이트

## Phase 1: 기본 HKT 인프라 구축

### 1.1 Core HKT 시스템

```typescript
// 기본 HKT 인터페이스
interface HKT<URI, A> {
  readonly _URI: URI
  readonly _A: A
}

interface HKT2<URI, E, A> {
  readonly _URI: URI
  readonly _E: E  
  readonly _A: A
}

interface HKT3<URI, R, E, A> {
  readonly _URI: URI
  readonly _R: R
  readonly _E: E
  readonly _A: A
}

// URI-to-Kind 매핑
interface URItoKind<A> {}
interface URItoKind2<E, A> {} 
interface URItoKind3<R, E, A> {}

type URIS = keyof URItoKind<any>
type URIS2 = keyof URItoKind2<any, any>
type URIS3 = keyof URItoKind3<any, any, any>

type Kind<URI extends URIS, A> = URItoKind<A>[URI]
type Kind2<URI extends URIS2, E, A> = URItoKind2<E, A>[URI]
type Kind3<URI extends URIS3, R, E, A> = URItoKind3<R, E, A>[URI]
```

### 1.2 기본 타입클래스

```typescript
// Functor: 변환 가능한 컨테이너
interface Functor<F extends URIS> {
  readonly URI: F
  readonly map: <A, B>(fa: Kind<F, A>, f: (a: A) => B) => Kind<F, B>
}

// Monad: 연쇄 가능한 컨테이너  
interface Monad<M extends URIS> extends Functor<M> {
  readonly of: <A>(a: A) => Kind<M, A>
  readonly flatMap: <A, B>(ma: Kind<M, A>, f: (a: A) => Kind<M, B>) => Kind<M, B>
}
```

## Phase 2: HTTP 프로토콜 추상화

### 2.1 HTTP Method HKT

```typescript
// HTTP 메소드 타입 정의
type HttpMethodMap = {
  GET: { hasBody: false; isIdempotent: true }
  POST: { hasBody: true; isIdempotent: false }
  PUT: { hasBody: true; isIdempotent: true }
  PATCH: { hasBody: true; isIdempotent: false }
  DELETE: { hasBody: false; isIdempotent: true }
  HEAD: { hasBody: false; isIdempotent: true }
  OPTIONS: { hasBody: false; isIdempotent: true }
}

type HttpMethod = keyof HttpMethodMap

// HKT로 HTTP 메소드 추상화
const HTTP_METHOD_URI = 'HttpMethod'
type HttpMethodURI = typeof HTTP_METHOD_URI

interface URItoKind<A> {
  [HTTP_METHOD_URI]: HttpMethodType<A>
}

interface HttpMethodType<Method extends HttpMethod> {
  readonly method: Method
  readonly hasBody: HttpMethodMap[Method]['hasBody']
  readonly isIdempotent: HttpMethodMap[Method]['isIdempotent']
}
```

### 2.2 Content-Type HKT

```typescript
// Content-Type 매핑
interface ContentTypeMap {
  'application/json': 'JSON'
  'application/x-www-form-urlencoded': 'FORM'
  'multipart/form-data': 'MULTIPART'
  'text/plain': 'TEXT'
  'application/octet-stream': 'BINARY'
}

type ContentType = keyof ContentTypeMap
type ContentTypeKind = ContentTypeMap[ContentType]

const CONTENT_TYPE_URI = 'ContentType'
type ContentTypeURI = typeof CONTENT_TYPE_URI

interface URItoKind2<E, A> {
  [CONTENT_TYPE_URI]: ContentTypeContainer<E, A>
}

interface ContentTypeContainer<CT extends ContentType, Body> {
  readonly contentType: CT  
  readonly body: Body
  readonly serializer: (body: Body) => string
  readonly deserializer: (raw: string) => Body
}
```

### 2.3 Status Code HKT

```typescript
// HTTP 상태 코드 분류
interface StatusCodeMap {
  200: 'SUCCESS'
  201: 'CREATED' 
  204: 'NO_CONTENT'
  400: 'BAD_REQUEST'
  401: 'UNAUTHORIZED'
  403: 'FORBIDDEN'
  404: 'NOT_FOUND'
  422: 'VALIDATION_ERROR'
  500: 'INTERNAL_ERROR'
}

type StatusCode = keyof StatusCodeMap
type StatusCodeKind = StatusCodeMap[StatusCode]

const STATUS_CODE_URI = 'StatusCode'
type StatusCodeURI = typeof STATUS_CODE_URI

interface URItoKind2<E, A> {
  [STATUS_CODE_URI]: StatusCodeContainer<E, A>
}

interface StatusCodeContainer<SC extends StatusCode, Data> {
  readonly statusCode: SC
  readonly data: Data
  readonly isSuccess: SC extends 200 | 201 | 204 ? true : false
  readonly errorType: SC extends 400 | 401 | 403 | 404 | 422 ? 'CLIENT_ERROR' :
                      SC extends 500 ? 'SERVER_ERROR' : never
}
```

## Phase 3: 타입 안전 API 클라이언트

### 3.1 Request 타입 시스템

```typescript
// Request HKT 정의
const REQUEST_URI = 'Request'
type RequestURI = typeof REQUEST_URI

interface URItoKind3<Path, Method, Body> {
  [REQUEST_URI]: HttpRequest<Path, Method, Body>
}

interface HttpRequest<
  Path extends string,
  Method extends HttpMethod,
  Body = unknown
> {
  readonly path: Path
  readonly method: Method
  readonly body: HttpMethodMap[Method]['hasBody'] extends true ? Body : never
  readonly query?: Record<string, string | number | boolean>
  readonly headers?: Record<string, string>
  readonly pathParams: ExtractPathParams<Path>
}

// 경로에서 매개변수 추출
type ExtractPathParams<Path extends string> = 
  Path extends `${infer _Start}/:${infer Param}/${infer Rest}`
    ? { [K in Param]: string | number } & ExtractPathParams<`/${Rest}`>
    : Path extends `${infer _Start}/:${infer Param}`
      ? { [K in Param]: string | number }
      : {}
```

### 3.2 Response 타입 시스템

```typescript
// Response HKT 정의
const RESPONSE_URI = 'Response'
type ResponseURI = typeof RESPONSE_URI

interface URItoKind3<StatusCode, ContentType, Data> {
  [RESPONSE_URI]: HttpResponse<StatusCode, ContentType, Data>
}

interface HttpResponse<
  SC extends StatusCode,
  CT extends ContentType,
  Data
> {
  readonly statusCode: SC
  readonly contentType: CT  
  readonly data: Data
  readonly headers: Record<string, string>
  readonly isSuccess: StatusCodeContainer<SC, Data>['isSuccess']
}

// 상태 코드별 응답 타입 매핑
type ResponseByStatus<Data, Error = string> = {
  200: HttpResponse<200, 'application/json', Data>
  201: HttpResponse<201, 'application/json', Data>
  400: HttpResponse<400, 'application/json', { error: Error }>
  404: HttpResponse<404, 'application/json', { error: 'Not Found' }>
  500: HttpResponse<500, 'application/json', { error: 'Internal Server Error' }>
}
```

### 3.3 엔드포인트 타입 안전 시스템

```typescript
// API 엔드포인트 정의
interface ApiEndpoint<
  Path extends string,
  Method extends HttpMethod,
  RequestBody = never,
  ResponseData = unknown,
  ErrorType = string
> {
  readonly path: Path
  readonly method: Method
  readonly request: Kind3<RequestURI, Path, Method, RequestBody>
  readonly response: ResponseByStatus<ResponseData, ErrorType>
  readonly handler: (
    req: HttpRequest<Path, Method, RequestBody>
  ) => Promise<ResponseByStatus<ResponseData, ErrorType>[StatusCode]>
}

// 사용 예시
type UserEndpoints = {
  'GET /users': ApiEndpoint<'/users', 'GET', never, User[], string>
  'POST /users': ApiEndpoint<'/users', 'POST', CreateUserDto, User, ValidationError>  
  'GET /users/:id': ApiEndpoint<'/users/:id', 'GET', never, User, string>
  'PUT /users/:id': ApiEndpoint<'/users/:id', 'PUT', UpdateUserDto, User, ValidationError>
  'DELETE /users/:id': ApiEndpoint<'/users/:id', 'DELETE', never, void, string>
}
```

## Phase 4: 실무 통합 및 최적화

### 4.1 OpenAPI 3.0 통합

```typescript
// OpenAPI 스키마에서 타입 생성
interface OpenApiOperation {
  path: string
  method: HttpMethod
  requestBody?: {
    contentType: ContentType
    schema: JSONSchema
  }
  responses: {
    [statusCode: string]: {
      contentType: ContentType
      schema: JSONSchema
    }
  }
}

// 자동 타입 생성 유틸리티
type GenerateEndpointFromSchema<
  Schema extends OpenApiOperation
> = ApiEndpoint<
  Schema['path'],
  Schema['method'], 
  InferTypeFromSchema<Schema['requestBody']['schema']>,
  InferTypeFromSchema<Schema['responses']['200']['schema']>
>
```

### 4.2 Express.js 통합

```typescript
// Express 라우터와 HKT 연동
class TypeSafeRouter<Endpoints extends Record<string, ApiEndpoint<any, any, any, any>>> {
  constructor(private endpoints: Endpoints) {}
  
  route<K extends keyof Endpoints>(
    key: K,
    handler: Endpoints[K]['handler']
  ): express.RequestHandler {
    const endpoint = this.endpoints[key]
    
    return async (req, res, next) => {
      try {
        // 요청 타입 검증
        const validatedRequest = this.validateRequest(req, endpoint)
        
        // 핸들러 실행
        const response = await handler(validatedRequest)
        
        // 응답 전송
        res.status(response.statusCode)
           .type(response.contentType)
           .json(response.data)
      } catch (error) {
        next(error)
      }
    }
  }
}
```

### 4.3 Mongoose 연동

```typescript
// Mongoose 모델과 HKT 연동
interface ModelOperations<T> extends URItoKind<T> {
  find: (query: Partial<T>) => Promise<T[]>
  findById: (id: string) => Promise<T | null>
  create: (data: Omit<T, '_id'>) => Promise<T>
  update: (id: string, data: Partial<T>) => Promise<T | null>
  delete: (id: string) => Promise<boolean>
}

// 자동 CRUD 엔드포인트 생성
function generateCrudEndpoints<T>(
  model: ModelOperations<T>,
  basePath: string
): Record<string, ApiEndpoint<any, any, any, any>> {
  return {
    [`GET ${basePath}`]: createListEndpoint(model),
    [`POST ${basePath}`]: createCreateEndpoint(model),
    [`GET ${basePath}/:id`]: createGetEndpoint(model),
    [`PUT ${basePath}/:id`]: createUpdateEndpoint(model),
    [`DELETE ${basePath}/:id`]: createDeleteEndpoint(model)
  }
}
```

### 4.4 Turborepo 패키지 구성

```typescript
// packages/shared-types/src/http-client.ts
export * from './hkt'
export * from './request-types'  
export * from './response-types'
export * from './endpoint-types'

// packages/api/src/client.ts
import { HttpClient } from '@shared/http-client'
import { ApiSchema } from './schema'

export const apiClient = new HttpClient<ApiSchema>({
  baseURL: process.env.API_BASE_URL,
  schema: apiSchema
})

// packages/web/src/hooks/api.ts
import { apiClient } from '@api/client'

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => apiClient.request('GET /users')
  })
}
```

## 구현 우선순위 및 마일스톤

### 🎯 단계별 구현 순서

1. **Week 1-2**: HKT 기본 인프라 + HTTP 프로토콜 추상화
2. **Week 3-4**: Request/Response 타입 시스템 + 기본 클라이언트
3. **Week 5-6**: OpenAPI 통합 + 자동 타입 생성
4. **Week 7-8**: Express.js, Mongoose 연동 + 실무 테스트

### 🔧 기술적 고려사항

- **성능**: 컴파일타임 타입 검증으로 런타임 오버헤드 최소화[4][2]
- **확장성**: 모듈식 HKT 구조로 새로운 프로토콜/타입 쉽게 추가
- **개발자 경험**: IDE 자동완성과 타입 힌트 최적화
- **호환성**: 기존 Express.js/Mongoose 코드베이스와의 점진적 마이그레이션

이 설계는 **8년차 Node.js 개발자**로서의 실무 경험을 바탕으로, **타입 안전성**과 **개발 생산성**을 모두 확보할 수 있는 현실적인 접근 방식을 제시합니다. HKT의 강력한 추상화 능력을 활용하면서도 실제 프로덕션 환경에서 사용 가능한 실용적인 솔루션을 목표로 합니다.

출처
[1] Type Safety and Generic Types in HttpClient - StudyRaid https://app.studyraid.com/en/read/12449/402222/type-safety-and-generic-types-in-httpclient
[2] Writing type safe API clients in TypeScript - DEV Community https://dev.to/nazeelashraf/writing-type-safe-api-clients-in-typescript-1j92
[3] OpenApi 스펙을 활용해서 type-safe하게 react-query 사용하기 https://gist.github.com/seonghyeonkimm/977b58387f9f4e11afeee8c7685c2e89
[4] Making a REST API typesafe with React Query and Zod - Noah Falk https://noahflk.com/blog/typesafe-rest-api
[5] Best Creational Design Pattern to use - Stack Overflow https://stackoverflow.com/questions/35415180/best-creational-design-pattern-to-use
[6] The need for TypeSafety HTTPClient and HTTP Resource https://dev.to/jordanhall/the-need-for-typesafety-httpclient-and-http-resource-40gi
[7] 5 Tools and Patterns for Typesafe APIs - Bits and Pieces https://blog.bitsrc.io/5-tools-and-patterns-for-typesafe-apis-72dd6db17a76
[8] A Design Pattern for Python API Client Libraries - Ben Homnick http://bhomnick.net/design-pattern-python-api-client/
[9] Angular HTTP Client: Type-Safe Requests - Tutorial | Krython https://krython.com/tutorial/typescript/angular-http-client-type-safe-requests
[10] API Design Patterns for REST - The Stoplight API Blog https://blog.stoplight.io/api-design-patterns-for-rest-web-services
[11] What do you use to build type-safe REST APIs? : r/typescript - Reddit https://www.reddit.com/r/typescript/comments/1dgqayg/what_do_you_use_to_build_typesafe_rest_apis/
[12] Any design patterns and tips on writing an API client library - Reddit https://www.reddit.com/r/Python/comments/vty3sx/any_design_patterns_and_tips_on_writing_an_api/
[13] How to properly handle TypeScript types when building API clients ... https://github.com/orgs/community/discussions/162011
[14] REST API Consumption with feTS: A Practical Guide to Type-Safe ... https://dev.to/franciscomendes10866/rest-api-consumption-a-practical-guide-to-type-safe-http-clients-3343
[15] Design patterns for modern web APIs | by David Luecke https://blog.feathersjs.com/design-patterns-for-modern-web-apis-1f046635215
[16] 051: TypeScript의 Type-Safe API: API 설계에서 Type Safety를 보장 ... https://wiki.yowu.dev/ko/Knowledge-base/TypeScript/Learning/051-type-safe-apis-in-typescript-how-to-ensure-type-safety-in-your-api-design
[17] A Pleasant Type-Safe Way To Communicate With REST APIs In ... https://www.youtube.com/watch?v=M3kTvIgj__4
[18] Enhancing HttpClient with Decorator Pattern - Mark Hazleton https://markhazleton.com/decorator-pattern-http-client.html
[19] 타입 안전 HTTP Fetch 클라이언트 : r/typescript - Reddit https://www.reddit.com/r/typescript/comments/159ndsb/typesafe_http_fetch_client/?tl=ko
[20] tRPC - Move Fast and Break Nothing. End-to-end typesafe APIs ... https://trpc.io
[21] Axios HTTP Client Using TypeScript - Altrim Beqiri https://altrim.io/posts/axios-http-client-using-typescript
[22] Auto-generating a Go API client for Heroku https://www.heroku.com/blog/auto_generating_a_go_api_client_for_heroku/
[23] Node Rest and Http Clients with typings for use with TypeScript https://github.com/microsoft/typed-rest-client
[24] HttpClient.ts - effect https://effect-ts.github.io/effect/platform/HttpClient.ts.html
[25] API Client Design - GitHub Gist https://gist.github.com/nateklaiber/2d446d63239b6e1aa91e
[26] Building Strongly Typed REST Clients with Typescript - YouTube https://www.youtube.com/watch?v=xdylpZ3jOGs
[27] pelotom/hkts: A simple encoding of higher-kinded types in TypeScript https://github.com/pelotom/hkts
[28] ApiClient struct api design : r/learnrust - Reddit https://www.reddit.com/r/learnrust/comments/tvkip4/apiclient_struct_api_design/
[29] TypeScript REST API Client - DEV Community https://dev.to/unhurried/typescript-rest-api-client-4in3
[30] Encoding HKTs in TypeScript (Once Again) - DEV Community https://dev.to/effect/encoding-of-hkts-in-typescript-5c3
[31] What design pattern to use for a client of API? - php - Stack Overflow https://stackoverflow.com/questions/8137806/what-design-pattern-to-use-for-a-client-of-api
[32] higher kinded type in typescript from fp-ts and URI - Stack Overflow https://stackoverflow.com/questions/49828862/higher-kinded-type-in-typescript-from-fp-ts-and-uri
[33] RESTful API Development | Web Design Agency - Miracle Digital https://www.miracles.com.hk/web-design-hong-kong/restful-api-development/
[34] Yet another Higher Kinded Types proposal in Typescript #44875 https://github.com/microsoft/TypeScript/issues/44875
[35] poteat/hkt-toolbelt: Functional and composable type utilities - GitHub https://github.com/poteat/hkt-toolbelt
[36] dopamint/HKT.md at main · a2nfinance/dopamint · GitHub https://github.com/a2nfinance/dopamint/blob/main/HKT.md
[37] Is there any workaround for ts(2345) error for TypeScript lacks ... https://stackoverflow.com/questions/69793496/is-there-any-workaround-for-ts2345-error-for-typescript-lacks-higher-kinded-ty
[38] Ecosystem | fp-ts https://gcanti.github.io/fp-ts/ecosystem/
[39] HKT Enterprise Cloud︱Hybrid Cloud Solutions︱HKT https://www.hkt-enterprise.com/en/products-solutions/cloud-services-and-fm-center/cloud/solution/hkt-enterprise-cloud

