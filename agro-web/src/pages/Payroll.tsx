// src/pages/Payroll.tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import client from "../api/client";

/* ========= Tipos ========= */
type Worker = {
  id: number;
  full_name: string;
  document?: string;
  phone?: string;
  is_active: boolean;
};

type Debt = {
  id: number;
  worker: number;
  worker_name: string;
  description: string;
  amount: number;
  created_at: string;
  paid: boolean;
};

type Payment = {
  id: number;
  worker: number;
  worker_name: string;
  debt: number | null;
  amount: number;
  created_at: string;
  note: string;
};

type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

/* ========= Helper ========= */
function asList<T>(data: Paginated<T> | T[] | null | undefined): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : (data.results ?? []);
}

export default function Payroll() {
  const qc = useQueryClient();

  /* ========= Queries ========= */
  const {
    data: workersRaw,
    isLoading: wLoading,
    isError: wError,
  } = useQuery({
    queryKey: ["workers"],
    queryFn: async () =>
      (await client.get<Paginated<Worker> | Worker[]>("/commerce/workers/")).data,
    staleTime: 30_000,
  });

  const {
    data: debtsRaw,
    isLoading: dLoading,
    isError: dError,
  } = useQuery({
    queryKey: ["debts", "pending"],
    queryFn: async () =>
      (await client.get<Paginated<Debt> | Debt[]>("/commerce/debts/?paid=false")).data,
    keepPreviousData: true,
  });

  const {
    data: paymentsRaw,
    isLoading: pLoading,
    isError: pError,
  } = useQuery({
    queryKey: ["payments"],
    queryFn: async () =>
      (await client.get<Paginated<Payment> | Payment[]>("/commerce/payments/")).data,
  });

  const workers: Worker[] = asList<Worker>(workersRaw);
  const debts: Debt[] = asList<Debt>(debtsRaw);
  const payments: Payment[] = asList<Payment>(paymentsRaw);

  /* ========= Crear deuda ========= */
  const [newWorkerId, setNewWorkerId] = useState<number | "">("");
  const [newAmount, setNewAmount] = useState<string>("");
  const [newDesc, setNewDesc] = useState<string>("");

  const createDebt = useMutation({
    mutationFn: async () =>
      (
        await client.post("/commerce/debts/", {
          worker: newWorkerId,
          amount: Number(newAmount),
          description: newDesc,
        })
      ).data,
    onSuccess: () => {
      setNewWorkerId("");
      setNewAmount("");
      setNewDesc("");
      qc.invalidateQueries({ queryKey: ["debts", "pending"] });
    },
  });

  /* ========= Pagar deuda ========= */
  const [partialById, setPartialById] = useState<Record<number, string>>({});

  const payDebt = useMutation({
    mutationFn: async (vars: { id: number; amount?: number }) =>
      (await client.post(`/commerce/debts/${vars.id}/pay/`, vars.amount ? { amount: vars.amount } : {})).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["debts", "pending"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      setPartialById({});
    },
  });

  const totalPending = useMemo<number>(
    () => debts.reduce((acc, d) => acc + Number(d.amount || 0), 0),
    [debts]
  );

  /* ========= Loading / Error ========= */
  if (wLoading || dLoading || pLoading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>Cargando información...</div>
      </div>
    );
  }

  if (wError || dError || pError) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>Error cargando datos</div>
      </div>
    );
  }

  /* ========= UI ========= */
  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Gestión de Pagos</h1>
          <p style={styles.subtitle}>Administra deudas y pagos a trabajadores</p>
        </div>
        <div style={styles.totalBadge}>
          <span style={styles.totalLabel}>Total pendiente</span>
          <span style={styles.totalAmount}>
            ${Number(totalPending || 0).toLocaleString()}
          </span>
        </div>
      </div>

      {/* Grid de dos columnas */}
      <div style={styles.mainGrid}>
        {/* --------- Deudas pendientes --------- */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Deudas Pendientes</h2>
          
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th style={styles.th}>Trabajador</th>
                  <th style={styles.th}>Descripción</th>
                  <th style={{...styles.th, textAlign: "right"}}>Monto</th>
                  <th style={styles.th}>Fecha</th>
                  <th style={styles.th}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {debts.map((d) => {
                  const partial = partialById[d.id] ?? "";
                  return (
                    <tr key={d.id} style={styles.tableRow}>
                      <td style={styles.td}>
                        <span style={styles.workerName}>{d.worker_name}</span>
                      </td>
                      <td style={styles.td}>{d.description || "-"}</td>
                      <td style={{...styles.td, textAlign: "right"}}>
                        <span style={styles.debtAmount}>
                          ${Number(d.amount).toLocaleString()}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <span style={styles.dateText}>{d.created_at}</span>
                      </td>
                      <td style={styles.td}>
                        <div style={styles.paymentActions}>
                          <input
                            value={partial}
                            onChange={(e) =>
                              setPartialById((m) => ({ ...m, [d.id]: e.target.value }))
                            }
                            placeholder="Parcial"
                            style={styles.partialInput}
                          />
                          <button
                            onClick={() =>
                              payDebt.mutate({
                                id: d.id,
                                amount: partial ? Number(partial) : undefined,
                              })
                            }
                            disabled={payDebt.isPending}
                            style={styles.btnPay}
                          >
                            {payDebt.isPending ? "..." : partial ? "Parcial" : "Total"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!debts.length && (
                  <tr>
                    <td colSpan={5} style={styles.emptyState}>
                      ✓ No hay deudas pendientes
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Crear deuda */}
          <div style={styles.createSection}>
            <h3 style={styles.createTitle}>Nueva Deuda</h3>
            <div style={styles.createForm}>
              <select
                value={newWorkerId}
                onChange={(e) => setNewWorkerId(Number(e.target.value) || "")}
                style={styles.select}
              >
                <option value="">Seleccionar trabajador...</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.full_name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Monto"
                type="number"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                style={styles.input}
              />
              <input
                placeholder="Descripción"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                style={{...styles.input, flex: 1}}
              />
              <button
                onClick={() => newWorkerId && newAmount && createDebt.mutate()}
                disabled={createDebt.isPending || !newWorkerId || !newAmount}
                style={styles.btnCreate}
              >
                {createDebt.isPending ? "Guardando..." : "+ Agregar"}
              </button>
            </div>
          </div>
        </div>

        {/* --------- Pagos recientes --------- */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Pagos Recientes</h2>
          
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th style={styles.th}>Trabajador</th>
                  <th style={{...styles.th, textAlign: "right"}}>Monto</th>
                  <th style={styles.th}>Fecha</th>
                  <th style={styles.th}>Nota</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} style={styles.tableRow}>
                    <td style={styles.td}>
                      <span style={styles.workerName}>{p.worker_name}</span>
                    </td>
                    <td style={{...styles.td, textAlign: "right"}}>
                      <span style={styles.paymentAmount}>
                        ${Number(p.amount).toLocaleString()}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span style={styles.dateText}>
                        {new Date(p.created_at).toLocaleString()}
                      </span>
                    </td>
                    <td style={styles.td}>{p.note || "-"}</td>
                  </tr>
                ))}
                {!payments.length && (
                  <tr>
                    <td colSpan={4} style={styles.emptyState}>
                      No hay pagos registrados
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========= Styles ========= */
const styles = {
  container: {
    minHeight: "100vh",
    background: "#f5f7fa",
    padding: "24px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  },
  loading: {
    textAlign: "center" as const,
    padding: "48px",
    fontSize: "18px",
    color: "#6b7280"
  },
  error: {
    background: "#fee",
    color: "#c33",
    padding: "16px 20px",
    borderRadius: "12px",
    fontSize: "15px",
    fontWeight: "500" as const
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "32px",
    flexWrap: "wrap" as const,
    gap: "16px"
  },
  title: {
    fontSize: "32px",
    fontWeight: "700" as const,
    color: "#1f2937",
    margin: "0 0 8px 0"
  },
  subtitle: {
    fontSize: "16px",
    color: "#6b7280",
    margin: 0
  },
  totalBadge: {
    background: "#ffffff",
    borderRadius: "12px",
    padding: "16px 24px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
    border: "2px solid #2b7de9",
    textAlign: "center" as const
  },
  totalLabel: {
    display: "block",
    fontSize: "13px",
    color: "#6b7280",
    fontWeight: "500" as const,
    marginBottom: "4px"
  },
  totalAmount: {
    display: "block",
    fontSize: "28px",
    fontWeight: "700" as const,
    color: "#ef4444"
  },
  mainGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(500px, 1fr))",
    gap: "24px"
  },
  card: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "28px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
    border: "1px solid #e5e7eb"
  },
  cardTitle: {
    fontSize: "20px",
    fontWeight: "600" as const,
    color: "#1f2937",
    margin: "0 0 20px 0",
    borderBottom: "3px solid #2b7de9",
    paddingBottom: "12px",
    display: "inline-block"
  },
  tableWrapper: {
    overflowX: "auto" as const,
    borderRadius: "12px",
    border: "1px solid #e5e7eb",
    marginBottom: "20px"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: "14px"
  },
  tableHeader: {
    background: "#f9fafb"
  },
  th: {
    padding: "12px 16px",
    textAlign: "left" as const,
    fontWeight: "600" as const,
    color: "#374151",
    borderBottom: "2px solid #e5e7eb",
    fontSize: "13px"
  },
  tableRow: {
    borderBottom: "1px solid #f3f4f6",
    transition: "background 0.2s"
  },
  td: {
    padding: "12px 16px",
    color: "#6b7280"
  },
  workerName: {
    fontWeight: "500" as const,
    color: "#1f2937"
  },
  debtAmount: {
    fontWeight: "600" as const,
    color: "#ef4444",
    fontSize: "15px"
  },
  paymentAmount: {
    fontWeight: "600" as const,
    color: "#10b981",
    fontSize: "15px"
  },
  dateText: {
    fontSize: "13px",
    color: "#9ca3af"
  },
  paymentActions: {
    display: "flex",
    gap: "8px",
    alignItems: "center"
  },
  partialInput: {
    padding: "6px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "13px",
    width: "90px",
    outline: "none",
    fontFamily: "inherit"
  },
  btnPay: {
    padding: "6px 14px",
    background: "#10b981",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500" as const,
    cursor: "pointer",
    transition: "all 0.2s",
    whiteSpace: "nowrap" as const
  },
  emptyState: {
    textAlign: "center" as const,
    padding: "32px",
    color: "#9ca3af",
    fontSize: "14px"
  },
  createSection: {
    background: "#f9fafb",
    borderRadius: "12px",
    padding: "20px",
    border: "1px solid #e5e7eb"
  },
  createTitle: {
    fontSize: "16px",
    fontWeight: "600" as const,
    color: "#374151",
    margin: "0 0 16px 0"
  },
  createForm: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap" as const,
    alignItems: "stretch"
  },
  select: {
    padding: "10px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    fontSize: "14px",
    outline: "none",
    transition: "all 0.2s",
    fontFamily: "inherit",
    background: "#ffffff",
    cursor: "pointer",
    minWidth: "200px",
    flex: 1
  },
  input: {
    padding: "10px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    fontSize: "14px",
    outline: "none",
    transition: "all 0.2s",
    fontFamily: "inherit",
    background: "#ffffff",
    minWidth: "120px"
  },
  btnCreate: {
    padding: "10px 24px",
    background: "#2b7de9",
    color: "#ffffff",
    border: "none",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: "600" as const,
    cursor: "pointer",
    transition: "all 0.2s",
    whiteSpace: "nowrap" as const
  }
};

// Agregar hover effects
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.textContent = `
    input:focus, select:focus {
      border-color: #2b7de9 !important;
      box-shadow: 0 0 0 3px rgba(43, 125, 233, 0.1) !important;
    }
    button:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    button[style*="background: #2b7de9"]:hover:not(:disabled) {
      background: #1e6dd4 !important;
    }
    button[style*="background: #10b981"]:hover:not(:disabled) {
      background: #059669 !important;
    }
    tr:hover {
      background: #f9fafb !important;
    }
  `;
  document.head.appendChild(styleSheet);
}