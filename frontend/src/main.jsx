import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import { AuthProvider } from './context/AuthContext.jsx'   // ← ADD

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>                                          {/* ← ADD */}
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AuthProvider>                                         {/* ← ADD */}
  </StrictMode>
)