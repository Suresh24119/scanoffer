# API Service & React Query Hooks Standard Guidelines

This document establishes the official architectural rules, code formatting conventions, and file organization standards for creating API services (`services/api/`) and React Query hooks (`hooks/`) across the project.

---

## 1. Architecture Flow

Every API integration strictly follows this 4-tier modular lifecycle:

```
┌─────────────────────────────────┐
│ 1. Type Definitions             │  @/types/<domain>.ts
│    (Payload, Response, Entities)│
└────────────────┬────────────────┘
                 │
┌────────────────▼────────────────┐
│ 2. API Service Layer            │  @/services/api/<domain>.ts
│    (Pure Axios HTTP Calls)      │
└────────────────┬────────────────┘
                 │
┌────────────────▼────────────────┐
│ 3. React Query Hooks Layer      │  @/hooks/use<Domain>.ts
│    (Key Factory, Cache, Toasts) │
└────────────────┬────────────────┘
                 │
┌────────────────▼────────────────┐
│ 4. UI Screens & Components      │  @/app/... & @/components/...
│    (Consumption, Loading, Error)│
└─────────────────────────────────┘
```

---

## 2. File Organization & Naming Rules

| Layer | Directory Path | File Naming | Export Convention |
| :--- | :--- | :--- | :--- |
| **Types** | `types/` | `<domain>.ts` (e.g. `bank.ts`, `lead.ts`) | Named interfaces (`export interface ...`) |
| **API Layer** | `services/api/` | `<domain>.ts` (e.g. `bank.ts`, `lead.ts`) | Named functions (`export const get... = ...`) |
| **Hooks Layer** | `hooks/` | `use<Domain>.ts` (e.g. `useBank.ts`, `useLead.ts`) | Key factory + Named hooks (`export function use...`) |

---

## 3. Tier 1: Type Definitions (`types/<domain>.ts`)

All request payloads, API responses, filters, and models **must** be created inside `types/<domain>.ts`. Never define TypeScript interfaces inline in API files or hooks.

### Standard Template:
```typescript
// types/example.ts

// 1. Core Entity Model
export interface ExampleItem {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  created_at: string;
}

// 2. Query Filters & Parameters
export interface ExampleFilters {
  search?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

// 3. API Response Interface
export interface ExampleListResponse {
  data: ExampleItem[];
  total?: number;
  message?: string;
}

// 4. Mutation Request Payload
export interface CreateExamplePayload {
  name: string;
  description?: string;
}

// 5. Mutation Response Interface
export interface CreateExampleResponse {
  id: string;
  success: boolean;
  message?: string;
}
```

---

## 4. Tier 2: API Service Layer (`services/api/<domain>.ts`)

The API service layer is **pure HTTP communication**. It must only make the request and return a typed `Promise`.

### Rules:
1. **Always** import the custom Axios instance from `./httpRequest`:
   ```typescript
   import axios from './httpRequest';
   ```
2. **Never** put UI state, React hooks, `Toast`, or caching logic inside API files.
3. **Always** type the returned promise with `Promise<ResponseInterface>`.
4. Use standard HTTP methods:
   - `GET` for fetching data (use `params` for query parameters).
   - `POST` for creating resources (use `data` for body).
   - `PUT` / `PATCH` for updates.
   - `DELETE` for removals.
5. For file uploads, set `headers: { 'Content-Type': 'multipart/form-data' }`.

### Standard Template:
```typescript
// services/api/example.ts
import {
  CreateExamplePayload,
  CreateExampleResponse,
  ExampleFilters,
  ExampleItem,
  ExampleListResponse,
} from '@/types/example';
import axios from './httpRequest';

/**
 * Fetch list of examples with optional query filters
 */
export const getExamples = (params?: ExampleFilters): Promise<ExampleListResponse> => {
  return axios({
    method: 'GET',
    url: '/examples',
    params,
  });
};

/**
 * Fetch single example by ID
 */
export const getExampleById = (id: string): Promise<ExampleItem> => {
  return axios({
    method: 'GET',
    url: `/examples/${encodeURIComponent(id)}`,
  });
};

/**
 * Create a new example (JSON body)
 */
export const createExample = (payload: CreateExamplePayload): Promise<CreateExampleResponse> => {
  return axios({
    method: 'POST',
    url: '/examples',
    data: payload,
  });
};

/**
 * Upload document/file for example (Multipart form)
 */
export const uploadExampleFile = (id: string, formData: FormData): Promise<any> => {
  return axios({
    method: 'POST',
    url: `/examples/${encodeURIComponent(id)}/upload`,
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};
```

