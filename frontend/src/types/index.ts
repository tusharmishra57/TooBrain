export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Brain {
  id: string;
  name: string;
  description?: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  _count?: { sources: number };
  sources?: Source[];
}

export type SourceType = 'PDF' | 'TEXT' | 'YOUTUBE';
export type SourceStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface Source {
  id: string;
  name: string;
  type: SourceType;
  status: SourceStatus;
  brainId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
