// ABOUT THIS SITE (Mert, 12th session): what the project is, what works, what is left out on
// purpose, and how a console made for fingers is played with a mouse. Not part of the CL5, like the
// source player and the site bar. Rendered outside the scaled canvas so the text stays readable.

import { createPortal } from 'react-dom'

export function About({ onClose }: { onClose: () => void }) {
  return createPortal(
    <div className="cl5-root about-root"><div className="about-shade" onClick={onClose}>
      <div className="about" role="dialog" aria-label="About this site" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="about-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <h1>ABOUT THIS SITE</h1>
        <p className="about-lead">
          A Yamaha CL5 digital mixing console in your browser, for learning <b>routing</b>: how a signal gets from a microphone on stage, through the
          console, to a speaker. Real audio flows through it, so you hear whether what you patched works. If you patch it wrong, you hear nothing. If
          you patch it right, you hear it.
        </p>

        <h2>What it is for</h2>
        <ul>
          <li>Getting to know the console: its top panel, touch screen, sections, keys and screens, laid out like the real CL5.</li>
          <li>Patching: Rio3224-D inputs, Dante, input patch, OUTPUT PORT, Rio OUTPUT PATCH, inserts, direct outs, rack in/out.</li>
          <li>Signal flow: channels, TO STEREO/MONO, MIX (VARI/FIXED) and MATRIX sends, buses, DCA and mute groups, channel link, sends on fader.</li>
          <li>Monitoring: cue, MONITOR, PHONES, talkback, oscillator, and a virtual stage with speakers you cable yourself.</li>
          <li>Show work: scenes (store, recall, Recall Safe, Focus, Fade), libraries, user defined keys, custom fader banks, users.</li>
        </ul>
        <p>
          It is a sandbox: no lessons, tasks, tours or hints. It opens like a console after a line check: Scene 000 with the 26 inputs named, a
          low head amp gain and the faders up. Everything after that is yours.
        </p>

        <h2>Left out on purpose</h2>
        <p>This site teaches routing, not mixing. Everything that processes sound is on the screen, opens and can be set, but does not change the sound, except the channel HPF, ATT and 4-band EQ (input and output channels) and the reverbs:</p>
        <ul>
          <li>Dynamics 1 and 2, input delay, output port delay.</li>
          <li>
            Effect racks other than reverb (the signal passes through unprocessed), Premium Rack, GEQ/PEQ, Automixer. The reverb types (REV-X,
            REVERB, ST REVERB) do make a reverb: HALL, ROOM or PLATE by type, with REV TIME, INI. DLY, MIX BAL and BYPASS. It is our own reverb,
            not Yamaha's REV-X sound, and its other parameters do not change it.
          </li>
          <li>Meters that only processing would move: gain reduction, RTA.</li>
        </ul>
        <p>
          Parts that need hardware the browser does not have are drawn and keep their settings, but nothing is behind them: USB memory, recorder,
          MIDI, GPI, word clock, cascade, network, Nuendo Live, amplifiers and wireless receivers. Your computer's microphone stands in for the
          talkback mic. Saving is SETUP → SAVE/LOAD: it downloads a file you can load later. Reloading the page starts over.
        </p>

        <h2>The sound</h2>
        <p>
          A band of 26 tracks (Cambridge Music Technology multitrack) arrives on Rio3224-D inputs 1-26 all the time, like a band on stage. The
          source player under the grille stands in for the band. The head amp GAIN works: too little and you barely hear it, too much and the AD
          converter clips.
        </p>

        <h2>Playing a console with a mouse</h2>
        <p>A real CL5 is played with fingers: you press, hold, turn and sometimes press two things at once. Here:</p>
        <ul>
          <li>
            <b>Keys:</b> a click is a press. Some keys do something while held: hold the mouse button down (for example [INC]/[DEC] keep counting,
            a Bank Select key held for 2 seconds keeps the faders, a BOOKMARK key held for 2 seconds memorizes).
          </li>
          <li>
            <b>Panel knobs:</b> drag up or down, or use the mouse wheel. Hold Shift for fine steps. A click on a knob is pressing it.
          </li>
          <li>
            <b>Faders:</b> drag the fader cap. Hold Shift for fine moves. A click on the fader's track moves the fader there.
          </li>
          <li>
            <b>Touch screen:</b> a click is a touch. Knobs on the screen do not turn with the mouse, as on the real console: touch one (it gets a
            pink frame), then turn the multifunction knob under it (the knobs above the Centralogic faders) or the TOUCH AND TURN knob.
          </li>
          <li>
            <b>Names:</b> type with the on-screen keyboard, as on the console.
          </li>
          <li>
            <b>Hold one, press another:</b> some USER DEFINED keys work while you hold them and press a [SEL] key or a knob (SET BY SEL,
            SET NOMINAL VALUE, SET DEFAULT VALUE, SELECTED CH ASSIGN). Press the USER DEFINED key, keep the mouse button down, move onto
            the [SEL] key or knob and release there: that control is pressed once and the key lets go.
          </li>
          <li>
            <b>Two at once:</b> one mouse pointer cannot press two [SEL] keys or two scene keys together. Where the console has another way, use it:
            <ul>
              <li>Channel link: two [SEL] keys together → CH LINK SET window (CH JOB → CH LINK).</li>
              <li>Mix minus: [SEL] held + a bus key → CH JOB → MIX MINUS.</li>
              <li>Selecting a range by pressing and turning a multifunction knob → the MULTI SELECT button.</li>
              <li>Ranges of channels: the SET BY SEL and CH SELECT windows.</li>
            </ul>
            Not possible here: recalling a scene with a [SEL] key held (temporary recall safe), [INC]+[DEC] together (back to the current scene
            number: press [INC]/[DEC] or use the SCENE LIST), and holding [SEL] to move one linked channel on its own.
          </li>
        </ul>

        <h2>Not on a real CL5</h2>
        <p>
          Only the source player, the site box (VIEW, SPEAKERS PLAY, PHONES LEVEL and TALKBACK LEVEL, which are on the front edge of the real
          console, and this page) and the virtual stage. Everything else behaves as the Yamaha CL5 Owner's Manual and Reference Manual (V3.1)
          describe. Values the manuals do not give are best guesses.
        </p>

        <h2>Good to know</h2>
        <ul>
          <li>Desktop and laptop only. Current Chrome or Edge works best.</li>
          <li>Browsers start audio only after your first click on the page.</li>
          <li>Use headphones with talkback, or the speakers feed back into the microphone.</li>
        </ul>

        <p className="about-legal">
          An independent educational project. It is not made, endorsed or supported by Yamaha Corporation. Yamaha, CL5, Rio3224-D and Centralogic
          are trademarks of Yamaha Corporation. Audio: Cambridge Music Technology multitrack library, for education.
        </p>
      </div>
    </div></div>,
    document.body,
  )
}
