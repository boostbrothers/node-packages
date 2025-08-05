import { HKT3, URItoKind3 } from './hkt';
import {
  HttpMethod,
  HttpMethodMap,
  ExtractPathParams,
  ContentType,
} from './http-types';

// Request HKT
export const REQUEST_URI = 'Request';
export type RequestURI = typeof REQUEST_URI;

export interface HttpRequest<
  Path extends string,
  Method extends HttpMethod,
  Body = unknown
> {
  readonly path: Path;
  readonly method: Method;
  readonly body: HttpMethodMap[Method]['hasBody'] extends true ? Body : never;
  readonly query?: Record<string, string | number | boolean | null | undefined>;
  readonly headers?: Record<string, string>;
  readonly pathParams: ExtractPathParams<Path>;
  readonly contentType?: ContentType;
}

// Request builder helpers
export type RequestBody<Method extends HttpMethod, Body> =
  HttpMethodMap[Method]['hasBody'] extends true ? { body: Body } : { body?: never };

export type RequestOptions<
  Path extends string,
  Method extends HttpMethod,
  Body = unknown
> = {
  query?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  pathParams?: ExtractPathParams<Path>;
  contentType?: ContentType;
  signal?: AbortSignal;
} & RequestBody<Method, Body>;

// Type-safe request construction
export interface RequestBuilder {
  <Path extends string, Method extends HttpMethod, Body = never>(
    method: Method,
    path: Path,
    options?: RequestOptions<Path, Method, Body>
  ): HttpRequest<Path, Method, Body>;
}

export const createRequest: RequestBuilder = <
  Path extends string,
  Method extends HttpMethod,
  Body = never
>(
  method: Method,
  path: Path,
  options?: RequestOptions<Path, Method, Body>
): HttpRequest<Path, Method, Body> => {
  return {
    path,
    method,
    body: (options as any)?.body,
    query: options?.query,
    headers: options?.headers,
    pathParams: {} as ExtractPathParams<Path>,
    contentType: options?.contentType,
  };
};

// Request validation
export interface RequestValidator<
  Path extends string,
  Method extends HttpMethod,
  Body = unknown
> {
  validatePath: (pathParams: ExtractPathParams<Path>) => boolean;
  validateBody: HttpMethodMap[Method]['hasBody'] extends true
    ? (body: Body) => boolean
    : () => true;
  validateHeaders: (headers?: Record<string, string>) => boolean;
  validateQuery: (query?: Record<string, any>) => boolean;
}

// HKT integration
declare module './hkt' {
  interface URItoKind3<R, E, A> {
    [REQUEST_URI]: HttpRequest<
      R extends string ? R : string,
      E extends HttpMethod ? E : HttpMethod,
      A
    >;
  }
}
