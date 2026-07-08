const API_BASE = '/api';

interface FetchOptions extends RequestInit {
  token?: string;
}

async function fetchApi<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { token, ...fetchOptions } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'An error occurred');
  }

  return data;
}

// Admin API
export const adminApi = {
  login: (username: string, password: string) =>
    fetchApi<{ token: string; admin: { id: string; username: string } }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getMe: (token: string) =>
    fetchApi<{ admin: { id: string; username: string; createdAt: string } }>('/admin/me', { token }),

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    fetchApi<{ message: string }>('/admin/password', {
      method: 'PUT',
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

// Categories API
export const categoriesApi = {
  getAll: (token?: string, includeInactive = false) =>
    fetchApi<{ categories: Category[] }>(`/categories?includeInactive=${includeInactive}`, { token }),

  create: (token: string, data: { name: string; description?: string; color?: string }) =>
    fetchApi<{ category: Category }>('/categories', {
      method: 'POST',
      token,
      body: JSON.stringify(data),
    }),

  update: (token: string, id: string, data: Partial<{ name: string; description: string; color: string; isActive: boolean }>) =>
    fetchApi<{ category: Category }>(`/categories/${id}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(data),
    }),

  delete: (token: string, id: string) =>
    fetchApi<{ message: string }>(`/categories/${id}`, {
      method: 'DELETE',
      token,
    }),

  toggle: (token: string, id: string) =>
    fetchApi<{ category: Category }>(`/categories/${id}/toggle`, {
      method: 'PATCH',
      token,
    }),
};

// Questions API
export const questionsApi = {
  getAll: (token: string, params: { page?: number; limit?: number; categoryId?: string; search?: string; type?: string } = {}) => {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.limit) searchParams.set('limit', params.limit.toString());
    if (params.categoryId) searchParams.set('categoryId', params.categoryId);
    if (params.search) searchParams.set('search', params.search);
    if (params.type) searchParams.set('type', params.type);

    return fetchApi<{ questions: Question[]; pagination: Pagination }>(`/questions?${searchParams}`, { token });
  },

  get: (token: string, id: string) =>
    fetchApi<{ question: Question }>(`/questions/${id}`, { token }),

  create: (token: string, data: QuestionInput) =>
    fetchApi<{ question: Question }>('/questions', {
      method: 'POST',
      token,
      body: JSON.stringify(data),
    }),

  update: (token: string, id: string, data: Partial<QuestionInput>) =>
    fetchApi<{ question: Question }>(`/questions/${id}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(data),
    }),

  delete: (token: string, id: string) =>
    fetchApi<{ message: string }>(`/questions/${id}`, {
      method: 'DELETE',
      token,
    }),

  bulkDelete: (token: string, ids: string[]) =>
    fetchApi<{ deleted: number }>('/questions/bulk-delete', {
      method: 'POST',
      token,
      body: JSON.stringify({ ids }),
    }),

  toggle: (token: string, id: string) =>
    fetchApi<{ question: Question }>(`/questions/${id}/toggle`, {
      method: 'PATCH',
      token,
    }),

  uploadImage: async (token: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`${API_BASE}/questions/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Upload failed');
    }

    return data as { url: string };
  },

  getStats: (token: string) =>
    fetchApi<QuestionStats>('/questions/stats/overview', { token }),
};

// Lobby API
export const lobbyApi = {
  getRooms: () =>
    fetchApi<{ rooms: PublicRoom[] }>('/lobby/rooms'),

  checkRoom: (code: string) =>
    fetchApi<PublicRoom>(`/lobby/rooms/${code}`),
};

// Types
export interface Category {
  id: string;
  name: string;
  description: string | null;
  color: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { questions: number };
}

export interface Question {
  id: string;
  type: 'IMAGE' | 'TEXT';
  content: string;
  textOverlay?: string | null;
  answers: string[];
  hint: string | null;
  difficulty: number;
  categoryId: string;
  category: { id: string; name: string; color: string };
  isActive: boolean;
  timesPlayed: number;
  timesCorrect: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionInput {
  type: 'IMAGE' | 'TEXT';
  content: string;
  textOverlay?: string | null;
  answers: string[];
  hint?: string | null;
  difficulty?: number;
  categoryId: string;
  isActive?: boolean;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicRoom {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: string;
  isPublic?: boolean;
}

export interface QuestionStats {
  totalQuestions: number;
  totalCategories: number;
  byType: Record<string, number>;
  byCategory: Array<{ id: string; name: string; color: string; count: number }>;
}
