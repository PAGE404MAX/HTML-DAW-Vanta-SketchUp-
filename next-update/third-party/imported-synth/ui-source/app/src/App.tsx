// Modified by Vanta, 2026-12-12; see ui-source/README.txt.
import { ComputerKeyboard } from './engine/ComputerKeyboard'
import { EngineProvider, useEngine } from './engine/EngineContext'
import { EngineSync } from './engine/EngineSync'
import { MidiInput } from './engine/MidiInput'
import { VitalSim } from './sim/VitalSim'
import './sim/synthSim.css'

// The synth on its own page: the redrawn interface, played by the engine. Sound starts on the first
// click or key press (see EngineContext).

export function App() {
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
