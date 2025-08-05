// Simple demo of the new HKT-based HttpClient
import { createHktHttpClient } from './http-client-hkt';
import { isSuccessResponse, isErrorResponse } from './response-types';

// Type definitions for demo
interface User {
  id: number;
  name: string;
  email: string;
}

interface Post {
  id: number;
  title: string;
  body: string;
  userId: number;
}

// Demo function
export async function runDemo() {
  console.log('🚀 HKT HttpClient Demo');
  
  // Create a type-safe HTTP client
  const client = createHktHttpClient('https://jsonplaceholder.typicode.com', {
    appName: 'HKT-Demo',
    timeout: 5000,
  });

  try {
    // Example 1: GET request with type safety
    console.log('\n📡 Fetching users...');
    const usersResult = await client.GET<'/users', User[]>('/users');
    
    if (isSuccessResponse(usersResult)) {
      const users = usersResult.data;
      console.log(`✅ Fetched ${users.length} users`);
      console.log('First user:', users[0]?.name);
    } else {
      console.log('❌ Failed to fetch users:', usersResult.statusCode);
    }

    // Example 2: POST request with body
    console.log('\n📝 Creating a new post...');
    const newPost = {
      title: 'HKT HttpClient Demo',
      body: 'This is a demo of the new type-safe HTTP client',
      userId: 1,
    };
    
    const postResult = await client.POST<'/posts', typeof newPost, Post>('/posts', {
      body: newPost,
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    if (isSuccessResponse(postResult)) {
      console.log('✅ Created post with ID:', postResult.data.id);
    } else {
      console.log('❌ Failed to create post:', postResult.statusCode);
    }

    // Example 3: GET with path parameters
    console.log('\n🔍 Fetching user by ID...');
    const userResult = await client.GET<'/users/{id}', User>('/users/{id}', {
      pathParams: { id: 1 },
    });
    
    if (isSuccessResponse(userResult)) {
      console.log('✅ Found user:', userResult.data.name);
    } else {
      console.log('❌ User not found:', userResult.statusCode);
    }

    // Example 4: Error handling
    console.log('\n⚠️  Testing error handling...');
    const errorResult = await client.GET<'/nonexistent', any>('/nonexistent');
    
    if (isSuccessResponse(errorResult)) {
      console.log('❌ Expected error but got success');
    } else {
      console.log('✅ Correctly handled error:', errorResult.statusCode);
    }

    console.log('\n🎉 Demo completed successfully!');
    
  } catch (error) {
    console.error('💥 Demo failed:', error);
  }
}

// Type-safe client configuration demo
export function configurationDemo() {
  console.log('\n🔧 Client Configuration Demo');
  
  const baseClient = createHktHttpClient('https://api.example.com');
  
  // Method chaining with type safety
  const configuredClient = baseClient
    .setHeaders({
      'Authorization': 'Bearer demo-token',
      'X-API-Version': '1.0',
    })
    .setTimeout(10000);
  
  console.log('Base URL:', configuredClient.getBaseUrl());
  console.log('✅ Client configured with headers and timeout');
}

if (require.main === module) {
  // Run demo if this file is executed directly
  runDemo().then(() => {
    configurationDemo();
  }).catch(console.error);
}
