import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { AuthProvider } from './AuthContext.jsx'
import App from './App.jsx'

// BrowserRouter outside AuthProvider, so the auth code could use the router.
// AuthContext.jsx is imported BEFORE App renders: loading it already gives
// the stored token to the request helper.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
