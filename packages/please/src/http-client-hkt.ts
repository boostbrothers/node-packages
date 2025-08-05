// Native fetch API implementation - no external dependencies
// Note: fetch API is available in Node.js 18+

// Type declarations for Node.js fetch API (Node 18+)
type FetchResponse = globalThis.Response;
type FetchRequestInit = globalThis.RequestInit;

import { HttpMethod, ExtractPathParams, ContentType } from './http-types';
import { HttpRequest, RequestOptions, createRequest } from './request-types';
import {
  HttpResponse,
  SuccessResponse,
  ErrorResponse,
  ResponseByStatus,
  createSuccessResponse,
  createErrorResponse,
  isSuccessResponse,
} from './response-types';
import {
  ApiEndpoints,
  EndpointRegistry,
  ExtractEndpointInfo,
  createEndpoint,
} from './endpoint-types';
import { version } from '../package.json';

// Fetch-based error classes
export class FetchError extends Error {
  constructor(
    public readonly status: number,
    public readonly statusText: string,
    public readonly response?: FetchResponse,
    message?: string
  ) {
    super(message || `HTTP ${status}: ${statusText}`);
    this.name = 'FetchError';
  }
}

export class FetchTimeoutError extends Error {
  constructor(timeout: number) {
    super(`Request timeout after ${timeout}ms`);
    this.name = 'FetchTimeoutError';
  }
}

// HKT-based HttpClient with native fetch
export class HktHttpClient<Endpoints extends ApiEndpoints = {}> {
  private readonly config: {
    baseUrl: string;
    headers: Record<string, string>;
    timeout: number;
  };
  private registry?: EndpointRegistry<Endpoints>;

  constructor(
    private readonly baseUrl: string,
    private readonly options?: {
      headers?: Record<string, string>;
      timeout?: number;
      appName?: string;
      endpoints?: Endpoints;
    }
  ) {
    this.config = {
      baseUrl: baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl,
      headers: {
        'User-Agent': `please/${version}; ${options?.appName || 'HKT-Client'}`,
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      timeout: options?.timeout || 30000,
    };

    if (options?.endpoints) {
      this.registry = new EndpointRegistry(options.endpoints);
    }
  }

  // Type-safe request method with native fetch
  async request<
    Path extends string,
    Method extends HttpMethod,
    Body = never,
    ResponseData = unknown,
    ErrorType = string
  >(
    method: Method,
    path: Path,
    options?: RequestOptions<Path, Method, Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    try {
      const request = createRequest(method, path, options);
      const processedPath = this.processPath(path, options?.pathParams as ExtractPathParams<Path>);
      
      // Build URL with query parameters
      const url = new URL(processedPath, this.config.baseUrl);
      if (options?.query) {
        Object.entries(options.query).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            url.searchParams.append(key, String(value));
          }
        });
      }

      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
      
      // Merge signal if provided
      if (options?.signal) {
        options.signal.addEventListener('abort', () => controller.abort());
      }

      // Prepare fetch options
      const fetchOptions: FetchRequestInit = {
        method,
        headers: {
          ...this.config.headers,
          ...options?.headers,
        },
        signal: controller.signal,
      };

      // Add body for non-GET requests
      if (method !== 'GET' && method !== 'HEAD' && (options as any)?.body) {
        const body = (options as any).body;
        if (typeof body === 'object') {
          fetchOptions.body = JSON.stringify(body);
        } else {
          fetchOptions.body = body;
        }
      }

      const response = await fetch(url.toString(), fetchOptions);
      clearTimeout(timeoutId);

      // Parse response data
      let responseData: any;
      const contentType = response.headers.get('content-type') || '';
      
      if (contentType.includes('application/json')) {
        responseData = await response.json();
      } else if (contentType.includes('text/')) {
        responseData = await response.text();
      } else {
        responseData = await response.arrayBuffer();
      }

      // Convert headers to record
      const headers: Record<string, string> = {};
      response.headers.forEach((value: string, key: string) => {
        headers[key] = value;
      });

      if (response.ok) {
        const successResponse = createSuccessResponse(
          response.status as any,
          responseData,
          headers
        );
        return successResponse as SuccessResponse<ResponseData>;
      } else {
        const errorResponse = createErrorResponse(
          response.status as any,
          responseData?.error || responseData?.message || response.statusText,
          headers
        );
        return errorResponse as ErrorResponse<ErrorType>;
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        const timeoutError = createErrorResponse(
          408,
          'Request timeout',
          {}
        );
        return timeoutError as ErrorResponse<ErrorType>;
      }
      
      if (error instanceof TypeError && error.message.includes('fetch')) {
        const networkError = createErrorResponse(
          0,
          'Network error: Unable to connect',
          {}
        );
        return networkError as ErrorResponse<ErrorType>;
      }
      
