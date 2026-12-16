export const CHASE_STATES = {
  NORMAL: 'NORMAL',
  CHASED: 'CHASED',
  GAME_OVER: 'GAME_OVER'
};

export function createChaseStateMachine() {
  let state = CHASE_STATES.NORMAL;
  let chaseTimer = 0;
  let graceTimer = 0;

  return {
    getState: () => state,
    setState: (s) => { state = s; },
    startChase: (durationMs) => {
      state = CHASE_STATES.CHASED;
      chaseTimer = durationMs;
      graceTimer = 0;
    },
    endChaseToNormal: (graceMs) => {
      state = CHASE_STATES.NORMAL;
      chaseTimer = 0;
      graceTimer = graceMs;
    },
    setGameOver: () => {
      state = CHASE_STATES.GAME_OVER;
      chaseTimer = 0;
      graceTimer = 0;
    },
    update: (dtMs) => {
      if (state === CHASE_STATES.CHASED) {
        chaseTimer -= dtMs;
        if (chaseTimer <= 0) {
          chaseTimer = 0;
          return 'CHASE_EXPIRED';
        }
      } else if (state === CHASE_STATES.NORMAL && graceTimer > 0) {
        graceTimer -= dtMs;
        if (graceTimer < 0) graceTimer = 0;
      }
      return null;
    },
    getChaseTimeLeft: () => Math.max(0, chaseTimer),
    getGraceLeft: () => Math.max(0, graceTimer),
    reset: () => {
      state = CHASE_STATES.NORMAL;
      chaseTimer = 0;
      graceTimer = 0;
    }
  };
}
