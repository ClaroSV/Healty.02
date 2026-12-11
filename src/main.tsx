import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './index.css'
import { Layout } from './components/Layout'
import { ProfileProvider } from './lib/profile-context'
import { HomePage } from './pages/Home'
import { HealthPage } from './pages/Health'
import { MedicationsPage } from './pages/Medications'
import { VaccinesPage } from './pages/Vaccines'
import { AppointmentsPage } from './pages/Appointments'
import { DocumentsPage } from './pages/Documents'
import { RecordPage } from './pages/Record'
import { EmergencyPage } from './pages/Emergency'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProfileProvider>
      <BrowserRouter>
        <Routes>
          {/* Pública (etiqueta NFC): sin barra ni navegación de la app. */}
          <Route path="emergencia/:id" element={<EmergencyPage />} />
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="perfil" element={<HealthPage />} />
            <Route path="medicamentos" element={<MedicationsPage />} />
            <Route path="vacunas" element={<VaccinesPage />} />
            <Route path="citas" element={<AppointmentsPage />} />
            <Route path="recetas" element={<DocumentsPage />} />
            <Route path="ficha" element={<RecordPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ProfileProvider>
  </StrictMode>,
)