      const unknownError = createErrorResponse(
        500,
        error.message || 'Unknown error occurred',
        {}
      );
      return unknownError as ErrorResponse<ErrorType>;
    }
  }

  // Endpoint-based request (when registry is available)
  async requestEndpoint<K extends keyof Endpoints>(
    key: K,
    ...args: Endpoints[K] extends {
      request: HttpRequest<infer Path, infer Method, infer Body>;
    }
      ? [RequestOptions<Path, Method, Body>?]
      : []
  ): Promise<SuccessResponse<any> | ErrorResponse<any>> {
    if (!this.registry) {
      throw new Error('Endpoint registry not available. Provide endpoints in constructor.');
    }

    const endpoint = this.registry.getEndpoint(key) as any;
    const [options] = args;

    return this.request(
      endpoint.method,
      endpoint.path,
      options as any
    );
  }

  // Convenience methods
  GET<Path extends string, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'GET', never>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'GET', never, ResponseData, ErrorType>('GET', path, options);
  }

  POST<Path extends string, Body = unknown, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'POST', Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'POST', Body, ResponseData, ErrorType>('POST', path, options);
  }

  PUT<Path extends string, Body = unknown, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'PUT', Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'PUT', Body, ResponseData, ErrorType>('PUT', path, options);
  }

  PATCH<Path extends string, Body = unknown, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'PATCH', Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'PATCH', Body, ResponseData, ErrorType>('PATCH', path, options);
  }

  DELETE<Path extends string, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'DELETE', never>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'DELETE', never, ResponseData, ErrorType>('DELETE', path, options);
  }

  // Client configuration
  setHeaders(headers: Record<string, string>): HktHttpClient<Endpoints> {
    return new HktHttpClient(this.baseUrl, {
      ...this.options,
      headers: {
        ...this.options?.headers,
        ...headers,
      },
    });
  }

  setTimeout(timeout: number): HktHttpClient<Endpoints> {
    return new HktHttpClient(this.baseUrl, {
      ...this.options,
      timeout,
    });
  }

  withEndpoints<NewEndpoints extends ApiEndpoints>(
    endpoints: NewEndpoints
  ): HktHttpClient<NewEndpoints> {
    return new HktHttpClient(this.baseUrl, {
      ...this.options,
      endpoints,
    });
  }

  // Additional fetch-specific configuration
  setUserAgent(userAgent: string): HktHttpClient<Endpoints> {
    return this.setHeaders({ 'User-Agent': userAgent });
  }

  setContentType(contentType: string): HktHttpClient<Endpoints> {
    return this.setHeaders({ 'Content-Type': contentType });
  }

  setAuthorization(token: string, type: 'Bearer' | 'Basic' = 'Bearer'): HktHttpClient<Endpoints> {
    return this.setHeaders({ 'Authorization': `${type} ${token}` });
  }

  // Utility methods
  private processPath(path: string, pathParams?: Record<string, string | number>): string {
    if (!pathParams) return path;
    
    let processedPath = path;
    Object.entries(pathParams).forEach(([key, value]) => {
      // Support both {param} and :param formats
      processedPath = processedPath
        .replaceAll(`{${key}}`, String(value))
        .replaceAll(`:${key}`, String(value));
    });
    
    return processedPath;
  }

  // Health check
  async healthCheck(): Promise<SuccessResponse<{ status: 'ok'; timestamp: string }> | ErrorResponse<any>> {
    const result = await this.GET<'/health', { status: 'ok'; timestamp: string }>('/health');
    
    if (isSuccessResponse(result)) {
      return {
        ...result,
        data: { status: 'ok' as const, timestamp: new Date().toISOString() }
      };
    }
    
    return result;
  }

  // Debug utilities
  getBaseUrl(): string {
    return this.baseUrl;
  }

  getEndpoints(): Endpoints | undefined {
    return this.options?.endpoints;
  }

  listAvailableEndpoints(): Array<{ key: keyof Endpoints; method: HttpMethod; path: string }> | undefined {
    return this.registry?.listEndpoints();
  }
}

// Factory function
export function createHktHttpClient<Endpoints extends ApiEndpoints = {}>(
  baseUrl: string,
  options?: {
    headers?: Record<string, string>;
    timeout?: number;
    appName?: string;
    endpoints?: Endpoints;
  }
): HktHttpClient<Endpoints> {
  return new HktHttpClient(baseUrl, options);
}

// Type-safe client builder
export class HttpClientBuilder {
  private config: {
    baseUrl?: string;
    headers?: Record<string, string>;
    timeout?: number;
    appName?: string;
  } = {};

  baseUrl(url: string) {
    this.config.baseUrl = url;
    return this;
  }

  headers(headers: Record<string, string>) {
    this.config.headers = { ...this.config.headers, ...headers };
    return this;
  }

  timeout(ms: number) {
    this.config.timeout = ms;
    return this;
  }

  appName(name: string) {
    this.config.appName = name;
    return this;
  }

  build<Endpoints extends ApiEndpoints = {}>(endpoints?: Endpoints): HktHttpClient<Endpoints> {
    if (!this.config.baseUrl) {
      throw new Error('Base URL is required');
    }

    return createHktHttpClient(this.config.baseUrl, {
      ...this.config,
      endpoints,
    });
  }
}

export const httpClientBuilder = () => new HttpClientBuilder();

// Re-export for convenience
export { createEndpoint, ApiEndpoints };
