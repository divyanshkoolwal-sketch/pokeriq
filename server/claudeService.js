import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Score a single viewer decision against the actual decision.
 * Target: < 2 seconds → uses claude-3-5-haiku-20241022
 *
 * @returns {{ viewerEV: string, actualEV: string, explanation: string, score: number, confidence: string }}
 */
export async function scoreDecision({
  boardState,
  heroCards,
  actionHistory,
  pot,
  stacks,
  viewerDecision,
  actualDecision,
  street,
}) {
  const prompt = `You are an expert poker analyst. Evaluate these two poker decisions and score them.

HAND CONTEXT:
- Street: ${street || 'unknown'}
- Hero's hole cards: ${Array.isArray(heroCards) ? heroCards.join(', ') : heroCards || 'unknown'}
- Community cards: ${boardState || 'none'}
- Pot size: ${pot || 0} BB
- Stacks: ${stacks ? JSON.stringify(stacks) : 'unknown'}
- Action history: ${actionHistory && actionHistory.length ? actionHistory.map((a) => `${a.player} ${a.move}${a.amount ? ' ' + a.amount : ''}`).join(', ') : 'none'}

DECISIONS:
- Viewer's decision: ${viewerDecision ? `${viewerDecision.action}${viewerDecision.amount ? ' ' + viewerDecision.amount + ' BB' : ''}` : 'no action'}
- Actual decision: ${actualDecision ? `${actualDecision.move || actualDecision.action}${actualDecision.amount ? ' ' + actualDecision.amount + ' BB' : ''}` : 'unknown'}

Respond ONLY with valid JSON in this exact format:
{
  "viewerEV": "+2.4 BB",
  "actualEV": "+1.8 BB",
  "explanation": "One sentence explaining both decisions and their relative merit.",
  "score": 85,
  "confidence": "high"
}

Rules:
- score is 0-100 where 100 = perfect decision, 0 = catastrophic blunder
- confidence is "low", "medium", or "high"
- EVs should be in BB units with + or - prefix
- explanation must be one sentence, max 20 words`;

  try {
    const response = await client.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 256,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content[0]?.text?.trim() || '';
    // Extract JSON block (handles markdown fences if any)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in Claude response');

    const result = JSON.parse(jsonMatch[0]);

    // Validate required fields
    return {
      viewerEV: result.viewerEV || '0 BB',
      actualEV: result.actualEV || '0 BB',
      explanation: result.explanation || 'No explanation provided.',
      score: typeof result.score === 'number' ? Math.min(100, Math.max(0, result.score)) : 50,
      confidence: result.confidence || 'medium',
    };
  } catch (err) {
    console.error('[claudeService] scoreDecision error:', err.message);
    // Fallback: neutral score
    return {
      viewerEV: '0 BB',
      actualEV: '0 BB',
      explanation: 'Unable to evaluate decision at this time.',
      score: 50,
      confidence: 'low',
    };
  }
}

/**
 * Full hand review after hand is complete.
 * Uses claude-3-5-sonnet-20241022 for quality.
 *
 * @returns {{ perDecisionBreakdown: Array, narrative: string, keyMoment: string, overallScore: number }}
 */
