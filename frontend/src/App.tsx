import type React from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/Auth/ProtectedRoute'
import GuestOnlyRoute from './components/Auth/GuestOnlyRoute'
import AuthBootstrap from './components/Auth/AuthBootstrap'
import Layout from './components/Layout/Layout'
import Analytics from './pages/Analytics'
import CommandDetail from './pages/CommandDetail'
import Commands from './pages/Commands'
import Exercises from './pages/Exercises'
import Flashcards from './pages/Flashcards'
import FlashcardsProgress from './pages/FlashcardsProgress'
import Learning from './pages/Learning'
import Reviews from './pages/Reviews'
import Auth from './pages/Auth'
import OAuthCallback from './pages/OAuthCallback'
import Privacy from './pages/Privacy'
import Profile from './pages/Profile'
import Terminal from './pages/Terminal'
import Lab from './pages/Lab'
import Chaos from './pages/Chaos'
import PathDetail from './pages/PathDetail'
import ProductionDay from './pages/ProductionDay'
import Landing from './pages/Landing'
import AfterRegister from './pages/AfterRegister'
import ManPage from './pages/ManPage'
import Daily from './pages/Daily'
import BlueTeam from './pages/BlueTeam'
import ScenarioGenerator from './pages/ScenarioGenerator'
import ScenarioGeneratorMain from './pages/ScenarioGeneratorMain'
import Investigations from './pages/Investigations'
import Multiplayer from './pages/Multiplayer'
import MultiplayerRoom from './pages/MultiplayerRoom'
import Guilds from './pages/Guilds'
import GuildChat from './pages/GuildChat'
import Findings from './pages/Findings'

function AppRoutes(): React.ReactElement {
  return (
    <>
      <Routes>
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<Auth />} />
          <Route path="/register" element={<Auth />} />
        </Route>
        <Route path="/oauth/callback" element={<OAuthCallback />} />
        <Route path="/privacy" element={<Privacy />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
	    <Route path="/findings" element={<Findings />} />
            <Route path="/dashboard" element={<Navigate to="/learning" replace />} />
            <Route path="/after-register" element={<AfterRegister />} />
            <Route path="/learning" element={<Learning />} />
            <Route path="/flashcards" element={<Navigate to="/flashcards/review" replace />} />
            <Route path="/flashcards/review" element={<Flashcards />} />
            <Route path="/flashcards/progress" element={<FlashcardsProgress />} />
            <Route path="/exercises" element={<Exercises />} />
            <Route path="/exercises/:id" element={<Exercises />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/commands" element={<Commands />} />
            <Route path="/reviews" element={<Reviews />} />
            <Route path="/terminal" element={<Terminal />} />
            <Route path="/lab" element={<Lab />} />
            <Route path="/chaos" element={<Chaos />} />
            <Route path="/paths/:slug" element={<PathDetail />} />
            <Route path="/production-day" element={<ProductionDay />} />
            <Route path="/daily" element={<Daily />} />
            <Route path="/blue-team" element={<BlueTeam />} />
            <Route path="/incidents" element={<Investigations />} />
            <Route path="/multiplayer" element={<Multiplayer />} />
            <Route path="/multiplayer/:roomId" element={<MultiplayerRoom />} />
            <Route path="/guilds" element={<Guilds />} />
            <Route path="/guilds/:guildId" element={<GuildChat />} />
            <Route path="/scenario-generator" element={<ScenarioGeneratorMain />} />
            <Route path="/generator" element={<Navigate to="/scenario-generator" replace />} />
            <Route path="/man" element={<ManPage />} />
            <Route path="/man/:command" element={<ManPage />} />
            <Route path="/commands/:id" element={<CommandDetail />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Route>

        <Route path="/" element={<Landing />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default function App(): React.ReactElement {
  const isGitHubPages =
    typeof window !== 'undefined' &&
    (window.location.hostname.endsWith('github.io') || window.location.pathname.startsWith('/SF_SCAN/'))

  const Router = isGitHubPages ? HashRouter : BrowserRouter

  return (
    <Router>
      <AuthBootstrap>
        <AppRoutes />
      </AuthBootstrap>
    </Router>
  )
}
