// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Dashboard from "./pages/Dashboard";
import Chat from "./pages/Chat";
import Login from "./pages/Login";
import NavBar from "./components/NavBar";
import Workers from "./pages/Workers";
import Payroll from "./pages/Payroll";
import NewSale from "./pages/NewSale";

const qc = new QueryClient();

function PrivateRoute({ children }) {
  const token = localStorage.getItem("token");
  return token ? children : <Navigate to="/login" replace />;
}

function AuthedLayout({ children }) {
  return (
    <>
      <NavBar />
      {children}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <AuthedLayout>
                  <Dashboard />
                </AuthedLayout>
              </PrivateRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <PrivateRoute>
                <AuthedLayout>
                  <Chat />
                </AuthedLayout>
              </PrivateRoute>
            }
          />
                    
          <Route
            path="/workers"
            element={
              <PrivateRoute>
                <AuthedLayout>
                  <Workers />
                </AuthedLayout>
              </PrivateRoute>
            }
          />
          <Route
            path="/payroll"
            element={
              <PrivateRoute>
                <AuthedLayout>
                  <Payroll />
                </AuthedLayout>
              </PrivateRoute>
            }
          />

          <Route
            path="/commerce/sales"
            element={
              <PrivateRoute>
                <AuthedLayout>
                  <NewSale />
                </AuthedLayout>
              </PrivateRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}



