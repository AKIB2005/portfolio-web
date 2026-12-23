import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FEATURED } from './data'
import { SOCIALS, copyDiscord, DISCORD_USERNAME } from './SocialLinks'

const groups = ['Navigation', 'Projects', 'Socials', 'Actions']
const commands = [
  ...[['Home', '#home'], ['Work', '#work'], ['Profile', '#profile'], ['About', '#about'], ['Education', '#education'], ['Achievements', '#achievements'], ['Skills', '#skills'], ['Contact', '#contact'], ['Resume', '#resume']].map(([label, href]) => ({ label, href, group: 'Navigation' })),
  ...FEATURED.map(project => ({ label: project.title, description: project.status, href: `#project-${project.title.toLowerCase()}`, group: 'Projects' })),
  ...SOCIALS.filter(social => !social.action).map(social => ({ ...social, group: 'Socials' })),
  { label: 'Copy Discord username', group: 'Actions', action: 'copy-discord', Icon: SOCIALS.find(social => social.label === 'Discord').Icon, keywords: 'Discord akib2885' },
].map(command => ({
  ...command,
  searchText: `${command.label} ${command.group} ${command.keywords || ''} ${command.description || ''}`.toLowerCase(),
}))

const glyphs = {
  search: <><circle cx="7" cy="7" r="4.5" /><path d="m10.25 10.25 3 3" /></>,
  close: <path d="m4 4 8 8m0-8-8 8" />,
  Navigation: <><circle cx="8" cy="8" r="6" /><path d="m10.5 5.5-1.5 3.5-3.5 1.5L7 7z" /></>,
  Projects: <path d="m8 2 5.5 3v6L8 14l-5.5-3V5L8 2Zm0 6 5.5-3M8 8 2.5 5M8 8v6" />,
  external: <path d="M5 11 11 5M5 5h6v6" />,
  select: <path d="M13 5v4H3m3-3L3 9l3 3" />,
}

function Glyph({ name }) {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[name]}</svg>
}

