// Modified by Vanta, 2026-12-12; see ui-source/README.txt.
import { useState } from 'react'
import { ComputerKeyboard } from './engine/ComputerKeyboard'
import { EngineProvider, useEngine } from './engine/EngineContext'
import { EngineSync } from './engine/EngineSync'
import { MidiInput } from './engine/MidiInput'
import { VitalSim } from './sim/VitalSim'
import './sim/synthSim.css'

// The synth on its own page: the redrawn interface, played by the engine. Sound starts on the first
// click or key press (see EngineContext).

export function App() {
  // Direct visits must see the import and GPL notice too. The host has already
  // shown it before it creates the iframe.
  const [notified, setNotified] = useState(() => window.parent !== window)
  if (!notified) return (
    <main className="app import-notice">
      <h1>THIS IS AN IMPORT</h1>
      <p>This separate eight-voice test includes an adaptation of the open-source Vital synthesizer, including code by Matt Tytel and other contributors. It is not endorsed by or affiliated with the original authors.</p>
      <p>It is distributed under GNU GPL version 3, without warranty. See the <a href="../../../../LICENSE.txt">license</a>, <a href="../../NOTICE.txt">third-party notices</a> and <a href="../../../../preview-source.zip">corresponding source</a>.</p>
      <p>This editor is a standalone test, not a Vanta channel, and can use over 180 MiB of WebAssembly memory.</p>
      <button type="button" className="app-btn" onClick={() => setNotified(true)}>Continue to the test</button>
    </main>
  )
  return (
    <EngineProvider>
      <main className="app">
        <VitalSim skin={new URLSearchParams(location.search).get('skin')}>
          <EngineSync />
          <ComputerKeyboard />
          <div className="app-bar"><SoundStatus /><MidiInput /></div>
        </VitalSim>
      </main>
    </EngineProvider>
  )
}

function SoundStatus() {
  const { status, error } = useEngine()
  const text = {
    off: 'Click anywhere or press a key to turn the sound on. Play with the on-screen keys or A W S E D F T G Y H U J K (Z / X change octave).',
    loading: 'Starting the engine…',
    on: 'Sound is on. Keys: A W S E D F T G Y H U J K O L P (Z / X change octave).',
    error: `The engine couldn't start: ${error ?? 'unknown error'}`,
  }[status]
  return <p className={`app-status ${status}`} role="status">{text}</p>
}