export async function reviewHand({
  handHistory,
  viewerDecisions,
  heroCards,
  communityCards,
  pot,
}) {
  const communityStr = [
    ...(communityCards?.flop || []),
    communityCards?.turn ? communityCards.turn : null,
    communityCards?.river ? communityCards.river : null,
  ]
    .filter(Boolean)
    .join(', ');

  const decisionsStr = viewerDecisions
    ? Object.entries(viewerDecisions)
        .map(
          ([socketId, d]) =>
            `Player ${socketId.slice(0, 6)}: chose ${d.decision?.action || 'unknown'}${
              d.decision?.amount ? ' ' + d.decision.amount + ' BB' : ''
            }${d.scoreResult ? ` (scored ${d.scoreResult.score}/100)` : ''}`
        )
        .join('\n')
    : 'No viewer decisions recorded.';

  const actionStr = Array.isArray(handHistory)
    ? handHistory.map((a) => `${a.player} ${a.move}${a.amount ? ' ' + a.amount : ''} (${a.street})`).join(', ')
    : typeof handHistory === 'string'
    ? handHistory
    : JSON.stringify(handHistory || {});

  const prompt = `You are an expert poker coach reviewing a completed poker hand.

HAND DETAILS:
- Hero cards: ${Array.isArray(heroCards) ? heroCards.join(', ') : heroCards || 'unknown'}
- Community cards: ${communityStr || 'none dealt'}
- Final pot: ${pot || 0} BB
- Action history: ${actionStr || 'none'}
- Viewer decisions:
${decisionsStr}

Respond ONLY with valid JSON in this exact format:
{
  "perDecisionBreakdown": [
    { "street": "preflop", "action": "raise", "quality": "excellent", "points": 90, "note": "Brief note." }
  ],
  "narrative": "2-3 sentence narrative of the hand.",
  "keyMoment": "The most pivotal decision of the hand in one sentence.",
  "overallScore": 78
}

Rules:
- narrative must be 2-3 sentences
- keyMoment must be 1 sentence
- overallScore is 0-100
- quality in perDecisionBreakdown is one of: "excellent", "good", "marginal", "mistake", "blunder"`;

  try {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content[0]?.text?.trim() || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in Claude response');

    const result = JSON.parse(jsonMatch[0]);

    return {
      perDecisionBreakdown: Array.isArray(result.perDecisionBreakdown)
        ? result.perDecisionBreakdown
        : [],
      narrative: result.narrative || 'Hand review unavailable.',
      keyMoment: result.keyMoment || 'No key moment identified.',
      overallScore:
        typeof result.overallScore === 'number'
          ? Math.min(100, Math.max(0, result.overallScore))
          : 50,
    };
  } catch (err) {
    console.error('[claudeService] reviewHand error:', err.message);
    return {
      perDecisionBreakdown: [],
      narrative: 'Hand review could not be generated.',
      keyMoment: 'Analysis unavailable.',
      overallScore: 50,
    };
  }
}

/**
 * Full session review after session ends.
 * Uses claude-3-5-sonnet-20241022.
 *
 * @returns {{ tendencies: string, biggestLeak: string, bestDecision: string, summary: string }}
 */
export async function reviewSession({ sessionId, allHands, playerDecisions, finalScores }) {
  const scoresStr = Array.isArray(finalScores)
    ? finalScores.map((p) => `${p.alias}: ${p.score} pts (${p.decisionsCount} decisions)`).join(', ')
    : 'No scores available.';

  const handsStr = Array.isArray(allHands)
    ? `${allHands.length} hands played`
    : 'Hand count unavailable.';

  const decisionsStr = Array.isArray(playerDecisions)
    ? playerDecisions
        .slice(0, 20) // cap to avoid token overflow
        .map((d) => `${d.action || d.move}${d.amount ? ' ' + d.amount + ' BB' : ''} (score: ${d.score || '?'})`)
        .join(', ')
    : 'No decision data provided.';

  const prompt = `You are a poker coach reviewing a full PokerIQ session.

SESSION SUMMARY:
- Session ID: ${sessionId}
- ${handsStr}
- Final scores: ${scoresStr}
- Notable decisions: ${decisionsStr || 'none'}

Provide a coaching review. Respond ONLY with valid JSON:
{
  "tendencies": "1-2 sentences describing the player's overall tendencies.",
  "biggestLeak": "1 sentence identifying the biggest recurring mistake.",
  "bestDecision": "1 sentence about the best decision made in the session.",
  "summary": "2-3 sentence overall session summary with actionable advice."
}`;

  try {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content[0]?.text?.trim() || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in Claude response');

    const result = JSON.parse(jsonMatch[0]);

    return {
      tendencies: result.tendencies || 'No tendency data available.',
      biggestLeak: result.biggestLeak || 'No leak identified.',
      bestDecision: result.bestDecision || 'No standout decision.',
      summary: result.summary || 'Session review unavailable.',
    };
  } catch (err) {
    console.error('[claudeService] reviewSession error:', err.message);
    return {
      tendencies: 'Analysis unavailable.',
      biggestLeak: 'Analysis unavailable.',
      bestDecision: 'Analysis unavailable.',
      summary: 'Session review could not be generated.',
    };
  }
}
