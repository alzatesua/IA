// src/api/auth.ts
import client, { setTokens, clearTokens } from "./client";

export async function login(username: string, password: string) {
  const { data } = await client.post("/auth/token/", { username, password });
  setTokens({ access: data.access, refresh: data.refresh });
}

export function logout() {
  clearTokens();
}
