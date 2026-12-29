declare global {
  namespace Express {
    interface Request {
      user?: { id: string; username: string; jti?: string; exp?: number };
      requestId: string;
    }
  }
}

export {};
