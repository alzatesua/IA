// src/pages/Login.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import client from "../api/client";

type TokenResponse = { access: string; refresh: string };

export default function Login() {
  const nav = useNavigate();
  const [username, setUser] = useState("");
  const [password, setPass] = useState("");
  const [show, setShow] = useState(false);

  const { mutate, isPending, error } = useMutation({
    mutationKey: ["login"],
    mutationFn: async () => {
      // SimpleJWT espera { username, password }.
      // Si tu USERNAME_FIELD es email, igual envías "username" con el email.
      const { data } = await client.post<TokenResponse>("/auth/token/", {
        username,
        password,
      });
      return data;
    },
    onSuccess: (data) => {
      // guarda tokens
      localStorage.setItem("token", data.access);
      localStorage.setItem("refresh", data.refresh);
      // navega al dashboard
      nav("/", { replace: true });
    },
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username || !password) return;
    mutate();
  }

  const apiError =
    (error as any)?.response?.data?.detail ||
    (error as any)?.message ||
    "";

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#f8fafc",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 12,
          boxShadow: "0 10px 20px rgba(0,0,0,.04)",
          padding: 24,
        }}
      >
        <h2 style={{ margin: 0, marginBottom: 8 }}>Ingresar</h2>
        <p style={{ marginTop: 0, color: "#6b7280", fontSize: 14 }}>
          Usa tu usuario y contraseña.
        </p>

        <form onSubmit={onSubmit}>
          <label style={{ fontSize: 12, color: "#6b7280" }}>Usuario o email</label>
          <input
            value={username}
            onChange={(e) => setUser(e.target.value)}
            placeholder="admin o correo@dominio.com"
            autoFocus
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid #e5e7eb",
              borderRadius: 8,
              marginTop: 6,
              marginBottom: 12,
              outline: "none",
            }}
          />

          <label style={{ fontSize: 12, color: "#6b7280" }}>Contraseña</label>
          <div style={{ position: "relative" }}>
            <input
              value={password}
              onChange={(e) => setPass(e.target.value)}
              type={show ? "text" : "password"}
              placeholder="••••••••"
              style={{
                width: "100%",
                padding: "10px 12px",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                marginTop: 6,
                marginBottom: 12,
                outline: "none",
              }}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              style={{
                position: "absolute",
                right: 8,
                top: 10,
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontSize: 12,
                color: "#6b7280",
              }}
            >
              {show ? "Ocultar" : "Ver"}
            </button>
          </div>

          {apiError && (
            <div
              style={{
                background: "#fef2f2",
                color: "#991b1b",
                border: "1px solid #fecaca",
                borderRadius: 8,
                padding: "8px 10px",
                fontSize: 13,
                marginBottom: 12,
              }}
            >
              {apiError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPending || !username || !password}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 8,
              border: "none",
              background: isPending ? "#9ca3af" : "#16a34a",
              color: "#fff",
              fontWeight: 700,
              cursor: isPending ? "not-allowed" : "pointer",
            }}
          >
            {isPending ? "Ingresando…" : "Entrar"}
          </button>
        </form>

        <div style={{ marginTop: 12, fontSize: 12, color: "#6b7280" }}>
          ¿Sin cuenta? Pídele acceso al administrador.
        </div>
      </div>
    </div>
  );
}
