import { useState, useRef, useEffect } from 'react'
import { useAuth } from './context/AuthContext.jsx'
import Login from './components/Login.jsx'
import Sidebar from './components/Sidebar.jsx'
import Dashboard from './components/Dashboard.jsx'
import ModelViewer from './components/ModelViewer.jsx'
import { useApiClient } from './lib/api/use-api-client'
import { createCommit, listCommits } from './lib/api/endpoints'
import { describeError, isAbortError } from './lib/api/errors'

export default function App() {
  const { user, token, logout } = useAuth()
  const api = useApiClient(token)
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [selectedProject, setSelectedProject] = useState(null)
  const [committing, setCommitting] = useState(false)
  const [commitMsg, setCommitMsg] = useState('')
  const [commitError, setCommitError] = useState(null)
  const [historyKey, setHistoryKey] = useState(0)
  const [commits, setCommits] = useState([])
  const [view, setView] = useState('dashboard') // 'dashboard' | 'viewer'
  const [viewerFile, setViewerFile] = useState(null)
  const [viewerCommitId, setViewerCommitId] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!selectedProject) return setCommits([])
    const controller = new AbortController()
    listCommits(api, selectedProject.id, controller.signal)
      .then(setCommits)
      .catch((err) => { if (!isAbortError(err)) setCommits([]) })
    return () => controller.abort()
  }, [api, selectedProject, historyKey])

  const handleFile = (f) => {
    if (f?.name.toLowerCase().endsWith('.stl')) {
      setFile(f)
      setCommitError(null)
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const pushCommit = async () => {
    if (!file || !selectedProject) return
    setCommitting(true)
    setCommitError(null)
    try {
      await createCommit(api, {
        projectId: selectedProject.id,
        file,
        fileName: file.name,
        message: commitMsg.trim() || file.name,
      })
      setFile(null)
      setCommitMsg('')
      setSelectedProject((p) => p ? { ...p, commit_count: (p.commit_count || 0) + 1 } : p)
      setHistoryKey((k) => k + 1)
    } catch (err) {
      setCommitError(describeError(err, 'Commit failed'))
    } finally {
      setCommitting(false)
    }
  }

  const selectProject = (p) => {
    setSelectedProject(p)
    setFile(null)
    setView('dashboard')
  }

  const openViewer = (f, commitId = null) => {
    setViewerFile(f)
    setViewerCommitId(commitId)
    setView('viewer')
  }

  if (user === undefined) return null
  if (user === null) return <Login />

  return (
    <div className="app">
      <Sidebar
        token={token}
        api={api}
        user={user}
        logout={logout}
        selectedProject={selectedProject}
        onSelect={selectProject}
      />

      <div className="app-main">
        {!selectedProject && <div className="project-empty" style={{ padding: 24 }}>Select or create a project to get started</div>}

        {selectedProject && view === 'dashboard' && (
          <Dashboard
            token={token}
            api={api}
            project={selectedProject}
            commits={commits}
            file={file}
            dragging={dragging}
            onDrop={onDrop}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onUploadClick={() => inputRef.current.click()}
            commitMsg={commitMsg}
            setCommitMsg={setCommitMsg}
            pushCommit={pushCommit}
            committing={committing}
            commitError={commitError}
            onOpenViewer={openViewer}
          />
        )}

        {selectedProject && view === 'viewer' && (
          <ModelViewer
            key={viewerCommitId || 'local'}
            file={viewerFile}
            commits={commits}
            token={token}
            api={api}
            initialCommitId={viewerCommitId}
            onBack={() => setView('dashboard')}
          />
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".stl"
          style={{ display: 'none' }}
          onChange={(e) => handleFile(e.target.files[0])}
        />
      </div>
    </div>
  )
}
