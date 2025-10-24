import { useEffect, useRef, useState } from "react";

type Message = {
  username: string;
  message: string;
  timestamp?: string;
};

export default function Chat() {
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [txt, setTxt] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll al último mensaje
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [msgs]);

  useEffect(() => {
    const ws = new WebSocket(`${import.meta.env.VITE_WS_URL}/chat/`);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      console.log("Conectado al chat");
    };

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      setMsgs((m) => [
        ...m,
        {
          username: data.username ?? "sistema",
          message: data.message,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    };

    ws.onerror = () => {
      setIsConnected(false);
      console.error("Error en la conexión");
    };

    ws.onclose = () => {
      setIsConnected(false);
      console.log("Desconectado del chat");
    };

    return () => ws.close();
  }, []);

  const sendMessage = () => {
    if (!txt.trim() || !wsRef.current) return;
    
    wsRef.current.send(JSON.stringify({ message: txt }));
    setTxt("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.chatWrapper}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Chatea con Ashly</h1>
            <div style={styles.status}>
              <span style={{
                ...styles.statusDot,
                background: isConnected ? "#10b981" : "#ef4444"
              }} />
              <span style={styles.statusText}>
                {isConnected ? "Conectado" : "Desconectado"}
              </span>
            </div>
          </div>
          <div style={styles.participants}>
            👥 {msgs.length > 0 ? `${new Set(msgs.map(m => m.username)).size} participantes` : "Sin mensajes"}
          </div>
        </div>

        {/* Messages Area */}
        <div style={styles.messagesContainer}>
          {msgs.length === 0 ? (
            <div style={styles.emptyState}>
              <span style={styles.emptyIcon}>💬</span>
              <p style={styles.emptyText}>No hay mensajes aún</p>
              <p style={styles.emptySubtext}>Envía el primer mensaje para comenzar</p>
            </div>
          ) : (
            <div style={styles.messagesList}>
              {msgs.map((m, i) => (
                <MessageBubble 
                  key={i} 
                  username={m.username} 
                  message={m.message}
                  timestamp={m.timestamp}
                  isSystem={m.username === "sistema"}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div style={styles.inputContainer}>
          <input
            style={styles.input}
            value={txt}
            onChange={(e) => setTxt(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Escribe un mensaje..."
            disabled={!isConnected}
          />
          <button
            style={{
              ...styles.sendButton,
              opacity: !txt.trim() || !isConnected ? 0.5 : 1,
              cursor: !txt.trim() || !isConnected ? "not-allowed" : "pointer"
            }}
            onClick={sendMessage}
            disabled={!txt.trim() || !isConnected}
          >
            <span style={styles.sendIcon}>📤</span>
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ====== Message Bubble Component ====== */
function MessageBubble({ 
  username, 
  message, 
  timestamp,
  isSystem 
}: { 
  username: string; 
  message: string;
  timestamp?: string;
  isSystem: boolean;
}) {
  if (isSystem) {
    return (
      <div style={styles.systemMessage}>
        <span style={styles.systemIcon}>ℹ️</span>
        {message}
      </div>
    );
  }

  // Generar color consistente por usuario
  const getUserColor = (name: string) => {
    const colors = ["#2b7de9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
    const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[hash % colors.length];
  };

  const userColor = getUserColor(username);

  return (
    <div style={styles.messageBubble}>
      <div style={{...styles.avatar, background: userColor}}>
        {username.charAt(0).toUpperCase()}
      </div>
      <div style={styles.messageContent}>
        <div style={styles.messageHeader}>
          <span style={{...styles.username, color: userColor}}>{username}</span>
          {timestamp && <span style={styles.timestamp}>{timestamp}</span>}
        </div>
        <div style={styles.messageText}>{message}</div>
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
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    display: "flex",
    justifyContent: "center"
  },
  chatWrapper: {
    width: "100%",
    maxWidth: "900px",
    background: "#ffffff",
    borderRadius: "16px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
    border: "1px solid #e5e7eb",
    display: "flex",
    flexDirection: "column" as const,
    height: "calc(100vh - 48px)",
    overflow: "hidden"
  },
  header: {
    padding: "20px 24px",
    borderBottom: "1px solid #e5e7eb",
    background: "#ffffff",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: "12px"
  },
  title: {
    fontSize: "24px",
    fontWeight: "700" as const,
    color: "#1f2937",
    margin: "0 0 8px 0"
  },
  status: {
    display: "flex",
    alignItems: "center",
    gap: "8px"
  },
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    animation: "pulse 2s infinite"
  },
  statusText: {
    fontSize: "13px",
    color: "#6b7280",
    fontWeight: "500" as const
  },
  participants: {
    fontSize: "14px",
    color: "#6b7280",
    padding: "6px 12px",
    background: "#f9fafb",
    borderRadius: "8px"
  },
  messagesContainer: {
    flex: 1,
    overflowY: "auto" as const,
    background: "#f9fafb",
    padding: "20px"
  },
  emptyState: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    color: "#9ca3af"
  },
  emptyIcon: {
    fontSize: "64px",
    marginBottom: "16px",
    opacity: 0.5
  },
  emptyText: {
    fontSize: "18px",
    fontWeight: "600" as const,
    color: "#6b7280",
    margin: "0 0 8px 0"
  },
  emptySubtext: {
    fontSize: "14px",
    color: "#9ca3af",
    margin: 0
  },
  messagesList: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "16px"
  },
  messageBubble: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    animation: "slideIn 0.3s ease-out"
  },
  avatar: {
    width: "40px",
    height: "40px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#ffffff",
    fontWeight: "700" as const,
    fontSize: "16px",
    flexShrink: 0
  },
  messageContent: {
    flex: 1,
    background: "#ffffff",
    borderRadius: "12px",
    padding: "12px 16px",
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
    border: "1px solid #e5e7eb"
  },
  messageHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "6px",
    gap: "8px"
  },
  username: {
    fontSize: "14px",
    fontWeight: "600" as const
  },
  timestamp: {
    fontSize: "12px",
    color: "#9ca3af"
  },
  messageText: {
    fontSize: "14px",
    color: "#374151",
    lineHeight: "1.5",
    wordWrap: "break-word" as const
  },
  systemMessage: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 16px",
    background: "#e8f4ff",
    color: "#2b7de9",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500" as const,
    textAlign: "center" as const,
    justifyContent: "center",
    margin: "8px auto",
    maxWidth: "fit-content"
  },
  systemIcon: {
    fontSize: "16px"
  },
  inputContainer: {
    padding: "20px 24px",
    borderTop: "1px solid #e5e7eb",
    background: "#ffffff",
    display: "flex",
    gap: "12px"
  },
  input: {
    flex: 1,
    padding: "12px 16px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    fontSize: "14px",
    outline: "none",
    transition: "all 0.2s",
    fontFamily: "inherit"
  },
  sendButton: {
    padding: "12px 24px",
    background: "#2b7de9",
    color: "#ffffff",
    border: "none",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: "600" as const,
    cursor: "pointer",
    transition: "all 0.2s",
    display: "flex",
    alignItems: "center",
    gap: "8px"
  },
  sendIcon: {
    fontSize: "16px"
  }
};

// Agregar animaciones y efectos
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.textContent = `
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
    
    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    
    input:focus {
      border-color: #2b7de9 !important;
      box-shadow: 0 0 0 3px rgba(43, 125, 233, 0.1) !important;
    }
    
    button:not(:disabled):hover {
      background: #1e6dd4 !important;
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(43, 125, 233, 0.3) !important;
    }
    
    button:active {
      transform: translateY(0);
    }

    /* Scrollbar personalizado */
    div::-webkit-scrollbar {
      width: 8px;
    }
    
    div::-webkit-scrollbar-track {
      background: #f1f5f9;
      border-radius: 10px;
    }
    
    div::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 10px;
    }
    
    div::-webkit-scrollbar-thumb:hover {
      background: #94a3b8;
    }
  `;
  document.head.appendChild(styleSheet);
}