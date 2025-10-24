// src/pages/Workers.tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import client from "../api/client";
import { useMemo, useState } from "react";

type Worker = {
  id: number;
  full_name: string;
  document?: string | null;
  phone?: string | null;
  is_active: boolean;
};

type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

type WorkersResp = Paginated<Worker> | Worker[];

function asList(d: WorkersResp | undefined): Worker[] {
  if (!d) return [];
  return Array.isArray(d) ? d : d.results ?? [];
}

export default function Workers() {
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["workers", { search, page }],
    queryFn: async () => {
      const url = new URL("/commerce/workers/", client.defaults.baseURL);
      if (search) url.searchParams.set("search", search);
      url.searchParams.set("page", String(page));
      const res = await client.get<WorkersResp>(url.pathname + url.search);
      return res.data;
    },
    keepPreviousData: true,
  });

  const list = asList(data);
  const count = Array.isArray(data) ? data.length : (data?.count ?? 0);
  const hasNext = !Array.isArray(data) && Boolean(data?.next);
  const hasPrev = !Array.isArray(data) && Boolean(data?.previous);

  const [newRow, setNewRow] = useState<Partial<Worker>>({
    full_name: "",
    document: "",
    phone: "",
    is_active: true,
  });

  const create = useMutation({
    mutationFn: async () => (await client.post("/commerce/workers/", newRow)).data,
    onSuccess: () => {
      setNewRow({ full_name: "", document: "", phone: "", is_active: true });
      qc.invalidateQueries({ queryKey: ["workers"] });
    },
  });

  const [editId, setEditId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Partial<Worker>>({});

  const startEdit = (w: Worker) => {
    setEditId(w.id);
    setDraft({
      full_name: w.full_name,
      document: w.document ?? "",
      phone: w.phone ?? "",
      is_active: w.is_active,
    });
  };
  const cancelEdit = () => {
    setEditId(null);
    setDraft({});
  };

  const update = useMutation({
    mutationFn: async () =>
      (await client.patch(`/commerce/workers/${editId}/`, draft)).data,
    onSuccess: () => {
      cancelEdit();
      qc.invalidateQueries({ queryKey: ["workers"] });
    },
  });

  const remove = useMutation({
    mutationFn: async (id: number) => (await client.delete(`/commerce/workers/${id}/`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workers"] }),
  });

  const disabledCreate = !newRow.full_name || create.isPending || isFetching;
  const disabledSave = !draft.full_name || update.isPending || isFetching;

  const headerInfo = useMemo(() => {
    if (Array.isArray(data)) return `Total: ${count}`;
    const perPage = list.length || 1;
    const from = (page - 1) * perPage + (list.length ? 1 : 0);
    const to = (page - 1) * perPage + list.length;
    return `${from}–${to} de ${count}`;
  }, [data, list, page, count]);

  if (isError) return (
    <div style={styles.container}>
      <div style={styles.error}>Error cargando trabajadores</div>
    </div>
  );

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Trabajadores</h1>
          <p style={styles.subtitle}>Gestiona el personal y sus datos</p>
        </div>
      </div>

      {/* Buscador */}
      <div style={styles.card}>
        <div style={styles.searchWrapper}>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nombre o documento..."
            style={styles.searchInput}
          />
          <button 
            onClick={() => refetch()} 
            disabled={isFetching}
            style={styles.btnSecondary}
          >
            {isFetching ? "Buscando..." : "Buscar"}
          </button>
          <span style={styles.searchCounter}>
            {headerInfo}
          </span>
        </div>
      </div>

      {/* Formulario de alta */}
      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Agregar Trabajador</h2>
        <div style={styles.formGrid}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Nombre completo</label>
            <input
              placeholder="Juan Pérez"
              value={newRow.full_name ?? ""}
              onChange={(e) => setNewRow((r) => ({ ...r, full_name: e.target.value }))}
              style={styles.input}
            />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Documento</label>
            <input
              placeholder="12345678"
              value={newRow.document ?? ""}
              onChange={(e) => setNewRow((r) => ({ ...r, document: e.target.value }))}
              style={styles.input}
            />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Teléfono</label>
            <input
              placeholder="300 000 0000"
              value={newRow.phone ?? ""}
              onChange={(e) => setNewRow((r) => ({ ...r, phone: e.target.value }))}
              style={styles.input}
            />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Estado</label>
            <label style={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={Boolean(newRow.is_active)}
                onChange={(e) => setNewRow((r) => ({ ...r, is_active: e.target.checked }))}
                style={styles.checkbox}
              />
              <span>Activo</span>
            </label>
          </div>
        </div>
        <div style={styles.formActions}>
          <button 
            onClick={() => create.mutate()} 
            disabled={disabledCreate}
            style={styles.btnPrimary}
          >
            {create.isPending ? "Guardando..." : "Agregar Trabajador"}
          </button>
          {create.isError && (
            <span style={styles.errorText}>Error al crear</span>
          )}
          {create.isSuccess && (
            <span style={styles.successText}>Creado ✓</span>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Lista de Trabajadores</h2>
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.tableHeader}>
                <th style={styles.th}>Nombre</th>
                <th style={styles.th}>Documento</th>
                <th style={styles.th}>Teléfono</th>
                <th style={{...styles.th, textAlign: "center"}}>Estado</th>
                <th style={{...styles.th, textAlign: "right"}}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={5} style={styles.loadingCell}>
                    Cargando...
                  </td>
                </tr>
              )}

              {!isLoading && list.map((w) => {
                const isEditing = editId === w.id;
                return (
                  <tr key={w.id} style={styles.tableRow}>
                    <td style={styles.td}>
                      {isEditing ? (
                        <input
                          value={draft.full_name ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, full_name: e.target.value }))}
                          style={styles.inputInline}
                        />
                      ) : (
                        <span style={styles.nameCell}>{w.full_name}</span>
                      )}
                    </td>
                    <td style={styles.td}>
                      {isEditing ? (
                        <input
                          value={draft.document ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, document: e.target.value }))}
                          style={styles.inputInline}
                        />
                      ) : (
                        w.document || "—"
                      )}
                    </td>
                    <td style={styles.td}>
                      {isEditing ? (
                        <input
                          value={draft.phone ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                          style={styles.inputInline}
                        />
                      ) : (
                        w.phone || "—"
                      )}
                    </td>
                    <td style={{...styles.td, textAlign: "center"}}>
                      {isEditing ? (
                        <input
                          type="checkbox"
                          checked={Boolean(draft.is_active)}
                          onChange={(e) => setDraft((d) => ({ ...d, is_active: e.target.checked }))}
                          style={styles.checkbox}
                        />
                      ) : (
                        <span style={w.is_active ? styles.badgeActive : styles.badgeInactive}>
                          {w.is_active ? "Activo" : "Inactivo"}
                        </span>
                      )}
                    </td>
                    <td style={{...styles.td, textAlign: "right"}}>
                      <div style={styles.actionButtons}>
                        {!isEditing ? (
                          <>
                            <button 
                              onClick={() => startEdit(w)} 
                              disabled={update.isPending}
                              style={styles.btnEdit}
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`¿Eliminar a ${w.full_name}?`)) remove.mutate(w.id);
                              }}
                              disabled={remove.isPending}
                              style={styles.btnDelete}
                            >
                              {remove.isPending ? "..." : "Eliminar"}
                            </button>
                          </>
                        ) : (
                          <>
                            <button 
                              onClick={() => update.mutate()} 
                              disabled={disabledSave}
                              style={styles.btnSave}
                            >
                              {update.isPending ? "..." : "Guardar"}
                            </button>
                            <button 
                              onClick={cancelEdit} 
                              disabled={update.isPending}
                              style={styles.btnCancel}
                            >
                              Cancelar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!isLoading && !list.length && (
                <tr>
                  <td colSpan={5} style={styles.emptyState}>
                    No hay registros
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div style={styles.pagination}>
          <button 
            onClick={() => setPage((p) => Math.max(1, p - 1))} 
            disabled={!hasPrev || isFetching}
            style={styles.btnPagination}
          >
            ← Anterior
          </button>
          <span style={styles.pageInfo}>Página {page}</span>
          <button 
            onClick={() => setPage((p) => p + 1)} 
            disabled={!hasNext || isFetching}
            style={styles.btnPagination}
          >
            Siguiente →
          </button>
        </div>
      </div>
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
  error: {
    background: "#fee",
    color: "#c33",
    padding: "16px 20px",
    borderRadius: "12px",
    fontSize: "15px",
    fontWeight: "500" as const
  },
  header: {
    marginBottom: "32px"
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
  searchWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    flexWrap: "wrap" as const
  },
  searchInput: {
    flex: "1",
    minWidth: "280px",
    padding: "10px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    fontSize: "14px",
    outline: "none",
    transition: "all 0.2s",
    fontFamily: "inherit"
  },
  searchCounter: {
    fontSize: "14px",
    color: "#6b7280",
    fontWeight: "500" as const
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "16px",
    marginBottom: "20px"
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "6px"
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
  inputInline: {
    padding: "6px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: "14px",
    outline: "none",
    width: "100%",
    fontFamily: "inherit"
  },
  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    cursor: "pointer",
    color: "#374151",
    marginTop: "6px"
  },
  checkbox: {
    width: "18px",
    height: "18px",
    cursor: "pointer"
  },
  formActions: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
    flexWrap: "wrap" as const
  },
  btnPrimary: {
    padding: "12px 24px",
    background: "#2b7de9",
    color: "#ffffff",
    border: "none",
    borderRadius: "10px",
    fontSize: "15px",
    fontWeight: "600" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  btnSecondary: {
    padding: "10px 20px",
    background: "#6b7280",
    color: "#ffffff",
    border: "none",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: "600" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  btnEdit: {
    padding: "6px 14px",
    background: "#2b7de9",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  btnDelete: {
    padding: "6px 14px",
    background: "#dc2626",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  btnSave: {
    padding: "6px 14px",
    background: "#10b981",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  btnCancel: {
    padding: "6px 14px",
    background: "#6b7280",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  btnPagination: {
    padding: "8px 16px",
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: "500" as const,
    cursor: "pointer",
    transition: "all 0.2s"
  },
  errorText: {
    color: "#dc2626",
    fontSize: "14px",
    fontWeight: "500" as const
  },
  successText: {
    color: "#10b981",
    fontSize: "14px",
    fontWeight: "500" as const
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
  nameCell: {
    fontWeight: "500" as const,
    color: "#1f2937"
  },
  badgeActive: {
    padding: "4px 12px",
    borderRadius: "12px",
    fontSize: "12px",
    fontWeight: "500" as const,
    background: "#d1fae5",
    color: "#065f46",
    display: "inline-block"
  },
  badgeInactive: {
    padding: "4px 12px",
    borderRadius: "12px",
    fontSize: "12px",
    fontWeight: "500" as const,
    background: "#fee2e2",
    color: "#991b1b",
    display: "inline-block"
  },
  actionButtons: {
    display: "flex",
    gap: "8px",
    justifyContent: "flex-end",
    flexWrap: "wrap" as const
  },
  loadingCell: {
    textAlign: "center" as const,
    padding: "32px",
    color: "#6b7280",
    fontSize: "15px"
  },
  emptyState: {
    textAlign: "center" as const,
    padding: "32px",
    color: "#9ca3af",
    fontSize: "15px"
  },
  pagination: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginTop: "20px",
    paddingTop: "20px",
    borderTop: "1px solid #f3f4f6"
  },
  pageInfo: {
    fontSize: "14px",
    color: "#6b7280",
    fontWeight: "500" as const,
    marginLeft: "auto"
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
    tr:hover {
      background: #f9fafb !important;
    }
  `;
  document.head.appendChild(styleSheet);
}