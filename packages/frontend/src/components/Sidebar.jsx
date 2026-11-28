import { useState, useEffect } from 'react'
import { connectGitHub as linkGitHub, createProject as postProject, listProjects } from '../lib/api/endpoints'
import { describeError, isAbortError } from '../lib/api/errors'
import './Sidebar.css'

const NAV_ITEMS = [
  { key: 'projects', label: 'Projects', icon: '▦', active: true },
  { key: 'branches', label: 'Branches', icon: '⑂' },
  { key: 'commits', label: 'Commits', icon: '◎' },
  { key: 'prs', label: 'Pull Requests', icon: '⇄' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
]

export default function Sidebar({ api, user, logout, selectedProject, onSelect }) {
  const [projects, setProjects] = useState([])
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [connectingId, setConnectingId] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    listProjects(api, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return
        setProjects(list)
        setError(null)
      })
      .catch((err) => {
        if (!isAbortError(err)) setError(describeError(err, 'Could not load projects'))
      })
    return () => controller.abort()
  }, [api])

  const createProject = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    setError(null)
    try {
      const p = await postProject(api, { name: newName.trim() })
      setProjects((prev) => [{ ...p, commit_count: 0 }, ...prev])
      setNewName('')
      setCreating(false)
      onSelect(p)
    } catch (err) {
      setError(describeError(err, 'Could not create project'))
    }
  }

  const connectGitHub = async (project, e) => {
    e.stopPropagation()
    setConnectingId(project.id)
    setError(null)
    try {
      const data = await linkGitHub(api, project.id, { isPrivate: false })
      setProjects((prev) => prev.map((p) =>
        p.id === project.id
          ? { ...p, github_repo_owner: data.github_repo_owner, github_repo_name: data.github_repo_name }
          : p
      ))
      if (selectedProject?.id === project.id) {
        onSelect({ ...project, ...data })
      }
    } catch (err) {
      setError(describeError(err, 'GitHub connection failed'))
    } finally {
      setConnectingId(null)
    }
  }

  return (
    <aside className="nav-rail">
      <div className="nav-logo"><span className="logo-mark" />Tessera</div>

      <div className="workspace-pill">
        <span>@{user.githubUsername}</span>
      </div>

      <nav className="nav-list">
        {NAV_ITEMS.map((item) => (
          <div key={item.key} className={`nav-item${item.active ? ' active' : ''}`}>
            <span className="nav-item-icon">{item.icon}</span>
            {item.label}
          </div>
        ))}
      </nav>

      <div className="sidebar-header">
        <span>Projects</span>
        <button className="sidebar-new-btn" onClick={() => { setCreating(true); setError(null) }}>+</button>
      </div>

      {creating && (
        <form className="new-project-form" onSubmit={createProject}>
          <input
            className="new-project-input"
            autoFocus
            placeholder="project name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <div className="new-project-actions">
            <button type="submit" className="sidebar-action-btn">CREATE</button>
            <button type="button" className="sidebar-action-btn muted" onClick={() => { setCreating(false); setNewName('') }}>CANCEL</button>
          </div>
        </form>
      )}

      {error && <div className="sidebar-error">{error}</div>}

      <ul className="project-list">
        {projects.map((p) => (
          <li
            key={p.id}
            className={`project-item${selectedProject?.id === p.id ? ' active' : ''}`}
            onClick={() => onSelect(p)}
          >
            <div className="project-name">{p.name}</div>
            <div className="project-meta">
              <span>{p.commit_count} {p.commit_count === 1 ? 'commit' : 'commits'}</span>
              {p.github_repo_name ? (
                <a
                  className="gh-link"
                  href={`https://github.com/${p.github_repo_owner}/${p.github_repo_name}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                >
                  ↗ github
                </a>
              ) : (
                <button
                  className="gh-connect-btn"
                  disabled={connectingId === p.id}
                  onClick={(e) => connectGitHub(p, e)}
                >
                  {connectingId === p.id ? '...' : '+ github'}
                </button>
              )}
            </div>
          </li>
        ))}
        {projects.length === 0 && !creating && (
          <li className="project-empty">no projects yet</li>
        )}
      </ul>

      <div className="user-footer">
        <span className="commit-avatar">{user.githubUsername?.[0]?.toUpperCase()}</span>
        <span>{user.githubUsername}</span>
        <button className="logout-link" onClick={logout}>Log out</button>
      </div>
    </aside>
  )
}
