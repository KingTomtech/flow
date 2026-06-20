import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import SearchPage from './pages/Search'
import DetailsPage from './pages/Details'
import './App.css'

export default function App() {
  return (
    <div className="appShell">
      <Navbar />
      <main className="appMain">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/details/:subjectId" element={<DetailsPage />} />
        </Routes>
      </main>
      <footer className="appFooter">
        <div className="appFooterInner">
          <span>MovieBox Explorer</span>
          <span className="appFooterDot">·</span>
          <span>powered by moviebox-api v1·v2·v3</span>
        </div>
      </footer>
    </div>
  )
}
