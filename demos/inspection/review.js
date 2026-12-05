// The review rule: a board goes to people when its score is at or above the threshold.

const byScoreDesc = (a, b) => b.score - a.score;

/** Split the boards at the threshold and count what the AI caught, missed and cleared. */
export function review(boards, threshold) {
  const t = Number(threshold);
  const toPeople = boards.filter((b) => b.score >= t).sort(byScoreDesc);
  const cleared = boards.filter((b) => b.score < t).sort(byScoreDesc);
  const real = (b) => b.truth === 'real';
  return {
    toPeople,
    cleared,
    caught: toPeople.filter(real).length,
    missed: cleared.filter(real).length,
    falseCallsCleared: cleared.filter((b) => !real(b)).length,
    falseCallsToPeople: toPeople.filter((b) => !real(b)).length,
  };
}

/** 'to-people', 'cleared', or 'missed' (a real defect that was cleared). */
export function verdict(board, threshold) {
  if (board.score >= Number(threshold)) return 'to-people';
  return board.truth === 'real' ? 'missed' : 'cleared';
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The three summary lines for a review result. */
export function summary(result) {
  const people = result.toPeople.length;
  const cleared = result.cleared.length;
  const total = people + cleared;
  const realTotal = result.caught + result.missed;
  const falseCalls = result.falseCallsCleared;
  let clearedText;
  if (cleared === 0) clearedText = 'The AI cleared no boards';
  else if (result.missed === 0) {
    clearedText = cleared === 1 ? 'The AI cleared 1 board, a false call' : `The AI cleared ${cleared} boards, all false calls`;
  } else {
    clearedText = `The AI cleared ${cleared} boards: ${plural(falseCalls, 'false call')} and ${plural(result.missed, 'real defect')}`;
  }
  return {
    withAi: `With an AI re-check: people check ${people === 0 ? 'none' : people === total ? `all ${total}` : people}`,
    missed: `Real defects missed: ${result.missed} of ${realTotal}`,
    cleared: clearedText,
  };
}