export default function CommandPalette() {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [closing, setClosing] = useState(false)
  const [notice, setNotice] = useState('')
  const input = useRef(null)
  const dialog = useRef(null)
  const trigger = useRef(null)
  const closeButton = useRef(null)
  const list = useRef(null)
  const previous = useRef(null)
  const unlockScroll = useRef(null)
  const afterClose = useRef(null)
  const closingRef = useRef(false)
  const search = query.trim().toLowerCase()
  const results = commands.filter(command => command.searchText.includes(search))
  const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'

  const show = useCallback(event => {
    const modal = dialog.current
    if (modal.open) return
    previous.current = event?.currentTarget === trigger.current ? trigger.current : document.activeElement
    setQuery('')
    setActive(0)
    setNotice('')

    const root = document.documentElement
    const overflow = root.style.overflow
    const gutter = root.style.scrollbarGutter
    const viewport = window.visualViewport
    const fitViewport = () => modal.style.setProperty('--command-viewport', `${viewport.height}px`)
    if (viewport) {
      fitViewport()
      viewport.addEventListener('resize', fitViewport)
    }
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable'
    root.style.overflow = 'hidden'
    unlockScroll.current = () => {
      viewport?.removeEventListener('resize', fitViewport)
      modal.style.removeProperty('--command-viewport')
      root.style.overflow = overflow
      root.style.scrollbarGutter = gutter
    }

    modal.showModal()
    list.current.scrollTop = 0
    input.current.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    function onShortcut(event) {
      if (!event.defaultPrevented && !event.altKey && !event.shiftKey &&
          (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        const editing = event.target instanceof Element &&
          (event.target.isContentEditable || event.target.closest('input, textarea, select'))
        if (!dialog.current.open && editing) return
        event.preventDefault()
        if (!event.repeat) show()
      }
    }

    window.addEventListener('keydown', onShortcut)
    return () => {
      window.removeEventListener('keydown', onShortcut)
      unlockScroll.current?.()
    }
  }, [show])

  function close(callback) {
    if (closingRef.current || !dialog.current.open) return
    closingRef.current = true
    afterClose.current = callback
    setClosing(true)
  }

  useLayoutEffect(() => {
    if (!closing) return
    const modal = dialog.current
    let cancelled = false
    function finish() {
      if (cancelled) return
      unlockScroll.current?.()
      unlockScroll.current = null
      modal.close()
      const opener = previous.current
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true })
      else trigger.current.focus({ preventScroll: true })
      closingRef.current = false
      setClosing(false)
      afterClose.current?.()
      afterClose.current = null
    }

    const exit = modal.getAnimations().find(animation => animation.animationName === 'command-out')
    if (exit) exit.finished.then(finish, finish)
    else finish()
    return () => { cancelled = true }
  }, [closing])

  useLayoutEffect(() => {
    if (!dialog.current.open) return
    const option = list.current.querySelector('[aria-selected="true"]')
    if (!option) return
    const box = list.current.getBoundingClientRect()
    const row = option.getBoundingClientRect()
    if (row.bottom > box.bottom) list.current.scrollTop += row.bottom - box.bottom
    else if (row.top < box.top) list.current.scrollTop -= box.top - row.top
  }, [active, query])

  function run(command) {
    if (!command || closingRef.current) return
    if (command.action === 'copy-discord') {
      const copy = copyDiscord()
      close(() => copy.then(copied => setNotice(copied ? `Copied Discord username: ${DISCORD_USERNAME}` : `Could not copy. Discord username: ${DISCORD_USERNAME}`)))
    } else if (command.external) {
      close()
      window.open(command.href, '_blank', 'noopener,noreferrer')
    } else if (command.href.startsWith('mailto:')) {
      close()
      window.location.href = command.href
    } else {
      close(() => {
        if (window.location.hash === command.href) window.dispatchEvent(new HashChangeEvent('hashchange'))
        else window.location.hash = command.href
        requestAnimationFrame(() => document.getElementById(command.href.slice(1))?.scrollIntoView())
      })
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'Tab') {
      if (event.shiftKey && event.target === closeButton.current) {
        event.preventDefault()
        input.current.focus()
      } else if (!event.shiftKey && event.target === input.current) {
        event.preventDefault()
        closeButton.current.focus()
      }
      return
    }
    if (event.target !== input.current || event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length && !closingRef.current) {
        const step = event.key === 'ArrowDown' ? 1 : -1
        setActive(index => (index + step + results.length) % results.length)
      }
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(results[active])
    }
  }

  return <>
    <button ref={trigger} className="command-trigger" type="button" onClick={show} aria-label="Open command palette" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">Search <kbd>{shortcutLabel}</kbd></button>
    <span className="sr-only" role="status">{notice}</span>
    <dialog
      className={`command-dialog${closing ? ' is-closing' : ''}`}
      aria-labelledby="command-title"
      ref={dialog}
      onKeyDown={onKeyDown}
      onCancel={event => { event.preventDefault(); close() }}
      onClick={event => { if (event.target === event.currentTarget) close() }}
    >
      <div className="command-surface">
        <header className="command-header">
          <h2 id="command-title">Command Center</h2>
          <button ref={closeButton} type="button" onClick={() => close()} aria-label="Close command palette"><Glyph name="close" /></button>
        </header>
        <div className="command-search-wrap">
          <Glyph name="search" />
          <input
            ref={input}
            id="command-search"
            aria-label="Search commands"
            value={query}
            onChange={event => { list.current.scrollTop = 0; setQuery(event.target.value); setActive(0) }}
            placeholder="Search pages, projects, socials…"
            autoComplete="off"
            enterKeyHint="go"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={results.length > 0}
            aria-controls="command-results"
            aria-activedescendant={results.length ? `command-${active}` : undefined}
          />
        </div>
        <div className="command-scroll" ref={list}>
          <div id="command-results" role="listbox" aria-label="Commands" hidden={!results.length}>
            {groups.map(group => {
              const entries = results.map((command, index) => ({ command, index })).filter(({ command }) => command.group === group)
              if (!entries.length) return null
              return <div key={group} className="command-group" role="group" aria-label={group}>
                <p aria-hidden="true">{group}</p>
                {entries.map(({ command, index }) => {
                  const { Icon } = command
                  return <div id={`command-${index}`} key={command.label} role="option" aria-selected={index === active} className="command-option" onMouseDown={event => event.preventDefault()} onClick={() => run(command)}>
                    <span className="command-icon" aria-hidden="true">{Icon ? <Icon /> : <Glyph name={group} />}</span>
                    <span className="command-option-copy">
                      <span>{command.label}</span>
                      {command.description && <small>{command.description}</small>}
                    </span>
                    {command.external || index === active ? <span className="command-row-hint"><Glyph name={command.external ? 'external' : 'select'} /></span> : null}
                  </div>
                })}
              </div>
            })}
          </div>
          <div role="status" className={results.length ? 'sr-only' : 'command-empty'}>
            {!results.length && <><strong>No matching commands</strong><span>Try a page, project, or social link.</span></>}
          </div>
        </div>
        <footer className="command-footer">
          <span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span>
          <span><kbd>Enter</kbd> Select</span>
          <span><kbd>Esc</kbd> Close</span>
        </footer>
      </div>
    </dialog>
  </>
}
