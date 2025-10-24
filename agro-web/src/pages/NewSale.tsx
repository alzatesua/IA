// src/pages/NewSale.tsx
import { useQuery, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import client from "../api/client";

type Crop = { id:number; name:string };
type Buyer = { id:number; name:string; email?:string; phone?:string };
type Paginated<T> = { count:number; next:string|null; previous:string|null; results:T[] };

function asList<T>(d: Paginated<T> | T[] | undefined | null): T[] {
  if (!d) return [];
  return Array.isArray(d) ? d : d.results ?? [];
}

export default function NewSale(){
  const { data: cropsRaw, isLoading: cLoading } = useQuery({
    queryKey:["crops"],
    queryFn: async()=> (await client.get<Paginated<Crop>|Crop[]>("/crops/")).data
  });
  const crops = asList<Crop>(cropsRaw);

  const [cropId, setCropId] = useState<number | "">("");
  const [qty, setQty] = useState<string>("");
  const [price, setPrice] = useState<string>("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");

  const total = useMemo(()=> {
    const q = Number(qty||0), p = Number(price||0);
    return q * p;
  }, [qty, price]);

  const { mutate, isPending, error, isSuccess, data } = useMutation({
    mutationKey:["new-sale"],
    mutationFn: async ()=>{
      const buyer = (await client.post<Buyer>("/commerce/buyers/", {
        name: buyerName, email: buyerEmail, phone: buyerPhone
      })).data;

      const listing = (await client.post("/commerce/listings/", {
        seller: 2,
        crop: cropId,
        quantity_kg: Number(qty),
        min_price_per_kg: Number(price),
        is_auction: false,
        status: "sold"
      })).data as { id:number };

      const invoice = (await client.post("/commerce/invoices/", {
        listing: listing.id,
        buyer: buyer.id,
        total_amount: Number(total),
        is_proforma: false
      })).data;

      return { buyer, listing, invoice };
    }
  });

  function submit(e: React.FormEvent){
    e.preventDefault();
    if (!cropId || !qty || !price || !buyerName) return;
    mutate();
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Registrar Venta</h1>
          <p style={styles.subtitle}>
            Crea un nuevo comprador, listing vendido y factura
          </p>
        </div>
      </div>

      <div style={styles.infoBox}>
        <span style={styles.infoIcon}>ℹ️</span>
        <div style={styles.infoText}>
          Al guardar, la venta se sumará automáticamente en <strong>Ingresos</strong> y se reflejará en la serie mensual del dashboard
        </div>
      </div>

      <form onSubmit={submit} style={styles.form}>
        {/* Sección Producto */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>🌾 Producto</h2>
          {cLoading ? (
            <div style={styles.loading}>Cargando cultivos...</div>
          ) : (
            <>
              <div style={styles.formGroup}>
                <label style={styles.label}>Cultivo</label>
                <select 
                  value={cropId} 
                  onChange={e=>setCropId(Number(e.target.value)||"")}
                  style={styles.select}
                  required
                >
                  <option value="">-- Selecciona un cultivo --</option>
                  {crops.map(c=> <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div style={styles.grid3}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Cantidad (kg)</label>
                  <input 
                    value={qty} 
                    onChange={e=>setQty(e.target.value)} 
                    placeholder="500"
                    style={styles.input}
                    type="number"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Precio por kg</label>
                  <input 
                    value={price} 
                    onChange={e=>setPrice(e.target.value)} 
                    placeholder="1500"
                    style={styles.input}
                    type="number"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Total</label>
                  <div style={styles.totalDisplay}>
                    $ {Number(total||0).toLocaleString()}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sección Comprador */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>👤 Comprador</h2>
          <div style={styles.formGroup}>
            <label style={styles.label}>Nombre completo *</label>
            <input 
              value={buyerName} 
              onChange={e=>setBuyerName(e.target.value)} 
              placeholder="Comprador Demo"
              style={styles.input}
              required
            />
          </div>
          <div style={styles.grid2}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Email</label>
              <input 
                value={buyerEmail} 
                onChange={e=>setBuyerEmail(e.target.value)} 
                placeholder="comprador@demo.com"
                style={styles.input}
                type="email"
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Teléfono</label>
              <input 
                value={buyerPhone} 
                onChange={e=>setBuyerPhone(e.target.value)} 
                placeholder="300 111 2233"
                style={styles.input}
                type="tel"
              />
            </div>
          </div>
        </div>

        {/* Mensajes */}
        {error && (
          <div style={styles.errorBox}>
            <strong>❌ Error:</strong> {(error as any)?.response?.data?.detail || "Error guardando la venta"}
          </div>
        )}

        {isSuccess && (
          <div style={styles.successBox}>
            <strong>✅ ¡Éxito!</strong> Venta registrada correctamente. La factura ha sido creada.
          </div>
        )}

        {/* Botón submit */}
        <button
          type="submit"
          disabled={isPending || !cropId || !qty || !price || !buyerName}
          style={{
            ...styles.submitButton,
            background: isPending || !cropId || !qty || !price || !buyerName ? "#9ca3af" : "#10b981",
            cursor: isPending || !cropId || !qty || !price || !buyerName ? "not-allowed" : "pointer"
          }}
        >
          {isPending ? "Guardando..." : "💾 Guardar Venta"}
        </button>
      </form>

      {/* Tabla de facturas */}
      <div style={styles.invoicesSection}>
        <h2 style={styles.cardTitle}>Facturas Recientes</h2>
        <InvoicesMini />
      </div>
    </div>
  );
}

/* Mini listado para ver que se guardó */
function InvoicesMini(){
  type InvoiceRow = { id:number; total_amount:number; created_at:string; buyer_name?:string; };
  const { data } = useQuery({
    queryKey:["invoices","mini"],
    queryFn: async()=> (await client.get<Paginated<InvoiceRow>|InvoiceRow[]>("/commerce/invoices/?page_size=10")).data
  });
  const list = asList<InvoiceRow>(data);

  return (
    <div style={styles.tableWrapper}>
      <table style={styles.table}>
        <thead>
          <tr style={styles.tableHeader}>
            <th style={styles.th}>ID</th>
            <th style={styles.th}>Comprador</th>
            <th style={{...styles.th, textAlign:"right"}}>Total</th>
            <th style={styles.th}>Fecha</th>
          </tr>
        </thead>
        <tbody>
          {list.map(r=>(
            <tr key={r.id} style={styles.tableRow}>
              <td style={styles.td}>
                <span style={styles.idBadge}>#{r.id}</span>
              </td>
              <td style={styles.td}>{r.buyer_name || "-"}</td>
              <td style={{...styles.td, textAlign:"right", fontWeight:"600", color:"#10b981"}}>
                $ {Number(r.total_amount||0).toLocaleString()}
              </td>
              <td style={styles.td}>{new Date(r.created_at).toLocaleString()}</td>
            </tr>
          ))}
          {!list.length && (
            <tr>
              <td colSpan={4} style={styles.emptyState}>
                Sin facturas aún
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* Styles */
const styles = {
  container: {
    minHeight: "100vh",
    background: "#f5f7fa",
    padding: "24px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  },
  header: {
    marginBottom: "24px"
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
  infoBox: {
    background: "#e8f4ff",
    border: "1px solid #b3d9ff",
    borderRadius: "12px",
    padding: "16px",
    marginBottom: "24px",
    display: "flex",
    gap: "12px",
    alignItems: "flex-start"
  },
  infoIcon: {
    fontSize: "20px",
    flexShrink: 0
  },
  infoText: {
    fontSize: "14px",
    color: "#1e40af",
    lineHeight: "1.5"
  },
  form: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "24px"
  },
  section: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "28px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
    border: "1px solid #e5e7eb"
  },
  sectionTitle: {
    fontSize: "18px",
    fontWeight: "600" as const,
    color: "#1f2937",
    margin: "0 0 20px 0",
    paddingBottom: "12px",
    borderBottom: "2px solid #f3f4f6"
  },
  formGroup: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "6px",
    marginBottom: "16px"
  },
  label: {
    fontSize: "14px",
    fontWeight: "600" as const,
    color: "#374151"
  },
  input: {
    padding: "10px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    fontSize: "14px",
    outline: "none",
    transition: "all 0.2s",
    fontFamily: "inherit",
    background: "#ffffff"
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
    cursor: "pointer"
  },
  grid2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "16px"
  },
  grid3: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: "16px"
  },
  totalDisplay: {
    padding: "10px 14px",
    background: "#f0fdf4",
    border: "2px solid #10b981",
    borderRadius: "10px",
    fontSize: "18px",
    fontWeight: "700" as const,
    color: "#10b981",
    textAlign: "center" as const
  },
  loading: {
    textAlign: "center" as const,
    padding: "24px",
    color: "#6b7280",
    fontSize: "14px"
  },
  errorBox: {
    background: "#fef2f2",
    color: "#991b1b",
    border: "1px solid #fecaca",
    borderRadius: "12px",
    padding: "12px 16px",
    fontSize: "14px"
  },
  successBox: {
    background: "#ecfdf5",
    color: "#065f46",
    border: "1px solid #a7f3d0",
    borderRadius: "12px",
    padding: "12px 16px",
    fontSize: "14px"
  },
  submitButton: {
    padding: "14px 24px",
    borderRadius: "12px",
    border: "none",
    color: "#ffffff",
    fontSize: "16px",
    fontWeight: "700" as const,
    transition: "all 0.2s",
    boxShadow: "0 2px 4px rgba(0,0,0,0.1)"
  },
  invoicesSection: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "28px",
    marginTop: "24px",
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
    display: "inline-block" as const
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
    padding: "14px 16px",
    textAlign: "left" as const,
    fontWeight: "600" as const,
    color: "#374151",
    borderBottom: "2px solid #e5e7eb"
  },
  tableRow: {
    borderBottom: "1px solid #f3f4f6",
    transition: "background 0.2s"
  },
  td: {
    padding: "14px 16px",
    color: "#6b7280"
  },
  idBadge: {
    background: "#e8f4ff",
    color: "#2b7de9",
    padding: "4px 10px",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "600" as const
  },
  emptyState: {
    textAlign: "center" as const,
    padding: "32px",
    color: "#9ca3af",
    fontSize: "15px"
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
    button:not(:disabled):hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 12px rgba(0,0,0,0.15) !important;
    }
    tr:hover {
      background: #f9fafb !important;
    }
  `;
  document.head.appendChild(styleSheet);
}