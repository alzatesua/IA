// src/components/NavBar.tsx
import { Link, useNavigate } from "react-router-dom";

export default function NavBar() {
  const nav = useNavigate();

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("refresh");
    nav("/login", { replace: true });
  }

  return (
    <header
      style={{
        display: "flex",
        gap: 16,
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 16px",
        borderBottom: "1px solid #e5e7eb",
        background: "#fff",
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}
    >
        <nav style={{ display: "flex", gap: 12 }}>
            <Link to="/">Dashboard</Link>
            <Link to="/chat">Chat</Link>
            <Link to="/workers">Trabajadores</Link>
            <Link to="/payroll">Pagos</Link>
        </nav>


      <button
        onClick={logout}
        style={{
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: "6px 10px",
          background: "#f9fafb",
          cursor: "pointer",
        }}
      >
        Salir
      </button>
    </header>
  );
}
