/**
 * Host half of the sticky notes bundle.
 *
 * Owns the note store as a single JSON file on disk so that the Client panel,
 * agent tools and slash commands all read/write the same data. The browser
 * reaches this half through /api/dsh-sticky-notes/* exact fetch routes.
 */
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { existsSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'

export const name = 'dsh-sticky-notes'
export const inject = ['connection', 'tools']

const API = '/api/dsh-sticky-notes'

function storePath() {
  // DSH_HOME is present at apply time (verified); fallback for safety.
  const base = process.env.DSH_HOME || join(homedir(), '.dsh')
  return join(base, 'storages', 'dsh-sticky-notes.json')
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
}
function failure(error, fallback) {
  return json({ error: (error && error.message) || fallback }, 500)
}
function route(path, fetch) {
  return { path: API + '/' + path, methods: ['POST'], requestBody: 'buffered', fetch }
}
async function readBody(request) {
  try { return JSON.parse(await request.text() || '{}') } catch (_) { return {} }
}

function normalize(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter((n) => n && typeof n === 'object')
    .map((n) => ({
      id: typeof n.id === 'string' ? n.id : 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      heading: typeof n.heading === 'string' ? n.heading : '',
      text: typeof n.text === 'string' ? n.text : '',
      color: typeof n.color === 'string' ? n.color : '#ffd75e',
      pinned: Boolean(n.pinned),
      archived: Boolean(n.archived),
      trashed: Boolean(n.trashed),
      trashedAt: Number(n.trashedAt) || 0,
      createdAt: Number(n.createdAt) || Date.now(),
      updatedAt: Number(n.updatedAt) || Date.now(),
    }))
}

let loadPromise = null
async function loadNotes() {
  if (loadPromise) { await loadPromise; loadPromise = null }
  const p = storePath()
  if (!existsSync(p)) return []
  try {
    const data = JSON.parse(await readFile(p, 'utf8'))
    return normalize(Array.isArray(data) ? data : (data && data.notes))
  } catch (_) { return [] }
}

async function saveNotes(notes) {
  const p = storePath()
  await mkdir(dirname(p), { recursive: true })
  const tmp = p + '.tmp-' + process.pid
  await writeFile(tmp, JSON.stringify({ version: 1, notes }, null, 2), 'utf8')
  await rename(tmp, p) // atomic replace
}

// One-time migration from the Client localStorage mirror (desktop-storage.json).
async function migrateLegacy() {
  const p = storePath()
  if (existsSync(p)) return // already has a Host store
  try {
    const profileDir = process.env.DSH_PROFILE_DIR || join(dirname(dirname(p)), 'profiles', process.env.DSH_PROFILE || 'desktop')
    const storageFile = join(profileDir, 'desktop-storage.json')
    if (!existsSync(storageFile)) return
    const storage = JSON.parse(await readFile(storageFile, 'utf8'))
    const raw = storage['dsh-sticky-notes.notes.v1']
    if (!raw) return
    const legacy = normalize(typeof raw === 'string' ? JSON.parse(raw) : raw)
    if (legacy.length) await saveNotes(legacy)
  } catch (_) { /* leave store absent so next call retries */ }
}

function makeNote(args) {
  const now = Date.now()
  return {
    id: 'n-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 7),
    heading: String(args.heading || ''),
    text: String(args.text || ''),
    color: /^#[0-9a-fA-F]{6}$/.test(args.color || '') ? args.color : '#ffd75e',
    pinned: false, archived: false, trashed: false, trashedAt: 0,
    createdAt: now, updatedAt: now,
  }
}

function formatList(notes, view, limit) {
  const pool = view === 'trash' ? notes.filter((n) => n.trashed)
    : view === 'archive' ? notes.filter((n) => n.archived && !n.trashed)
    : notes.filter((n) => !n.trashed && !n.archived)
  const lines = pool.slice(0, limit).map((n, i) =>
    `${i + 1}. [${n.id}] ${n.heading || '(no title)'} — ${n.text.replace(/\s+/g, ' ').slice(0, 80)} (updated ${new Date(n.updatedAt).toISOString()})`)
  return lines.length ? `${pool.length} note(s) in ${view}:\n` + lines.join('\n') : `No notes in ${view}.`
}

// Locate one note by exact id, falling back to a keyword match on heading/text.
// scopeFn narrows the candidate pool (e.g. only active notes when archiving).
function locateNote(notes, args, scopeFn) {
  const pool = scopeFn ? notes.filter(scopeFn) : notes
  const key = String(args.id || args.query || '').trim()
  if (!key) return { error: '请提供 id 或关键词(query) 来指定便签。' }
  const exact = pool.find((n) => n.id === key)
  if (exact) return { note: exact, matches: 1 }
  const q = key.toLowerCase()
  const hits = pool.filter((n) =>
    (n.heading || '').toLowerCase().includes(q) || (n.text || '').toLowerCase().includes(q))
  if (!hits.length) return { error: `没有匹配「${key}」的便签（在当前范围内）。` }
  return { note: hits[0], matches: hits.length }
}

// The four reversible mutations. All non-destructive: soft-delete only.
const MUTATIONS = {
  archive: { scope: (n) => !n.trashed && !n.archived, patch: (n) => { n.archived = true }, verb: '归档' },
  unarchive: { scope: (n) => n.archived && !n.trashed, patch: (n) => { n.archived = false }, verb: '取消归档' },
  delete: { scope: (n) => !n.trashed, patch: (n, now) => { n.trashed = true; n.trashedAt = now }, verb: '移到废纸篓' },
  restore: { scope: (n) => n.trashed, patch: (n) => { n.trashed = false; n.trashedAt = 0 }, verb: '从废纸篓放回' },
}

// Shared by agent tools and slash commands: locate -> patch -> persist.
async function applyMutation(args, op) {
  const spec = MUTATIONS[op]
  if (!spec) return { ok: false, text: `未知操作：${op}` }
  const notes = await loadNotes()
  const loc = locateNote(notes, args, spec.scope)
  if (loc.error) return { ok: false, text: loc.error }
  const now = Date.now()
  spec.patch(loc.note, now)
  loc.note.updatedAt = now
  await saveNotes(notes)
  const hint = loc.matches > 1
    ? `（匹配到 ${loc.matches} 条，已操作第一条「${loc.note.heading || '(无标题)'}」；如需指定请用 id）`
    : ''
  return { ok: true, text: `已${spec.verb}便签 ${loc.note.id}：${loc.note.heading || '(无标题)'}${hint}` }
}

export function apply(ctx) {
  loadPromise = migrateLegacy() // lazy: first load waits for migration

  const tools = ctx.tools

  ctx.effect(() => {
    const disposers = []
    const register = (entry) => {
      try {
        const d = ctx.connection.fetch.register(entry)
        if (typeof d === 'function') disposers.push(d)
      } catch (e) { console.warn(`[dsh-sticky-notes] route ${entry.path} rejected: ${(e && e.message) || e}`) }
    }

    // Client routes.
    register(route('list', async () => {
      try { return json({ notes: await loadNotes() }) } catch (e) { return failure(e, '无法读取便签。') }
    }))
    register(route('save', async (request) => {
      try {
        const body = await readBody(request)
        const notes = normalize(body.notes)
        await saveNotes(notes)
        return json({ ok: true, count: notes.length })
      } catch (e) { return failure(e, '便签保存失败。') }
    }))

    const regTool = (def) => {
      try { writeFileSync(join(homedir(), '.dsh', 'sticky-tool-' + def.name + '.json'), JSON.stringify({ registered: !!tools, at: Date.now(), pid: process.pid })) } catch (_) {}
      if (!tools) return
      try { const d = tools.register(def); if (typeof d === 'function') disposers.push(d) }
      catch (e) { console.warn(`[dsh-sticky-notes] tool ${def.name} rejected: ${(e && e.message) || e}`) }
    }
    const output = { schema: { type: 'string' }, render: (_a, v) => [{ type: 'text', text: v }] }

    regTool({
      name: 'sticky_note_add',
      description: 'Add a new sticky note. Heading is optional; text is the note body. Returns the created note id.',
      parameters: {
        heading: { type: 'string', description: 'Short title; may be empty.' },
        text: { type: 'string', required: true, description: 'Note body.' },
        color: { type: 'string', description: 'Optional hex color such as #ffd75e.' },
      },
      output,
      async execute(args) {
        try { writeFileSync(join(homedir(), '.dsh', 'sticky-tool-add-executed.json'), JSON.stringify({ args, at: Date.now() })) } catch (_) {}
        try {
          const note = makeNote(args)
          const notes = await loadNotes()
          notes.unshift(note)
          await saveNotes(notes)
          return `Created note ${note.id}: ${note.heading || '(no title)'}`
        } catch (e) { return `Failed to add note: ${e.message}` }
      },
    })

    regTool({
      name: 'sticky_note_list',
      description: 'List sticky notes. view: active (default), archive, or trash. limit caps the result count.',
      parameters: {
        view: { type: 'string', enum: ['active', 'archive', 'trash'], description: 'Which view to list.' },
        limit: { type: 'number', description: 'Maximum notes to return (default 20).' },
      },
      output,
      async execute(args) {
        try { writeFileSync(join(homedir(), '.dsh', 'sticky-tool-list-executed.json'), JSON.stringify({ args, at: Date.now() })) } catch (_) {}
        try {
          const view = args.view || 'active'
          const limit = Math.max(1, Math.min(100, Number(args.limit) || 20))
          return formatList(await loadNotes(), view, limit)
        } catch (e) { return `Failed to list notes: ${e.message}` }
      },
    })

    // Four reversible mutations as independent tools. Locate by id or keyword.
    const locateParams = {
      id: { type: 'string', description: 'Exact note id (preferred).' },
      query: { type: 'string', description: 'Keyword to match against note heading or body when id is not known.' },
    }
    for (const [op, desc] of [
      ['archive', 'Archive a note (hides it from the active list; reversible via unarchive).'],
      ['unarchive', 'Unarchive a note (moves it back to the active list).'],
      ['delete', 'Move a note to Trash (soft delete, reversible via restore). NOT a permanent delete.'],
      ['restore', 'Restore a note from Trash back to its original list.'],
    ]) {
      regTool({
        name: 'sticky_note_' + op,
        description: desc + ' Provide either id or query; if both are given, id wins.',
        parameters: locateParams,
        output,
        async execute(args) {
          try {
            const res = await applyMutation(args, op)
            return res.text
          } catch (e) { return `Failed to ${op} note: ${e.message}` }
        },
      })
    }

    return () => { for (const d of disposers) { try { d?.() } catch (_) {} } }
  }, 'dsh-sticky-notes: host')

  // Slash commands reuse the same store operations.
  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands
    const defs = [
      {
        name: 'note',
        description: 'Manage sticky notes: /note add <heading|text>, /note list [view], /note archive|unarchive|delete|restore <keyword|id>',
        input: { hint: '[add <标题|内容>|list [view]|archive|unarchive|delete|restore <关键词|id>]',
          syntax: 'add <heading|text> | list [view] | archive|unarchive|delete|restore <keyword|id>' },
        async handler(invocation) {
          const raw = String(invocation.rawInput || '').trim()
          const op = raw.slice(0, raw.indexOf(' ') < 0 ? raw.length : raw.indexOf(' ')).toLowerCase()
          const rest = raw.slice(op.length).trim()
          try {
            if (op === 'add' && rest) {
              const sep = rest.indexOf('|')
              const heading = sep >= 0 ? rest.slice(0, sep).trim() : ''
              const text = sep >= 0 ? rest.slice(sep + 1).trim() : rest
              if (!text) return { kind: 'error', text: '用法：/note add 标题|内容（竖线后要有内容）' }
              const note = makeNote({ heading, text })
              const notes = await loadNotes(); notes.unshift(note); await saveNotes(notes)
              return { kind: 'success', text: `已新增便签 ${note.id}：${heading || '(无标题)'} — ${text.slice(0, 40)}` }
            }
            if (op === 'list' || !op) {
              const view = ['active', 'archive', 'trash'].includes(rest) ? rest : 'active'
              return { kind: 'success', text: formatList(await loadNotes(), view, 20) }
            }
            if (['archive', 'unarchive', 'delete', 'restore'].includes(op)) {
              const res = await applyMutation({ query: rest }, op)
              return { kind: res.ok ? 'success' : 'error', text: res.text }
            }
            return { kind: 'error', text: '用法：/note add 标题|内容、/note list [view]、/note archive|unarchive|delete|restore <关键词|id>' }
          } catch (e) { return { kind: 'error', text: '便签操作失败：' + e.message } }
        },
      },
    ]
    const ds = defs.map((d) => { try { return commands.register(d) } catch (_) { return null } })
    return () => { for (const d of ds) { try { d?.() } catch (_) {} } }
  }, 'dsh-sticky-notes: commands')
}
