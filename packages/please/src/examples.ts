// Example usage of HKT-based HttpClient
import {
  HktHttpClient,
  createHktHttpClient,
  httpClientBuilder,
  ApiEndpoints,
  createEndpoint,
} from './http-client-hkt';
import { ExtractPathParams } from './http-types';
import { isSuccessResponse, isErrorResponse } from './response-types';

// Example 1: Basic usage
const basicClient = createHktHttpClient('https://api.example.com', {
  appName: 'MyApp',
  timeout: 5000,
  headers: {
    'Authorization': 'Bearer token',
  },
});

// Type-safe requests with automatic type inference
async function basicUsage() {
  // GET request with query parameters
  const usersResult = await basicClient.GET<'/users', { users: Array<{ id: number; name: string }> }>('/users', {
    query: { page: 1, limit: 10 },
  });

  // POST request with typed body
  const createResult = await basicClient.POST<'/users', { name: string; email: string }, { id: number; name: string; email: string }>('/users', {
    body: { name: 'John', email: 'john@example.com' },
    headers: { 'Content-Type': 'application/json' },
  });

  // Handle results with HKT Response types
  if (isSuccessResponse(usersResult)) {
    console.log('Users:', usersResult.data);
  } else {
    console.error('Failed to fetch users:', usersResult.data);
  }
}

// Example 2: Path parameters
async function pathParameterUsage() {
  // Path with parameters - types are automatically inferred
  const userResult = await basicClient.GET<'/users/{id}', { user: { id: number; name: string } }>('/users/{id}', {
    pathParams: { id: 123 }, // TypeScript ensures this matches the path parameter
  });

  const updateResult = await basicClient.PUT<'/users/{id}', { name: string }, { id: number; name: string }>('/users/{id}', {
    pathParams: { id: 123 },
    body: { name: 'Updated Name' },
  });
}

// Example 3: Endpoint-based client
interface User {
  id: number;
  name: string;
  email: string;
}

interface CreateUserDto {
  name: string;
  email: string;
}

// Define API endpoints with full type safety
const userEndpoints = {
  'GET /users': createEndpoint('GET', '/users', async (req: any) => {
    // Handler implementation would go here
    return {
      statusCode: 200,
      contentType: 'application/json',
      data: [],
      headers: {},
      isSuccess: true,
      timestamp: new Date(),
    } as any;
  }),
  'POST /users': createEndpoint('POST', '/users', async (req: any) => {
    return {
      statusCode: 201,
      contentType: 'application/json',
      data: { id: 1, name: 'Test', email: 'test@example.com' },
      headers: {},
      isSuccess: true,
      timestamp: new Date(),
    } as any;
  }),
  'GET /users/{id}': createEndpoint('GET', '/users/{id}', async (req: any) => {
    return {
      statusCode: 200,
      contentType: 'application/json',
      data: { id: 1, name: 'Test', email: 'test@example.com' },
      headers: {},
      isSuccess: true,
      timestamp: new Date(),
    } as any;
  }),
} as any;

const endpointClient = createHktHttpClient('https://api.example.com', {
  endpoints: userEndpoints,
  appName: 'UserService',
});

async function endpointUsage() {
  // Type-safe endpoint calls
  const usersResult = await endpointClient.requestEndpoint('GET /users');
  const userResult = await endpointClient.requestEndpoint('GET /users/{id}', {
    pathParams: { id: 123 }, // Type-checked against the endpoint path
  });

  // List available endpoints
  const endpoints = endpointClient.listAvailableEndpoints();
  console.log('Available endpoints:', endpoints);
}

// Example 4: Builder pattern
const builderClient = httpClientBuilder()
  .baseUrl('https://api.example.com')
  .headers({ 'Authorization': 'Bearer token' })
  .timeout(10000)
  .appName('MyAdvancedApp')
  .build(userEndpoints);

// Example 5: Error handling
async function errorHandling() {
  const result = await basicClient.GET<'/users/{id}', User>('/users/{id}', {
    pathParams: { id: 999 }, // Non-existent user
  });

  // Pattern matching on HKT Response
  if (isSuccessResponse(result)) {
    console.log('User found:', result.data);
    console.log('Status:', result.statusCode);
    console.log('Headers:', result.headers);
  } else {
    console.error('Error status:', result.statusCode);  
    console.error('Error data:', result.data);
    
    if (result.statusCode === 404) {
      console.log('User not found');
    } else if (result.statusCode >= 500) {
      console.log('Server error');
    }
  }
}

// Example 6: Chaining and transformation
async function chainingExample() {
  const result = await basicClient.GET<'/users', User[]>('/users');
  
  if (isSuccessResponse(result)) {
    const filteredUsers = result.data.filter(user => user.id > 10);
    const userNames = filteredUsers.map(user => user.name);
    console.log('Filtered user names:', userNames);
  } else {
    console.error('Failed to process users:', result.data);
  }
}

// Example 7: Request cancellation
async function cancellationExample() {
  const controller = new AbortController();
  
  // Cancel request after 2 seconds
  setTimeout(() => controller.abort(), 2000);
  
  const result = await basicClient.GET<'/slow-endpoint', any>('/slow-endpoint', {
    signal: controller.signal,
  });
  
  if (isErrorResponse(result)) {
    // Check for cancellation or network errors
    console.log('Request failed with status:', result.statusCode);
  }
}

// Example 8: Client configuration
function clientConfiguration() {
  // Create base client
  const baseClient = createHktHttpClient('https://api.example.com');
  
  // Add authentication
  const authClient = baseClient.setHeaders({
    'Authorization': 'Bearer new-token',
  });
  
  // Set different timeout
  const timeoutClient = authClient.setTimeout(15000);
  
  // Add endpoints
  const finalClient = timeoutClient.withEndpoints(userEndpoints);
  
  return finalClient;
}

export {
  basicUsage,
  pathParameterUsage,
  endpointUsage,
  errorHandling,
  chainingExample,
  cancellationExample,
  clientConfiguration,
};