---

## 5. Tier 3: React Query Hooks Layer (`hooks/use<Domain>.ts`)

Every hook uses **TanStack React Query v5** (`@tanstack/react-query`).

### Rules:
1. **Query Key Factory Pattern**: Group all query keys at the top of the file in a `<domain>Keys` object marked `as const`.
2. **Queries (`useQuery`)**: For standard single-page or item fetching.
3. **Infinite Queries (`useInfiniteQuery`)**: For paginated or infinite-scroll lists.
4. **Mutations (`useMutation`)**:
   - Invalidate matching query keys on `onSuccess` via `queryClient.invalidateQueries`.
   - Show user feedback via `Toast.show({ type: 'success', text1: ... })`.
   - Extract backend error messages uniformly using `extractErrorMessage(error)` from `@/utils/normalize`.
   - Show error feedback via `Toast.show({ type: 'error', text1: ..., text2: errMsg, visibilityTime: 5000 })`.

### Standard Template:
```typescript
// hooks/useExample.ts
import {
  createExample,
  getExampleById,
  getExamples,
  uploadExampleFile,
} from '@/services/api/example';
import {
  CreateExamplePayload,
  CreateExampleResponse,
  ExampleFilters,
  ExampleItem,
  ExampleListResponse,
} from '@/types/example';
import { extractErrorMessage } from '@/utils/normalize';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import Toast from 'react-native-toast-message';

// ----------------------------------------------------
// 1. Query Key Factory
// ----------------------------------------------------
export const exampleKeys = {
  all: ['example'] as const,
  lists: () => [...exampleKeys.all, 'list'] as const,
  list: (filters?: ExampleFilters) => [...exampleKeys.lists(), filters] as const,
  details: () => [...exampleKeys.all, 'detail'] as const,
  detail: (id: string) => [...exampleKeys.details(), id] as const,
};

// ----------------------------------------------------
// 2. Fetch Query Hook (Standard)
// ----------------------------------------------------
export function useExamples(filters?: ExampleFilters, options?: { enabled?: boolean }) {
  return useQuery<ExampleListResponse>({
    queryKey: exampleKeys.list(filters),
    queryFn: () => getExamples(filters),
    enabled: options?.enabled ?? true,
  });
}

// ----------------------------------------------------
// 3. Detail Query Hook
// ----------------------------------------------------
export function useExampleDetail(id: string) {
  return useQuery<ExampleItem>({
    queryKey: exampleKeys.detail(id),
    queryFn: () => getExampleById(id),
    enabled: Boolean(id),
  });
}

// ----------------------------------------------------
// 4. Infinite Scroll Query Hook
// ----------------------------------------------------
export function useInfiniteExamples(filters?: ExampleFilters, pageSize = 20) {
  return useInfiniteQuery<ExampleListResponse>({
    queryKey: [...exampleKeys.list(filters), 'infinite'],
    queryFn: ({ pageParam = 0 }) =>
      getExamples({ ...filters, limit: pageSize, offset: pageParam as number }),
    initialPageParam: 0,
    getNextPageParam: (lastPage: any, allPages) => {
      const items = lastPage?.data || (Array.isArray(lastPage) ? lastPage : []);
      if (items.length < pageSize) return undefined;
      const nextOffset = allPages.reduce(
        (acc, page: any) => acc + (page?.data || (Array.isArray(page) ? page : [])).length,
        0
      );
      return lastPage?.total != null && nextOffset >= lastPage.total ? undefined : nextOffset;
    },
  });
}

// ----------------------------------------------------
// 5. Mutation Hook (Create / Update / Delete)
// ----------------------------------------------------
export function useCreateExample() {
  const queryClient = useQueryClient();

  return useMutation<CreateExampleResponse, any, CreateExamplePayload>({
    mutationFn: (payload: CreateExamplePayload) => createExample(payload),
    onSuccess: (data) => {
      // Invalidate relevant queries so the UI automatically refreshes
      queryClient.invalidateQueries({ queryKey: exampleKeys.all });

      Toast.show({
        type: 'success',
        text1: 'Success',
        text2: data?.message || 'Example created successfully.',
      });
    },
    onError: (error: any) => {
      const errMsg = extractErrorMessage(error, 'Failed to create example.');
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 6. Mutation Hook with Parameter Object
// ----------------------------------------------------
export function useUploadExampleFile() {
  const queryClient = useQueryClient();

  return useMutation<any, any, { id: string; formData: FormData }>({
    mutationFn: ({ id, formData }) => uploadExampleFile(id, formData),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: exampleKeys.detail(variables.id) });
      Toast.show({
        type: 'success',
        text1: 'File Uploaded',
        text2: 'Document uploaded successfully.',
      });
    },
    onError: (error: any) => {
      const errMsg = extractErrorMessage(error, 'File upload failed.');
      Toast.show({
        type: 'error',
        text1: 'Upload Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}
```

