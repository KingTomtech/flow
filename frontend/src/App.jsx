import { Routes, Route, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import SearchPage from './pages/Search'
import DetailsPage from './pages/Details'
import WatchlistPage from './pages/WatchlistPage'
import './App.css'

export default function App() {
  const location = useLocation()

  return (
    <div className="appShell">
      <a href="#main-content" className="skipLink">Skip to content</a>
      <Navbar />
      <main id="main-content" className="appMain" key={location.pathname}>
        <Routes location={location}>
          <Route path="/"                    element={<Home />} />
          <Route path="/search"              element={<SearchPage />} />
          <Route path="/details/:subjectId"  element={<DetailsPage />} />
          <Route path="/watchlist"           element={<WatchlistPage />} />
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
