import * as T from 'three'
import { controls } from '../config'
import type { Ambience } from '../core/Ambience'

const states = [
  'IDLE',
  'WALK',
  'RUN',
  'SPRINT',
  'JUMP_START',
  'AIRBORNE',
  'LAND',
  'TURN_LEFT',
  'TURN_RIGHT',
  'LOOK_UP',
] as const
type State = (typeof states)[number]
type Gait = 'WALK' | 'RUN' | 'SPRINT'

const smooth = T.MathUtils.smoothstep

// All gait clips start at left heel strike. One shared phase survives a speed
// change, so crossfading never mixes a left step with a right step.
export class Animation {
  private mixer: T.AnimationMixer
  private strides = {} as Record<Gait, number>
  private actions = {} as Record<State, T.AnimationAction>
  private pack: T.Object3D
  private phase = 0
  private clock = 0
  private bounce = 0
  private bounceVelocity = 0
  private stateTime = 0
  private entered = {} as Record<State, number>
  private duration = 0
  state: State = 'IDLE'
  active: State = 'IDLE'

  constructor(
    root: T.Group,
    clips: T.AnimationClip[],
    private audio: Ambience,
  ) {
    this.pack = root.getObjectByName('Pack')!
    this.mixer = new T.AnimationMixer(root)
    for (const name of states) {
      const clip = T.AnimationClip.findByName(clips, name)
      if (!clip) throw Error('Missing animation ' + name)
      const action = this.mixer.clipAction(clip)
      action.setLoop(T.LoopOnce, 1)
      action.clampWhenFinished = true
      action.paused = true
      this.actions[name] = action.play()
    }
    this.strides.WALK = this.actions.WALK.getClip().duration * controls.walk
    this.strides.RUN = this.actions.RUN.getClip().duration * controls.speed
    this.strides.SPRINT = this.actions.SPRINT.getClip().duration * controls.sprint
    this.reset()
  }
  film(t: number, running: boolean) {
    const { IDLE, SPRINT } = this.actions
    IDLE.weight = Number(!running)
    SPRINT.weight = Number(running)
    SPRINT.time = t % SPRINT.getClip().duration
    this.intro(t)
  }
  intro(elapsed: number) {
    // Arrive at the same breathing phase as a skip or reset.
    const idle = this.actions.IDLE
    idle.time = T.MathUtils.euclideanModulo(elapsed - 8, idle.getClip().duration)
    this.mixer.update(0)
  }
  get anticipation() {
    return this.actions.JUMP_START.getClip().duration
  }
  reset() {
    this.state = this.active = 'IDLE'
    this.clock = this.stateTime = this.duration = this.bounceVelocity = this.bounce = 0
    this.phase = 0.84
    for (const name of states) {
      this.actions[name].time = 0
      this.actions[name].weight = this.entered[name] = Number(name === 'IDLE')
    }
    this.pack.rotation.set(0, 0, 0)
    this.mixer.update(0)
  }
  private enter(state: State, duration: number) {
    if (this.state === state) return
    for (const name of states) this.entered[name] = this.actions[name].weight
    this.duration = duration
    this.state = state
    this.stateTime = 0
  }
  takeoff() {
    this.enter('AIRBORNE', 0.077)
    this.audio.cue('takeoff', 0)
  }
  land(speed: number) {
    this.phase = 0.454
    this.enter('LAND', 0.067)
    this.bounceVelocity = 2.4
    this.audio.cue('land', speed)
  }
  update(
    dt: number,
    speed: number,
    grounded: boolean,
    jumpTime: number,
    turn: number,
    look: boolean,
    airTime = 0,
  ) {
    this.clock += dt
    this.stateTime += dt
    if (jumpTime > 0) this.enter('JUMP_START', 0.08)
    else if (!grounded) {
      // Suppress a fall transition over transient curb gaps.
      if (airTime >= 0.055) this.enter('AIRBORNE', 0.095)
    } else if (this.state !== 'LAND' || this.stateTime > (speed > 0.4 ? 0.126 : 0.2)) {
      const fromLand = this.state === 'LAND'
      if (turn) this.enter(turn > 0 ? 'TURN_LEFT' : 'TURN_RIGHT', 0.09)
      else if (speed > 0.19) {
        const gait = speed > 5.3 ? 'SPRINT' : speed > 2.8 ? 'RUN' : 'WALK'
        this.enter(gait, fromLand ? 0.12 : this.state === 'IDLE' ? 0.19 : 0.105)
      } else
        this.enter(
          look ? 'LOOK_UP' : 'IDLE',
          fromLand ? 0.12 : look || this.state === 'LOOK_UP' ? 0.35 : 0.22,
        )
    }
    const moving = this.state === 'WALK' || this.state === 'RUN' || this.state === 'SPRINT'
    const run = smooth(speed, controls.walk, controls.speed)
    const sprint = smooth(speed, controls.speed, controls.sprint)
    const len = this.strides
    const stride = (1 - run) * len.WALK + (run - sprint) * len.RUN + sprint * len.SPRINT
    // Keep the stride separated when taking off or absorbing a running landing.
    const carry = this.state === 'JUMP_START' || this.state === 'LAND' ? 0.485 * smooth(speed, 0.35, 3.8) : 0
    if (moving || carry > 0) {
      const next = this.phase + (dt * speed) / stride
      if (moving && grounded && Math.floor(this.phase * 2) !== Math.floor(next * 2))
        this.audio.cue('step', speed)
      this.phase = next % 1
    } else if (this.state === 'IDLE' && this.stateTime > 0.3) this.phase = 0.84

    const t = this.duration ? smooth(this.stateTime, 0, this.duration) : 1
    let peak = -1
    for (const name of states) {
      const action = this.actions[name]
      const duration = action.getClip().duration
      let weight = Number(this.state === name) * (1 - carry)
      if (name === 'WALK' || name === 'RUN' || name === 'SPRINT') {
        weight = (moving ? 1 : carry) * (name === 'WALK' ? 1 - run : name === 'RUN' ? run - sprint : sprint)
        action.time = this.phase * duration
      } else if (name === 'IDLE' || name === 'LOOK_UP') action.time = this.clock % duration
      else if (name === this.state)
        action.time = Math.min(duration, name === 'JUMP_START' ? jumpTime : this.stateTime)
      action.weight = T.MathUtils.lerp(this.entered[name], weight, t)
      if (action.weight > peak) {
        peak = action.weight
        this.active = name
      }
    }
    this.mixer.update(0)
    // Damped pitch on a child of the upper spine. Small substeps keep the
    // spring stable on slow frames and through the landing impulse.
    const goal = moving ? 0.012 * speed * (1 + Math.sin(this.phase * 4 * Math.PI)) : 0
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      this.bounceVelocity += h * (690 * (goal - this.bounce) - 31 * this.bounceVelocity)
      this.bounce += h * this.bounceVelocity
    }
    this.pack.rotation.x = this.bounce
    this.pack.rotation.z = Math.sin(this.phase * 2 * Math.PI) * this.bounce * 0.26
  }
  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mixer.getRoot())
  }
}