---

## 6. Tier 4: Consumption in UI Components (`app/` or `components/`)

### Fetching Pattern:
```typescript
import React from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useExamples } from '@/hooks/useExample';

export function ExampleListScreen() {
  const { data, isLoading, isError, refetch } = useExamples({ status: 'active' });

  if (isLoading) {
    return <ActivityIndicator size="large" />;
  }

  if (isError) {
    return <Text onPress={() => refetch()}>Failed to load. Tap to retry.</Text>;
  }

  return (
    <View>
      {data?.data.map((item) => (
        <Text key={item.id}>{item.name}</Text>
      ))}
    </View>
  );
}
```

### Mutation Pattern:
```typescript
import React from 'react';
import { Pressable, Text } from 'react-native';
import { useCreateExample } from '@/hooks/useExample';

export function CreateExampleButton() {
  const createMutation = useCreateExample();

  const handleCreate = async () => {
    try {
      await createMutation.mutateAsync({
        name: 'New Item Name',
        description: 'Optional description',
      });
      // Additional local state cleanups or navigation here
    } catch {
      // Error toast is already handled globally in useCreateExample onError
    }
  };

  return (
    <Pressable
      onPress={handleCreate}
      disabled={createMutation.isPending}>
      <Text>{createMutation.isPending ? 'Saving...' : 'Create'}</Text>
    </Pressable>
  );
}
```

---

## 7. Strict Do's and Don'ts Checklist

| Rule | Requirement | Why |
| :--- | :--- | :--- |
| ❌ **No Inline Interfaces** | Do not declare interfaces in `services/api/` or `hooks/`. | Types must reside in `types/<domain>.ts` for centralized reuse. |
| ❌ **No Raw Axios/Fetch** | Never use raw `fetch()` or instantiate `new axios()`. | Always import `axios from './httpRequest'` which handles token auth, interceptors, and 401 logout. |
| ❌ **No UI/Toast in API layer** | Never import `Toast` or call `alert()` in `services/api/`. | API files must stay pure; error presentation belongs in the Hook or UI layer. |
| ❌ **No Hardcoded Query Keys** | Never write strings like `['examples', id]` directly in hooks. | Use the `exampleKeys` factory object to prevent cache invalidation mismatches. |
| ✅ **Always Sanitize Errors** | Use `extractErrorMessage(error)` in `onError`. | Standardizes Axios backend errors, network timeouts, and fallback strings. |
| ✅ **Always Invalidate Cache** | Call `queryClient.invalidateQueries` in `onSuccess`. | Keeps UI data fresh without needing manual state prop drilling or manual reloads. |
