import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css' // Memuat konfigurasi Tailwind CSS dan font global
import App from './App.jsx'

// Titik masuk utama (entry point) untuk me-render aplikasi React ke elemen #root
createRoot(document.getElementById('root')).render(
  // StrictMode membantu mendeteksi potensi masalah saat mode pengembangan
  <StrictMode>
    <App />
  </StrictMode>,
)