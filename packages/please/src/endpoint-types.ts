import { Kind3, HKT3 } from './hkt';
import { HttpMethod, ExtractPathParams } from './http-types';
import { HttpRequest, REQUEST_URI } from './request-types';
import { HttpResponse, ResponseByStatus, RESPONSE_URI } from './response-types';
// Result type removed - using HKT Response types directly

// API Endpoint definition with HKT
export interface ApiEndpoint<
  Path extends string,
  Method extends HttpMethod,
  RequestBody = never,
  ResponseData = unknown,
  ErrorType = string
> {
  readonly path: Path;
  readonly method: Method;
  readonly request: Kind3<typeof REQUEST_URI, Path, Method, RequestBody>;
  readonly response: ResponseByStatus<ResponseData, ErrorType>;
  readonly handler: (
    req: HttpRequest<Path, Method, RequestBody>
  ) => Promise<ResponseByStatus<ResponseData, ErrorType>[keyof ResponseByStatus<ResponseData, ErrorType>]>;
}

// Endpoint collection type
export interface ApiEndpoints {
  [key: `${HttpMethod} ${string}`]: ApiEndpoint<string, HttpMethod, any, any, any>;
}

// Extract endpoint info from key
export type ExtractEndpointInfo<K extends string> =
  K extends `${infer Method} ${infer Path}`
    ? Method extends HttpMethod
      ? { method: Method; path: Path }
      : never
    : never;

// Endpoint builder
export interface EndpointBuilder {
  <Path extends string, Method extends HttpMethod, RequestBody = never, ResponseData = unknown, ErrorType = string>(
    method: Method,
    path: Path,
    handler: (
      req: HttpRequest<Path, Method, RequestBody>
    ) => Promise<ResponseByStatus<ResponseData, ErrorType>[keyof ResponseByStatus<ResponseData, ErrorType>]>
  ): ApiEndpoint<Path, Method, RequestBody, ResponseData, ErrorType>;
}

export const createEndpoint: EndpointBuilder = <
  Path extends string,
  Method extends HttpMethod,
  RequestBody = never,
  ResponseData = unknown,
  ErrorType = string
>(
  method: Method,
  path: Path,
  handler: (
    req: HttpRequest<Path, Method, RequestBody>
  ) => Promise<ResponseByStatus<ResponseData, ErrorType>[keyof ResponseByStatus<ResponseData, ErrorType>]>
): ApiEndpoint<Path, Method, RequestBody, ResponseData, ErrorType> => {
  return {
    path,
    method,
    request: {} as Kind3<typeof REQUEST_URI, Path, Method, RequestBody>,
    response: {} as ResponseByStatus<ResponseData, ErrorType>,
    handler,
  };
};

// Common endpoint patterns
export interface CrudEndpoints<T, CreateDto = Omit<T, 'id'>, UpdateDto = Partial<T>> {
  'GET /': ApiEndpoint<'/', 'GET', never, T[], string>;
  'POST /': ApiEndpoint<'/', 'POST', CreateDto, T, string>;
  'GET /:id': ApiEndpoint<'/:id', 'GET', never, T, string>;
  'PUT /:id': ApiEndpoint<'/:id', 'PUT', UpdateDto, T, string>;
  'DELETE /:id': ApiEndpoint<'/:id', 'DELETE', never, void, string>;
}

// Endpoint validation
export interface EndpointValidator<
  Path extends string,
  Method extends HttpMethod,
  RequestBody,
  ResponseData,
  ErrorType
> {
  validateRequest: (req: HttpRequest<Path, Method, RequestBody>) => HttpRequest<Path, Method, RequestBody> | { error: ErrorType };
  validateResponse: (res: any) => ResponseData | { error: ErrorType };
}

// Type-safe endpoint registry
export class EndpointRegistry<Endpoints extends ApiEndpoints> {
  constructor(private endpoints: Endpoints) {}

  getEndpoint<K extends keyof Endpoints>(
    key: K
  ): Endpoints[K] {
    return this.endpoints[key];
  }

  listEndpoints(): Array<{
    key: keyof Endpoints;
    method: HttpMethod;
    path: string;
  }> {
    return Object.keys(this.endpoints).map(key => {
      const endpoint = this.endpoints[key as keyof Endpoints] as any;
      return {
        key: key as keyof Endpoints,
        method: endpoint.method as HttpMethod,
        path: endpoint.path as string,
      };
    });
  }

  hasEndpoint<K extends keyof Endpoints>(key: K): boolean {
    return key in this.endpoints;
  }
}

// OpenAPI integration helpers
export interface OpenApiOperation {
  path: string;
  method: HttpMethod;
  requestBody?: {
    contentType: string;
    schema: any;
  };
  responses: {
    [statusCode: string]: {
      contentType: string;
      schema: any;
    };
  };
}

// Generate endpoint type from OpenAPI schema
export type GenerateEndpointFromSchema<
  Schema extends OpenApiOperation
> = ApiEndpoint<
  Schema['path'],
  Schema['method'],
  Schema['requestBody'] extends { schema: infer S } ? S : never,
  Schema['responses']['200'] extends { schema: infer S } ? S : unknown
>;
