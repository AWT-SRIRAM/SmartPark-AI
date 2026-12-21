import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Setup from './pages/Setup'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes><Route path="/" element={<Setup />} /></Routes>
  </BrowserRouter>
)
