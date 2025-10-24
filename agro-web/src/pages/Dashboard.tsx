import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import client from "../api/client";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { Link } from "react-router-dom";

type KPIResponse = {
  total_production_kg: number;
  total_incomes: number;
  total_costs: number;
  outstanding_debts?: number;
  balance?: number;
  series?: {
    production?: { y: number; m: number; value: number | string }[];
    incomes?: { y: number; m: number; value: number | string }[];
    costs?: { y: number; m: number; value: number | string }[];
  };
};

type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };
type Debt = { id: number; worker_name: string; amount: number | string; description: string; created_at: string };
type Payment = { id: number; worker_name: string; amount: number | string; created_at: string; note: string | null };

function asList<T>(data: Paginated<T> | T[] | undefined | null): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results ?? [];
}

function fmtMoney(v: number | string | undefined) {
  return `$ ${Number(v || 0).toLocaleString()}`;
}
function fmtKg(v: number | string | undefined) {
  return `${Number(v || 0).toLocaleString()} kg`;
}
function monthKey(y: number, m: number) {
  return `${y}-${String(m).padStart(2, "0")}`;
}

export default function Dashboard() {
  const { data: kpi, isLoading: kLoading, isError: kError } = useQuery({
    queryKey: ["kpis"],
    queryFn: async () => (await client.get<KPIResponse>("/reports/kpis/")).data,
  });

  const { data: debtsRaw } = useQuery({
    queryKey: ["debts", "dashboard"],
    queryFn: async () =>
      (await client.get<Paginated<Debt> | Debt[]>("/commerce/debts/?paid=false&page_size=5")).data,
  });
  const { data: paysRaw } = useQuery({
    queryKey: ["payments", "dashboard"],
    queryFn: async () =>
      (await client.get<Paginated<Payment> | Payment[]>("/commerce/payments/?page_size=5")).data,
  });

  const debts = asList<Debt>(debtsRaw);
  const payments = asList<Payment>(paysRaw);

  const chartData = useMemo(() => {
    const P = kpi?.series?.production ?? [];
    const I = kpi?.series?.incomes ?? [];
    const C = kpi?.series?.costs ?? [];

    const map = new Map<string, { name: string; production: number; incomes: number; costs: number }>();

    const touch = (y: number, m: number) => {
      const key = monthKey(y, m);
      if (!map.has(key)) map.set(key, { name: key, production: 0, incomes: 0, costs: 0 });
      return key;
    };

    for (const r of P) {
      const key = touch(r.y, r.m);
      map.get(key)!.production = Number(r.value || 0);
    }
    for (const r of I) {
      const key = touch(r.y, r.m);
      map.get(key)!.incomes = Number(r.value || 0);
    }
    for (const r of C) {
      const key = touch(r.y, r.m);
      map.get(key)!.costs = Number(r.value || 0);
    }

    return [...map.values()].sort((a, b) => (a.name > b.name ? 1 : -1));
  }, [kpi]);

  if (kLoading) return (
    <div style={styles.container}>
      <div style={styles.loading}>Cargando dashboard...</div>
    </div>
  );
  
  if (kError) return (
    <div style={styles.container}>
      <div style={styles.error}>Error cargando KPIs</div>
    </div>
  );

  const balance = (kpi?.balance ?? ((kpi?.total_incomes ?? 0) - (kpi?.total_costs ?? 0)));

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Dashboard</h1>
          <p style={styles.subtitle}>Resumen general del negocio</p>
        </div>
        <div style={styles.headerActions}>
          <Link to="/commerce/sales" style={styles.linkButton}>
            + Registrar venta
          </Link>
          <Link to="/payroll" style={styles.linkButtonSecondary}>
            Gestionar pagos
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={styles.kpiGrid}>
        <KPICard 
          title="Producción Total" 
          value={fmtKg(kpi?.total_production_kg)}
          icon="📦"
          color="#10b981"
        />
        <KPICard 
          title="Ingresos" 
          value={fmtMoney(kpi?.total_incomes)}
          icon="💰"
          color="#2b7de9"
        />
        <KPICard 
          title="Costos" 
          value={fmtMoney(kpi?.total_costs)}
          icon="💳"
          color="#f59e0b"
        />
        <KPICard 
          title="Deudas Pendientes" 
          value={fmtMoney(kpi?.outstanding_debts)}
          icon="⚠️"
          color="#ef4444"
          link="/payroll"
          linkText="Ver deudas"
        />
        <KPICard 
          title="Balance" 
          value={fmtMoney(balance)}
          icon="📊"
          color={balance >= 0 ? "#10b981" : "#ef4444"}
        />
      </div>

      {/* Gráfico */}
      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Tendencia Mensual</h2>
        <div style={styles.chartContainer}>
          <ResponsiveContainer>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis 
                dataKey="name" 
                stroke="#6b7280"
                style={{ fontSize: 12 }}
              />
              <YAxis 
                yAxisId="money" 
                tickFormatter={(v)=> `$${Number(v).toLocaleString()}`}
                stroke="#6b7280"
                style={{ fontSize: 12 }}
              />
              <YAxis 
                yAxisId="kg" 
                orientation="right" 
                tickFormatter={(v)=> `${Number(v).toLocaleString()} kg`}
                stroke="#6b7280"
                style={{ fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
                }}
                formatter={(val, name) => {
                  const v = Number(val || 0);
                  return name === "Producción (kg)"
                    ? [`${v.toLocaleString()} kg`, name]
                    : [`$ ${v.toLocaleString()}`, name];
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: "20px" }}
                iconType="line"
              />
              <Line 
                type="monotone" 
                dataKey="costs" 
                name="Costos" 
                yAxisId="money" 
                stroke="#f59e0b"
                strokeWidth={3}
                dot={{ fill: "#f59e0b", r: 4 }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line 
                type="monotone" 
                dataKey="incomes" 
                name="Ingresos" 
                yAxisId="money" 
                stroke="#2b7de9"
                strokeWidth={3}
                dot={{ fill: "#2b7de9", r: 4 }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line 
                type="monotone" 
                dataKey="production" 
                name="Producción (kg)" 
                yAxisId="kg" 
                stroke="#10b981"
                strokeWidth={3}
                dot={{ fill: "#10b981", r: 4 }}
                activeDot={{ r: 6 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tablas */}
      <div style={styles.tablesGrid}>
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Deudas Pendientes (Top 5)</h2>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th style={styles.th}>Trabajador</th>
                  <th style={{...styles.th, textAlign: "right"}}>Monto</th>
                  <th style={styles.th}>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {debts.map((d) => (
                  <tr key={d.id} style={styles.tableRow}>
                    <td style={styles.td}>{d.worker_name}</td>
                    <td style={{...styles.td, textAlign: "right", fontWeight: "600", color: "#ef4444"}}>
                      {fmtMoney(d.amount)}
                    </td>
                    <td style={styles.td}>{d.created_at}</td>
                  </tr>
                ))}
                {!debts.length && (
                  <tr>
                    <td colSpan={3} style={styles.emptyState}>
                      No hay deudas pendientes
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={styles.cardFooter}>
            <Link to="/payroll" style={styles.cardLink}>
              Gestionar pagos →
            </Link>
          </div>
        </div>

        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Pagos Recientes (Top 5)</h2>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th style={styles.th}>Trabajador</th>
                  <th style={{...styles.th, textAlign: "right"}}>Monto</th>
                  <th style={styles.th}>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} style={styles.tableRow}>
                    <td style={styles.td}>{p.worker_name}</td>
                    <td style={{...styles.td, textAlign: "right", fontWeight: "600", color: "#10b981"}}>
                      {fmtMoney(p.amount)}
                    </td>
                    <td style={styles.td}>{new Date(p.created_at).toLocaleString()}</td>
                  </tr>
                ))}
                {!payments.length && (
                  <tr>
                    <td colSpan={3} style={styles.emptyState}>
                      Sin pagos aún
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={styles.cardFooter}>
            <Link to="/payroll" style={styles.cardLink}>
              Ver todos los pagos →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ====== KPI Card Component ====== */
function KPICard({ 
  title, 
  value, 
  icon, 
  color,
  link,
  linkText 
}: { 
  title: string; 
  value: string; 
  icon: string;
  color: string;
  link?: string;
  linkText?: string;
}) {
  return (
    <div style={styles.kpiCard}>
      <div style={styles.kpiHeader}>
        <span style={styles.kpiTitle}>{title}</span>
        <span style={{...styles.kpiIcon, background: `${color}15`, color}}>{icon}</span>
      </div>
      <div style={{...styles.kpiValue, color}}>{value}</div>
      {link && linkText && (
        <Link to={link} style={styles.kpiLink}>{linkText}</Link>
      )}
    </div>
  );
}

/* ====== Styles ====== */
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
  headerActions: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap" as const
  },
  linkButton: {
    padding: "10px 20px",
    background: "#2b7de9",
    color: "#ffffff",
    textDecoration: "none",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: "600" as const,
    transition: "all 0.2s",
    display: "inline-block"
  },
  linkButtonSecondary: {
    padding: "10px 20px",
    background: "#ffffff",
    color: "#374151",
    textDecoration: "none",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: "600" as const,
    transition: "all 0.2s",
    border: "1px solid #e5e7eb",
    display: "inline-block"
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "20px",
    marginBottom: "32px"
  },
  kpiCard: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "24px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
    border: "1px solid #e5e7eb",
    transition: "all 0.2s"
  },
  kpiHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px"
  },
  kpiTitle: {
    fontSize: "13px",
    color: "#6b7280",
    fontWeight: "500" as const,
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px"
  },
  kpiIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px"
  },
  kpiValue: {
    fontSize: "28px",
    fontWeight: "700" as const,
    marginBottom: "8px"
  },
  kpiLink: {
    fontSize: "13px",
    color: "#2b7de9",
    textDecoration: "none",
    fontWeight: "500" as const
  },
  card: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "28px",
    marginBottom: "24px",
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
  chartContainer: {
    width: "100%",
    height: "360px",
    marginTop: "20px"
  },
  tablesGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))",
    gap: "24px"
  },
  tableWrapper: {
    overflowX: "auto" as const,
    borderRadius: "12px",
    border: "1px solid #e5e7eb"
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
  emptyState: {
    textAlign: "center" as const,
    padding: "24px",
    color: "#9ca3af",
    fontSize: "14px"
  },
  cardFooter: {
    marginTop: "16px",
    paddingTop: "12px",
    borderTop: "1px solid #f3f4f6"
  },
  cardLink: {
    fontSize: "14px",
    color: "#2b7de9",
    textDecoration: "none",
    fontWeight: "500" as const
  }
};

// Agregar hover effects
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.textContent = `
    a[href]:hover {
      opacity: 0.9;
      transform: translateY(-1px);
    }
    div[style*="kpiCard"]:hover {
      box-shadow: 0 4px 12px rgba(0,0,0,0.1) !important;
      transform: translateY(-2px);
    }
    tr:hover {
      background: #f9fafb !important;
    }
  `;
  document.head.appendChild(styleSheet);
}