import { macosCursor, macosPointer, macosText } from '@cursor.js/plugins/cursors';
import { CursorStage, cursorScript, useCursor } from '@cursor.js/remotion';
import type { CSSProperties } from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';

const EMAIL = 'grace@example.com';

export const script = cursorScript({ from: { x: 1040, y: 640 } })
  .wait(500)
  .click('#invite')
  .type('#email', EMAIL)
  .click('#role-editor')
  .click('#send')
  .wait(500)
  .move({ x: 940, y: 560 })
  .wait(1500);

const theme = { default: macosCursor(), pointer: macosPointer(), text: macosText() };

const color = {
  field: '#F7C5D5',
  ink: '#0F2A21',
  action: '#00734F',
  soft: '#E3F1EA',
  line: 'rgba(15, 42, 33, 0.16)',
  muted: 'rgba(15, 42, 33, 0.62)',
};

const PEOPLE = [
  { name: 'Ada Lovelace', email: 'ada@example.com', role: 'Owner' },
  { name: 'Alan Turing', email: 'alan@example.com', role: 'Editor' },
];

export function Invite() {
  return (
    <CursorStage
      script={script}
      theme={theme}
      ripple={{ color: 'rgba(0, 115, 79, 0.35)', size: 56 }}
      style={{
        background: color.field,
        color: color.ink,
        fontFamily: '"Mona Sans Variable", sans-serif',
        fontSize: 22,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Members />
    </CursorStage>
  );
}

function Members() {
  const { fps } = useVideoConfig();
  const cursor = useCursor();

  const sinceSent = cursor.framesSinceClick('#send');
  const joined =
    sinceSent === null ? 0 : spring({ frame: sinceSent - 8, fps, config: { damping: 18 } });

  return (
    <div
      style={{
        width: 860,
        height: 500,
        padding: '36px 40px',
        borderRadius: 18,
        background: 'white',
        boxShadow: `0 0 0 1px ${color.line}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0, fontSize: 40, fontWeight: 700, fontStretch: '115%' }}>Members</h1>
        <button id="invite" style={button(cursor.isPressing('#invite'))}>
          Invite someone
        </button>
      </div>

      <div style={{ marginTop: 28 }}>
        {PEOPLE.map((person) => (
          <Row key={person.email} {...person} />
        ))}
        {joined > 0 && (
          <div style={{ height: 78 * joined, overflow: 'hidden', opacity: joined }}>
            <Row name={EMAIL} email="Invitation sent just now" role="Editor" isNew />
          </div>
        )}
      </div>

      <Dialog />
    </div>
  );
}

function Row({ name, email, role, isNew = false }: (typeof PEOPLE)[number] & { isNew?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        height: 78,
        boxSizing: 'border-box',
        borderTop: `1px solid ${color.line}`,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          background: isNew ? color.action : color.soft,
          color: isNew ? 'white' : color.action,
          display: 'grid',
          placeItems: 'center',
          fontWeight: 700,
        }}
      >
        {name[0].toUpperCase()}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600 }}>{name}</div>
        <div style={{ fontSize: 18, color: color.muted }}>{email}</div>
      </div>
      <div style={{ color: color.muted }}>{role}</div>
    </div>
  );
}

function Dialog() {
  const { fps } = useVideoConfig();
  const cursor = useCursor();

  const sinceOpen = cursor.framesSinceClick('#invite');
  const sinceSent = cursor.framesSinceClick('#send');
  if (sinceOpen === null) return null;

  const opened = spring({ frame: sinceOpen, fps, config: { damping: 16, stiffness: 160 } });
  const closed =
    sinceSent === null
      ? 0
      : interpolate(sinceSent, [2, 9], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
  if (closed === 1) return null;

  const visible = Math.min(opened, 1) - closed;
  const isEditor = cursor.clicks('#role-editor') > 0;
  const text = cursor.typed('#email');
  const hasFocus = cursor.clicks('#email') > 0 && !isEditor;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        background: `rgba(15, 42, 33, ${0.38 * visible})`,
      }}
    >
      <div
        style={{
          width: 560,
          padding: 32,
          borderRadius: 18,
          background: 'white',
          opacity: visible,
          transform: `scale(${0.9 + 0.1 * opened - 0.04 * closed})`,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 30, fontStretch: '115%' }}>Invite someone</h2>
        <div
          id="email"
          style={{
            ...field,
            marginTop: 22,
            cursor: 'text',
            borderColor: hasFocus ? color.action : color.line,
            boxShadow: hasFocus ? `0 0 0 4px ${color.soft}` : undefined,
          }}
        >
          {text || <span style={{ color: color.muted }}>Email address</span>}
          {hasFocus && text && (
            <span style={{ width: 2, height: 28, marginLeft: 2, background: color.action }} />
          )}
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
          <Role id="role-viewer" label="Viewer" isOn={!isEditor} />
          <Role id="role-editor" label="Editor" isOn={isEditor} />
        </div>
        <button
          id="send"
          style={{ ...button(cursor.isPressing('#send')), width: '100%', marginTop: 24 }}
        >
          Send invitation
        </button>
      </div>
    </div>
  );
}

function Role({ id, label, isOn }: { id: string; label: string; isOn: boolean }) {
  return (
    <div
      id={id}
      style={{
        ...field,
        flex: 1,
        cursor: 'pointer',
        justifyContent: 'center',
        fontWeight: 600,
        background: isOn ? color.soft : 'white',
        borderColor: isOn ? color.action : color.line,
        color: isOn ? color.action : color.ink,
      }}
    >
      {label}
    </div>
  );
}

const field: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  height: 58,
  padding: '0 18px',
  boxSizing: 'border-box',
  border: '2px solid',
  borderRadius: 12,
};

const button = (isPressed: boolean): CSSProperties => ({
  height: 56,
  padding: '0 26px',
  border: 0,
  borderRadius: 12,
  background: color.action,
  color: 'white',
  font: 'inherit',
  fontWeight: 650,
  transform: isPressed ? 'scale(0.97)' : undefined,
});
