import { HKT2, HKT3, URItoKind2, URItoKind3, Kind2, Kind3, URIS2, URIS3 } from './hkt';

// HTTP Method definitions with metadata
export type HttpMethodMap = {
  GET: { hasBody: false; isIdempotent: true };
  POST: { hasBody: true; isIdempotent: false };
  PUT: { hasBody: true; isIdempotent: true };
  PATCH: { hasBody: true; isIdempotent: false };
  DELETE: { hasBody: false; isIdempotent: true };
  HEAD: { hasBody: false; isIdempotent: true };
  OPTIONS: { hasBody: false; isIdempotent: true };
};

export type HttpMethod = keyof HttpMethodMap;
export type HttpMethodWithBody = {
  [K in HttpMethod]: HttpMethodMap[K]['hasBody'] extends true ? K : never;
}[HttpMethod];
export type HttpMethodWithoutBody = {
  [K in HttpMethod]: HttpMethodMap[K]['hasBody'] extends false ? K : never;
}[HttpMethod];

// Content-Type mapping
export interface ContentTypeMap {
  'application/json': 'JSON';
  'application/x-www-form-urlencoded': 'FORM';
  'multipart/form-data': 'MULTIPART';
  'text/plain': 'TEXT';
  'application/octet-stream': 'BINARY';
}

export type ContentType = keyof ContentTypeMap;
export type ContentTypeKind = ContentTypeMap[ContentType];

// Status code mapping
export interface StatusCodeMap {
  0: 'NETWORK_ERROR'; // Network/connection error
  200: 'SUCCESS';
  201: 'CREATED';
  204: 'NO_CONTENT';
  400: 'BAD_REQUEST';
  401: 'UNAUTHORIZED';
  403: 'FORBIDDEN';
  404: 'NOT_FOUND';
  408: 'REQUEST_TIMEOUT';
  422: 'VALIDATION_ERROR';
  500: 'INTERNAL_ERROR';
}

export type StatusCode = keyof StatusCodeMap;
export type SuccessStatusCode = 200 | 201 | 204;
export type ErrorStatusCode = Exclude<StatusCode, SuccessStatusCode>;
export type StatusCodeKind = StatusCodeMap[StatusCode];

// Path parameter extraction
export type ExtractPathParams<Path extends string> =
  Path extends `${infer _Start}/:${infer Param}/${infer Rest}`
    ? { [K in Param]: string | number } & ExtractPathParams<`/${Rest}`>
    : Path extends `${infer _Start}/:${infer Param}`
    ? { [K in Param]: string | number }
    : Path extends `${infer _Start}{${infer Param}}/${infer Rest}`
    ? { [K in Param]: string | number } & ExtractPathParams<`/${Rest}`>
    : Path extends `${infer _Start}{${infer Param}}`
    ? { [K in Param]: string | number }
    : {};

// HTTP Method HKT
export const HTTP_METHOD_URI = 'HttpMethod';
export type HttpMethodURI = typeof HTTP_METHOD_URI;

export interface HttpMethodType<Method extends HttpMethod> {
  readonly method: Method;
  readonly hasBody: HttpMethodMap[Method]['hasBody'];
  readonly isIdempotent: HttpMethodMap[Method]['isIdempotent'];
}

declare module './hkt' {
  interface URItoKind<A> {
    [HTTP_METHOD_URI]: HttpMethodType<A extends HttpMethod ? A : never>;
  }
}

// Content-Type HKT
export const CONTENT_TYPE_URI = 'ContentType';
export type ContentTypeURI = typeof CONTENT_TYPE_URI;

export interface ContentTypeContainer<CT extends ContentType, Body> {
  readonly contentType: CT;
  readonly body: Body;
  readonly serializer: (body: Body) => string;
  readonly deserializer: (raw: string) => Body;
}

declare module './hkt' {
  interface URItoKind2<E, A> {
    [CONTENT_TYPE_URI]: ContentTypeContainer<
      E extends ContentType ? E : never,
      A
    >;
  }
}

// Status Code HKT
export const STATUS_CODE_URI = 'StatusCode';
export type StatusCodeURI = typeof STATUS_CODE_URI;

export interface StatusCodeContainer<SC extends StatusCode, Data> {
  readonly statusCode: SC;
  readonly data: Data;
  readonly isSuccess: SC extends SuccessStatusCode ? true : false;
  readonly errorType: SC extends ErrorStatusCode
    ? SC extends 400 | 401 | 403 | 404 | 422
      ? 'CLIENT_ERROR'
      : SC extends 500
      ? 'SERVER_ERROR'
      : 'UNKNOWN_ERROR'
    : never;
}

declare module './hkt' {
  interface URItoKind2<E, A> {
    [STATUS_CODE_URI]: StatusCodeContainer<
      E extends StatusCode ? E : never,
      A
    >;
  }
}
