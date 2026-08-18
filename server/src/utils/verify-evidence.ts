/**
 * Mechanically verifies a model-claimed list of evidence ids against the
 * actual input corpus — guards both TopicRecommendationService and
 * AccountDistillationService against LLM hallucination the same way
 * DigestService's keepByUrl() guards digest highlights against fabricated
 * URLs. Never trust an LLM's self-reported citation list at face value.
 */
export function verifyEvidenceIds(
  claimedIds: unknown,
  validIds: Set<string>,
  minCount = 1,
): string[] {
  if (!Array.isArray(claimedIds)) return [];
  const unique = [...new Set(claimedIds.filter((id): id is string => typeof id === 'string'))];
  const valid = unique.filter((id) => validIds.has(id));
  return valid.length >= minCount ? valid : [];
}
