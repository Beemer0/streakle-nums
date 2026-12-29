import { BORDER, GOLD } from './styles'

export default function Avatar({ member: mem, size = 22 }) {
  return mem?.avatar_url
    ? <img src={mem.avatar_url} alt="" width={size} height={size} style={{ borderRadius: '50%', flexShrink: 0 }} referrerPolicy="no-referrer" />
    : <div aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', background: 'var(--bg)', border: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: GOLD, flexShrink: 0 }}>
        {(mem?.display_name ?? '?')[0]?.toUpperCase()}
      </div>
}
