/**
 * Client half of the sticky notes bundle.
 *
 * Registers one left sidebar icon (sidebar.panellist) and a matching central
 * panel (main, keyed by PANEL_ID). Notes are plain records kept in
 * localStorage; rendering uses React elements only, so note text is never
 * interpreted as HTML.
 */
window.__ModuleLoader__.load({
  id: '@oakzhong/dsh-sticky-notes',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback } = React

    const NS = 'dsh-sticky-notes'
    const PANEL_ID = 'sticky-notes'
    const STYLE_ID = 'dsh-sticky-notes/css'

    // Colors are artwork for the notes themselves; text always uses host tokens.
    const COLORS = ['#ffd75e', '#ff9fb2', '#9be7c4', '#9fd0ff', '#ffbf87', '#cbb6ff']

    const zh = {
      title: '便签',
      subtitle: '随手记下想法，自动保存在本机。',
      add: '新建便签',
      addHint: '添加一张便签',
      search: '搜索便签',
      empty: '还没有便签。点「新建便签」写下第一条想法吧。',
      noMatches: '没有匹配的便签。',
      titlePlaceholder: '标题',
      placeholder: '写点什么…',
      created: '创建',
      updated: '更新',
      delete: '删除',
      color: '换颜色',
      count: '共 {count} 张',
      saved: '已自动保存', loading: '正在加载便签…',
      clearAll: '清空全部',
      archive: '归档', archived: '已归档', unarchive: '取消归档', archiveConfirm: '确定归档这张便签？',
      noArchived: '归档箱是空的。', archivedCount: '{count} 张已归档', restoreOk: '已恢复到便签列表', archiveOk: '已归档',
      deleteForever: '彻底删除', deleteForeverConfirm: '彻底删除不可恢复，确定？',
      clearConfirm: '确定清空所有便签吗？',
      zoomOut: '缩小', zoomIn: '放大', zoomReset: '重置缩放', zoom: '缩放',
      pin: '置顶', unpin: '取消置顶',
      export: '导出', import: '导入', exportOk: '已导出 {count} 张便签', importOk: '成功导入 {count} 张便签',
      importFail: '导入失败：文件格式不正确', confirmImport: '导入将追加到现有便签，继续？',
      nothingToExport: '没有可导出的便签',
      trash: '废纸篓', trashEmpty: '废纸篓是空的。',
      trashCount: '{count} 张在废纸篓', moveToTrash: '移到废纸篓',
      moveToTrashConfirm: '确定移到废纸篓？', restore: '放回原处', restoreOk: '已放回原处',
      deleteForeverConfirm2: '彻底删除不可恢复，确定？',
      emptyTrash: '清空废纸篓', emptyTrashConfirm: '确定清空废纸篓？将永久删除里面所有便签。', trashDone: '已移到废纸篓',
      confirmDeleteSelected2: '确定将选中的 {count} 张移到废纸篓？',
      confirmRestoreSelected: '确定将选中的 {count} 张放回原处？',
      selectAll: '全选', deselectAll: '取消全选', selected: '已选 {count} 张',
      deleteSelected: '删除所选', archiveSelected: '归档所选', unarchiveSelected: '取消归档所选',
      confirmDeleteSelected: '确定删除选中的 {count} 张便签？',
      confirmArchiveSelected: '确定归档选中的 {count} 张便签？',
      bulkDone: '已处理 {count} 张',
    }
    const en = {
      title: 'Sticky notes',
      subtitle: 'Jot down ideas; saved locally as you type.',
      add: 'New note',
      addHint: 'Add a sticky note',
      search: 'Search notes',
      empty: 'No notes yet. Click "New note" to write your first idea.',
      noMatches: 'No matching notes.',
      titlePlaceholder: 'Title',
      placeholder: 'Write something…',
      created: 'Created',
      updated: 'Updated',
      delete: 'Delete',
      color: 'Change color',
      count: '{count} notes',
      saved: 'Saved automatically', loading: 'Loading notes…',
      clearAll: 'Clear all',
      archive: 'Archive', archived: 'Archived', unarchive: 'Unarchive', archiveConfirm: 'Archive this note?',
      noArchived: 'Archive is empty.', archivedCount: '{count} archived', restoreOk: 'Restored to notes', archiveOk: 'Archived',
      deleteForever: 'Delete forever', deleteForeverConfirm: 'Permanent deletion cannot be undone. Continue?',
      clearConfirm: 'Clear all sticky notes?',
      zoomOut: 'Zoom out', zoomIn: 'Zoom in', zoomReset: 'Reset zoom', zoom: 'Zoom',
      pin: 'Pin', unpin: 'Unpin',
      export: 'Export', import: 'Import', exportOk: 'Exported {count} notes', importOk: 'Imported {count} notes',
      importFail: 'Import failed: invalid file format', confirmImport: 'Import will append to existing notes. Continue?',
      nothingToExport: 'Nothing to export',
      trash: 'Trash', trashEmpty: 'Trash is empty.',
      trashCount: '{count} in trash', moveToTrash: 'Move to trash',
      moveToTrashConfirm: 'Move to trash?', restore: 'Restore', restoreOk: 'Restored to notes',
      deleteForeverConfirm2: 'Permanent deletion cannot be undone. Continue?',
      emptyTrash: 'Empty trash', emptyTrashConfirm: 'Empty trash? All notes inside will be permanently deleted.', trashDone: 'Moved to trash',
      confirmDeleteSelected2: 'Move {count} selected notes to trash?',
      confirmRestoreSelected: 'Restore {count} selected notes?',
      selectAll: 'Select all', deselectAll: 'Deselect all', selected: '{count} selected',
      deleteSelected: 'Delete selected', archiveSelected: 'Archive selected', unarchiveSelected: 'Unarchive selected',
      confirmDeleteSelected: 'Delete {count} selected notes?',
      confirmArchiveSelected: 'Archive {count} selected notes?',
      bulkDone: 'Processed {count} notes',
    }

    let t = (key) => (zh[key] || key)
    const fmt = (template, values) =>
      String(template || '').replace(/\{(\w+)\}/g, (_, k) => (values && values[k] != null ? values[k] : ''))

    function makeId() {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
      } catch (_) {}
      return 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
    }

    // ---------------------------------------------------------- storage ----
    function normalizeNotes(parsed) {
      return (Array.isArray(parsed) ? parsed : [])
        .filter((n) => n && typeof n === 'object')
        .map((n) => ({
          id: typeof n.id === 'string' ? n.id : makeId(),
          heading: typeof n.heading === 'string' ? n.heading : '',
          text: typeof n.text === 'string' ? n.text : '',
          color: COLORS.indexOf(n.color) >= 0 ? n.color : COLORS[0],
          pinned: Boolean(n.pinned),
          archived: Boolean(n.archived),
          trashed: Boolean(n.trashed),
          trashedAt: Number(n.trashedAt) || 0,
          createdAt: Number(n.createdAt) || Date.now(),
          updatedAt: Number(n.updatedAt) || Date.now(),
        }))
    }

    async function api(path, body) {
      const res = await fetch('/api/dsh-sticky-notes/' + path, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body || {}),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status))
      return data
    }

    async function readNotes() {
      return normalizeNotes((await api('list')).notes) // throws on failure so caller can avoid overwriting
    }

    function writeNotes(notes) {
      api('save', { notes }).catch(() => {})
    }

    // ----------------------------------------------------------- styles ----
    const css = `
.dshNotes-root{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:20px 22px 28px;gap:14px;overflow:hidden;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base)}
.dshNotes-head{display:flex;flex-direction:column;gap:4px;flex:0 0 auto}
.dshNotes-title{font-size:20px;font-weight:600;line-height:1.3}
.dshNotes-sub{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dshNotes-toolbar{display:flex;align-items:center;gap:8px;flex:0 0 auto;flex-wrap:wrap}
.dshNotes-search{flex:1 1 180px;min-width:120px;padding:7px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;outline:none}
.dshNotes-search:focus{border-color:var(--dsw-alias-brand-primary)}
.dshNotes-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer;white-space:nowrap}
.dshNotes-btn:hover{border-color:var(--dsw-alias-brand-primary)}
.dshNotes-btn-primary{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-color:transparent}
.dshNotes-btn-ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary)}
.dshNotes-btn-ghost:hover{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.dshNotes-meta{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--dsw-alias-label-secondary);flex:0 0 auto}
.dshNotes-zoom{display:inline-flex;align-items:center;gap:2px;margin-left:auto}
.dshNotes-zoom .dshNotes-btn{padding:5px 10px;min-width:32px}
.dshNotes-zoomLabel{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;min-width:44px;text-align:center;cursor:pointer;font-family:inherit;padding:5px 2px;border-radius:6px}
.dshNotes-zoomLabel:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dshNotes-grid{flex:1 1 auto;overflow-y:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;align-content:start;padding:4px 4px 24px}
@media(max-width:1200px){.dshNotes-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:900px){.dshNotes-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.dshNotes-grid{grid-template-columns:1fr}}
.dshNotes-note{position:relative;display:flex;flex-direction:column;min-height:230px;border-radius:5px 5px 12px 12px;padding:18px 18px 12px;box-sizing:border-box;box-shadow:0 4px 14px rgba(0,0,0,.16);color:#3a3222}
.dshNotes-note.dshNotes-pinned{box-shadow:0 4px 18px rgba(214,158,46,.55);outline:2px solid rgba(214,158,46,.7)}
.dshNotes-note:after{content:"";position:absolute;left:0;right:0;bottom:0;height:10px;background:linear-gradient(180deg,rgba(0,0,0,.04),rgba(0,0,0,.10));border-radius:0 0 10px 10px;pointer-events:none}
.dshNotes-heading{flex:0 0 auto;border:0;outline:0;background:transparent;color:inherit;font-family:inherit;font-size:18px;font-weight:700;line-height:1.4;flex:1 1 auto;min-width:0;box-sizing:border-box;padding:0 4px 8px;border-bottom:1px solid rgba(0,0,0,.12)}
.dshNotes-heading::placeholder{color:rgba(58,50,34,.55)}
.dshNotes-text{flex:1 1 auto;resize:none;border:0;outline:0;background:transparent;color:inherit;font-family:inherit;font-size:15px;line-height:1.55;width:100%;box-sizing:border-box;padding:12px 0 6px;min-height:70px}
.dshNotes-text::placeholder{color:rgba(58,50,34,.45)}
.dshNotes-times{position:relative;z-index:1;display:flex;flex-direction:row;align-items:center;gap:12px;margin-top:4px;padding-top:6px;border-top:1px solid rgba(0,0,0,.10);font-size:10px;line-height:1.2;color:rgba(58,50,34,.72);flex-wrap:nowrap}
.dshNotes-times span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.dshNotes-actions{position:relative;z-index:1;display:flex;align-items:center;gap:4px;margin-top:8px;opacity:0;transition:opacity .15s}
.dshNotes-note:hover .dshNotes-actions,.dshNotes-note:focus-within .dshNotes-actions{opacity:1}
.dshNotes-dot{width:16px;height:16px;border-radius:50%;border:2px solid rgba(0,0,0,.12);cursor:pointer;padding:0}
.dshNotes-dot-active{outline:2px solid rgba(0,0,0,.45);outline-offset:1px}

.dshNotes-archive{border:0;background:transparent;color:#7a6a3a;cursor:pointer;font-size:13px;line-height:1;padding:2px 5px;border-radius:5px}
.dshNotes-archiveOn{background:var(--dsw-alias-brand-primary);color:#fff}
.dshNotes-trashOn{background:#e5484d;color:#fff}
.dshNotes-trashed{opacity:.7;filter:grayscale(.35)}
.dshNotes-archived{opacity:.75}
.dshNotes-headRow{display:flex;flex-direction:row;align-items:center;gap:8px;flex:0 0 auto;margin-bottom:2px}
.dshNotes-check{display:flex;align-items:center;justify-content:center;flex:0 0 auto;cursor:pointer;line-height:1;padding:2px 4px;border-radius:6px;background:rgba(255,255,255,.55);border:1px solid rgba(0,0,0,.12);transition:background .15s;min-height:20px;box-sizing:border-box}
.dshNotes-check:hover{background:rgba(255,255,255,.85)}
.dshNotes-check:has(input:checked){background:#ff6b35;border-color:#ff6b35}
.dshNotes-check input{width:15px;height:15px;cursor:pointer;accent-color:#fff;margin:0;display:block}
.dshNotes-pin{flex:0 0 auto;position:relative;z-index:1;border:0;background:transparent;cursor:pointer;font-size:14px;line-height:1;padding:2px;border-radius:6px;opacity:.55;width:22px;height:22px;display:flex;align-items:center;justify-content:center}
.dshNotes-pin:hover{opacity:1;background:rgba(255,255,255,.5)}
.dshNotes-pinOn{opacity:1}
.dshNotes-selected{outline:2px solid #ff6b35;outline-offset:1px}
.dshNotes-bulkBar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 8px;margin-bottom:8px;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.dshNotes-bulkCount{font-size:12px;font-weight:600;color:var(--dsw-alias-brand-primary)}
.dshNotes-btnDanger{color:#fff;background:#e5484d;border-color:transparent}
.dshNotes-del{margin-left:auto;border:0;background:transparent;color:#7a3a2a;cursor:pointer;font-size:14px;line-height:1;padding:2px 5px;border-radius:5px}
.dshNotes-del:hover{background:rgba(0,0,0,.10)}
.dshNotes-empty{grid-column:1/-1;display:flex;align-items:center;justify-content:center;min-height:180px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px;padding:20px}
.dshNotes-sidebar{display:block;width:100%;height:100%}
`
    function installStyles() {
      if (typeof document === 'undefined') return () => {}
      const existing = document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]')
      if (existing) return () => {}
      const style = document.createElement('style')
      style.dataset.plugin = NS
      style.dataset.pluginCss = STYLE_ID
      style.textContent = css
      document.head.appendChild(style)
      return () => { style.remove() }
    }

    // ------------------------------------------------------------- icons ----
    function SidebarIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 20
      return h('svg', {
        className: 'dshNotes-sidebar', viewBox: '0 0 24 24', width: size, height: size,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
        style: { opacity: props.active ? 1 : 0.82 },
      },
        h('path', { d: 'M5 3.5h11.2L20.5 7.8V20a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 20V5A1.5 1.5 0 0 1 5 3.5z' }),
        h('path', { d: 'M16 3.8V8h4.2' }),
        h('path', { d: 'M7 12.5h9M7 16h6' })
      )
    }

    // -------------------------------------------------------------- note ----
    function formatTime(ts) {
      const d = new Date(ts)
      if (isNaN(d.getTime())) return ''
      const p = (n) => String(n).padStart(2, '0')
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
        ' ' + p(d.getHours()) + ':' + p(d.getMinutes())
    }

    function NoteCard({ note, onChange, onDelete, onArchive, selected, onToggleSelect, view }) {
      const inTrash = view === 'trash'
      return h('div', { className: 'dshNotes-note' + (note.pinned ? ' dshNotes-pinned' : '') + (note.archived ? ' dshNotes-archived' : '') + (inTrash ? ' dshNotes-trashed' : '') + (selected ? ' dshNotes-selected' : ''), style: { background: note.color } },
        h('div', { className: 'dshNotes-headRow' },
          h('input', {
            className: 'dshNotes-heading', type: 'text',
            value: note.heading,
            placeholder: t('titlePlaceholder'),
            onChange: (e) => onChange({ heading: e.target.value }),
          }),
          h('button', {
            type: 'button', className: 'dshNotes-pin' + (note.pinned ? ' dshNotes-pinOn' : ''),
            title: note.pinned ? t('unpin') : t('pin'), 'aria-label': note.pinned ? t('unpin') : t('pin'),
            onClick: () => onChange({ pinned: !note.pinned }),
          }, note.pinned ? '📌' : '📍')
        ),
        h('textarea', {
          className: 'dshNotes-text',
          value: note.text,
          placeholder: t('placeholder'),
          onChange: (e) => onChange({ text: e.target.value }),
        }),
        h('div', { className: 'dshNotes-times' },
          h('span', null, t('created') + ' ' + formatTime(note.createdAt)),
          h('span', null, t('updated') + ' ' + formatTime(note.updatedAt))
        ),
        h('div', { className: 'dshNotes-actions' },
          COLORS.map((c) => h('button', {
            key: c, type: 'button',
            className: 'dshNotes-dot' + (note.color === c ? ' dshNotes-dot-active' : ''),
            style: { background: c },
            title: t('color'), 'aria-label': t('color'),
            onClick: () => onChange({ color: c }),
          })),
          onArchive
            ? h('button', {
                type: 'button', className: 'dshNotes-archive',
                title: inTrash ? t('restore') : (note.archived ? t('unarchive') : t('archive')),
                'aria-label': inTrash ? t('restore') : (note.archived ? t('unarchive') : t('archive')),
                onClick: onArchive,
              }, inTrash ? '↩' : (note.archived ? '↩' : '📁'))
            : null,
          h('label', { className: 'dshNotes-check', title: selected ? t('deselectAll') : t('selectAll') },
            h('input', {
              type: 'checkbox', checked: !!selected,
              onChange: () => onToggleSelect && onToggleSelect(note.id),
              'aria-label': selected ? t('deselectAll') : t('selectAll'),
            })
          ),
          h('button', {
            type: 'button', className: 'dshNotes-del', title: inTrash ? t('deleteForever') : t('moveToTrash'),
            'aria-label': inTrash ? t('deleteForever') : t('moveToTrash'),
            onClick: () => { if (window.confirm(inTrash ? t('deleteForeverConfirm2') : t('moveToTrashConfirm'))) onDelete() },
          }, '✕')
        )
      )
    }

    // -------------------------------------------------------------- panel ----
    function NotesPanel() {
      const [notes, setNotes] = useState([])
      const [loading, setLoading] = useState(true)
      const [loadFailed, setLoadFailed] = useState(false)
      const [query, setQuery] = useState('')
      const [zoom, setZoom] = useState(1)
      const [view, setView] = useState('active')   // 'active' | 'archive' | 'trash'
      const [selectedIds, setSelectedIds] = useState([])
      const fileRef = useRef(null)
      useEffect(() => {
        let alive = true
        readNotes().then((loaded) => { if (!alive) return; setNotes(loaded); setLoading(false) })
          .catch(() => { if (alive) { setLoading(false); setLoadFailed(true) } })
        return () => { alive = false }
      }, [])
      useEffect(() => {
        if (loading || loadFailed) return   // never overwrite Host data with an empty list after a failed load
        writeNotes(notes)
      }, [notes, loading, loadFailed])

      const exportNotes = useCallback(() => {
        if (!notes.length) { window.alert(t('nothingToExport')); return }
        const doc = { app: 'dsh-sticky-notes', version: 2, exportedAt: new Date().toISOString(), notes }
        try {
          const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url; a.download = 'sticky-notes.json'
          document.body.appendChild(a); a.click(); a.remove()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
          window.alert(fmt(t('exportOk'), { count: notes.length }))
        } catch (e) { window.alert(e.message) }
      }, [notes])

      const importNotes = useCallback(async (e) => {
        const file = e.target.files && e.target.files[0]
        if (!file) return
        try {
          const doc = JSON.parse(await file.text())
          const list = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.notes) ? doc.notes : null)
          if (!list) { window.alert(t('importFail')); e.target.value = ''; return }
          if (!window.confirm(t('confirmImport'))) { e.target.value = ''; return }
          const now = Date.now()
          const clean = list.filter((n) => n && typeof n === 'object').map((n, i) => ({
            id: makeId(),
            heading: String(n.heading || ''),
            text: String(n.text || ''),
            color: COLORS.indexOf(n.color) >= 0 ? n.color : COLORS[i % COLORS.length],
            pinned: Boolean(n.pinned),
            archived: Boolean(n.archived),
            trashed: Boolean(n.trashed),
            trashedAt: Number(n.trashedAt) || 0,
            createdAt: Number(n.createdAt) || now,
            updatedAt: Number(n.updatedAt) || now,
          }))
          setNotes((prev) => [...clean, ...prev])
          window.alert(fmt(t('importOk'), { count: clean.length }))
        } catch (_) { window.alert(t('importFail')) }
        e.target.value = ''
      }, [])

      const addNote = useCallback(() => {
        const now = Date.now()
        setNotes((prev) => [{ id: makeId(), heading: '', text: '', color: COLORS[prev.length % COLORS.length], createdAt: now, updatedAt: now }, ...prev])
      }, [])
      const changeNote = useCallback((id, patch) => {
        setNotes((prev) => prev.map((n) => n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n))
      }, [])
      // Delete = move to trash (soft delete); purge = permanent removal.
      const deleteNote = useCallback((id) => {
        setNotes((prev) => prev.map((n) => n.id === id ? { ...n, trashed: true, trashedAt: Date.now() } : n))
      }, [])
      const restoreNote = useCallback((id) => {
        setNotes((prev) => prev.map((n) => n.id === id ? { ...n, trashed: false, trashedAt: 0 } : n))
      }, [])
      const purgeNote = useCallback((id) => setNotes((prev) => prev.filter((n) => n.id !== id)), [])
      const emptyTrash = useCallback(() => {
        if (!window.confirm(t('emptyTrashConfirm'))) return
        setNotes((prev) => prev.filter((n) => !n.trashed))
      }, [])
      const archivedCount = useMemo(() => notes.filter((n) => n.archived && !n.trashed).length, [notes])
      const trashCount = useMemo(() => notes.filter((n) => n.trashed).length, [notes])
      const archiveNote = useCallback((id) => {
        if (!window.confirm(t('archiveConfirm'))) return
        changeNote(id, { archived: true })
        window.alert(t('archiveOk'))
      }, [changeNote])
      const unarchiveNote = useCallback((id) => {
        changeNote(id, { archived: false })
        window.alert(t('restoreOk'))
      }, [changeNote])

      const toggleSelect = useCallback((id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
      }, [])
      const bulkDelete = useCallback(() => {
        if (!selectedIds.length) return
        if (view === 'trash') {
          if (!window.confirm(fmt(t('deleteForeverConfirm2'), { count: selectedIds.length }))) return
          setNotes((prev) => prev.filter((n) => !selectedIds.includes(n.id)))
        } else {
          if (!window.confirm(fmt(t('confirmDeleteSelected2'), { count: selectedIds.length }))) return
          const now = Date.now()
          setNotes((prev) => prev.map((n) => selectedIds.includes(n.id) ? { ...n, trashed: true, trashedAt: now } : n))
        }
        window.alert(fmt(t('bulkDone'), { count: selectedIds.length })); setSelectedIds([])
      }, [selectedIds, view])
      const bulkArchive = useCallback(() => {
        if (!selectedIds.length) return
        if (view === 'trash') return  // trash view uses restore instead
        const target = view === 'archive' ? false : true
        if (!window.confirm(fmt(t('confirmArchiveSelected'), { count: selectedIds.length }))) return
        const now = Date.now()
        setNotes((prev) => prev.map((n) => selectedIds.includes(n.id) ? { ...n, archived: target, updatedAt: now } : n))
        window.alert(fmt(t('bulkDone'), { count: selectedIds.length })); setSelectedIds([])
      }, [selectedIds, view])
      const bulkRestore = useCallback(() => {
        if (!selectedIds.length) return
        if (!window.confirm(fmt(t('confirmRestoreSelected'), { count: selectedIds.length }))) return
        setNotes((prev) => prev.map((n) => selectedIds.includes(n.id) ? { ...n, trashed: false, trashedAt: 0 } : n))
        window.alert(fmt(t('restoreOk'), { count: selectedIds.length })); setSelectedIds([])
      }, [selectedIds])
      const zoomIn = useCallback(() => setZoom((z) => Math.min(2, Math.round((z + 0.1) * 10) / 10)), [])
      const zoomOut = useCallback(() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10)), [])
      const zoomReset = useCallback(() => setZoom(1), [])

      const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        let pool
        if (view === 'trash') pool = notes.filter((n) => n.trashed)
        else pool = notes.filter((n) => !n.trashed && Boolean(n.archived) === (view === 'archive'))
        const match = q
          ? pool.filter((n) =>
              (n.heading || '').toLowerCase().indexOf(q) >= 0 ||
              n.text.toLowerCase().indexOf(q) >= 0
            )
          : pool.slice()
        if (view === 'trash') return match.sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0))
        return match.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
      }, [notes, query, view])

      const allVisibleSelected = useMemo(() =>
        filtered.length > 0 && filtered.every((n) => selectedIds.includes(n.id)),
        [filtered, selectedIds]
      )
      const toggleSelectAll = useCallback(() => {
        if (allVisibleSelected) setSelectedIds([])
        else setSelectedIds(filtered.map((n) => n.id))
      }, [allVisibleSelected, filtered])
      return h('div', { className: 'dshNotes-root' },
        h('div', { className: 'dshNotes-head' },
          h('div', { className: 'dshNotes-title' }, t('title')),
          h('div', { className: 'dshNotes-sub' }, t('subtitle'))
        ),
        h('div', { className: 'dshNotes-toolbar' },
          h('input', {
            className: 'dshNotes-search', type: 'search', value: query,
            placeholder: t('search'),
            onChange: (e) => setQuery(e.target.value),
          }),
          filtered.length
            ? h('button', {
                type: 'button', className: 'dshNotes-btn',
                title: allVisibleSelected ? t('deselectAll') : t('selectAll'),
                onClick: toggleSelectAll,
              }, allVisibleSelected ? '☑ ' + t('deselectAll') : '☐ ' + t('selectAll'))
            : null,
          view === 'active' ? h('button', { type: 'button', className: 'dshNotes-btn dshNotes-btn-primary', onClick: addNote }, '+ ' + t('add')) : null,
          h('button', {
            type: 'button', className: 'dshNotes-btn' + (view === 'archive' ? ' dshNotes-archiveOn' : ''),
            title: t('archived'),
            onClick: () => { setView(view === 'archive' ? 'active' : 'archive'); setSelectedIds([]) },
          }, (view === 'archive' ? '◀ ' + t('title') : '📁 ' + t('archived') + ' (' + archivedCount + ')')),
          h('button', {
            type: 'button', className: 'dshNotes-btn' + (view === 'trash' ? ' dshNotes-trashOn' : ''),
            title: t('trash'),
            onClick: () => { setView(view === 'trash' ? 'active' : 'trash'); setSelectedIds([]) },
          }, (view === 'trash' ? '◀ ' + t('title') : '🗑 ' + t('trash') + ' (' + trashCount + ')')),
          view === 'trash' && trashCount
            ? h('button', { type: 'button', className: 'dshNotes-btn dshNotes-btnDanger', title: t('emptyTrash'), onClick: emptyTrash }, t('emptyTrash'))
            : null,
          h('button', { type: 'button', className: 'dshNotes-btn', title: t('export'), onClick: exportNotes }, t('export')),
          h('button', { type: 'button', className: 'dshNotes-btn', title: t('import'), onClick: () => fileRef.current && fileRef.current.click() }, t('import')),
          h('input', { ref: fileRef, type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: importNotes }),
          h('div', { className: 'dshNotes-zoom' },
            h('button', { type: 'button', className: 'dshNotes-btn', title: t('zoomOut'), onClick: zoomOut }, '−'),
            h('button', { type: 'button', className: 'dshNotes-zoomLabel', title: t('zoomReset'), onClick: zoomReset }, Math.round(zoom * 100) + '%'),
            h('button', { type: 'button', className: 'dshNotes-btn', title: t('zoomIn'), onClick: zoomIn }, '+')
          )
        ),
        h('div', { className: 'dshNotes-meta' },
          h('span', null, fmt(t('count'), { count: view === 'trash' ? trashCount : (view === 'archive' ? archivedCount : notes.filter((n) => !n.trashed && !n.archived).length) })),
          h('span', null, t('saved'))
        ),
        selectedIds.length
          ? h('div', { className: 'dshNotes-bulkBar' },
              h('span', { className: 'dshNotes-bulkCount' }, fmt(t('selected'), { count: selectedIds.length })),
              h('button', { type: 'button', className: 'dshNotes-btn dshNotes-btnDanger', onClick: bulkDelete }, (view === 'trash' ? '✕ ' + t('deleteForever') : '🗑 ' + t('deleteSelected'))),
              view === 'trash'
                ? h('button', { type: 'button', className: 'dshNotes-btn', onClick: bulkRestore }, '↩ ' + t('restore'))
                : h('button', { type: 'button', className: 'dshNotes-btn', onClick: bulkArchive }, view === 'archive' ? '↩ ' + t('unarchiveSelected') : '📁 ' + t('archiveSelected'))
            )
          : null,
        h('div', { className: 'dshNotes-grid', style: { zoom: zoom } },
          loading
            ? h('div', { className: 'dshNotes-empty' }, t('loading'))
            : filtered.length === 0
              ? h('div', { className: 'dshNotes-empty' }, query.trim() ? t('noMatches') : (view === 'trash' ? t('trashEmpty') : (view === 'archive' ? t('noArchived') : t('empty'))))
            : filtered.map((n) => h(NoteCard, {
                key: n.id, note: n,
                onChange: (patch) => changeNote(n.id, patch),
                onDelete: () => view === 'trash' ? purgeNote(n.id) : deleteNote(n.id),
                onArchive: view === 'trash' ? () => restoreNote(n.id) : (view === 'archive' ? () => unarchiveNote(n.id) : () => archiveNote(n.id)),
                selected: selectedIds.includes(n.id),
                onToggleSelect: toggleSelect,
                view,
              }))
        )
      )
    }

    // -------------------------------------------------------------- apply ----
    function apply(ctx) {
      ctx.effect(() => installStyles(), 'dsh-sticky-notes: styles')
      if (ctx.locale !== undefined) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-sticky-notes: dictionaries')
        t = ctx.locale.bind(NS)
      }
      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 18,
        label: () => t('title'),
        locale: NS,
      }, SidebarIcon)), 'dsh-sticky-notes: sidebar entry')
      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, NotesPanel)), 'dsh-sticky-notes: panel')
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
