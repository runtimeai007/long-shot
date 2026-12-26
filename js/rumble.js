// Controller vibration. The strength setting scales everything, and 0 turns it off.
export class Rumble {
  constructor(input, settings) {
    this.input = input;
    this.settings = settings;
  }

  get motor() {
    const { pad } = this.input;
    return pad.connected ? navigator.getGamepads()[pad.index]?.vibrationActuator : null;
  }

  // strong is the heavy, slow motor. weak is the light, buzzy one. Both go from 0 to 1.
  play(strong, weak, ms) {
    const level = this.settings.get('rumble');
    if (level === 0 || !this.motor?.playEffect) return false;
    this.motor.playEffect('dual-rumble', {
      duration: ms, startDelay: 0, strongMagnitude: strong * level, weakMagnitude: weak * level,
    })?.catch?.(() => { /* the controller was unplugged mid-shake */ });
    return true;
  }

  // For the test button: also explains why nothing was felt.
  test() {
    if (!this.input.pad.connected) return 'Connect a controller first.';
    if (this.settings.get('rumble') === 0) return 'Rumble strength is set to Off.';
    return this.play(1, 0.7, 400) ? 'You should feel a strong shake.' : 'This browser cannot shake this controller. Try Chrome or Edge.';
  }
}
